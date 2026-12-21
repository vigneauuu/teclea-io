// Real two-player duel room. Server owns start time, accepted progress, and winner.
export function createOnline({
  api,
  esc,
  html,
  raw,
  renderHtml,
  formatTypingHtml,
  keyboard,
  syncKeyboardVisuals,
  showHands,
  notify,
  tone,
  isLoggedIn,
  onRequireAuth
}) {
  let resumeCode = sessionStorage.getItem('teclea-room') || '';
  let room = null;
  let timer = null;
  let pollTimer = null;
  let flushTimer = null;
  let mistakeTimer = null;
  let queue = [];
  let seq = 0;
  let busy = false;
  let active = false;
  let offset = 0;
  let localPosition = 0;
  let localErrors = 0;
  let wrongKeys = [];
  let clockSample = Infinity;
  let clockSynced = false;
  let pollBusy = false;
  let renderedRacers = '';
  let renderedText = '';
  let renderedKey = null;
  let composingDead = false;
  let joinCode = (new URL(location.href).searchParams.get('sala') || '').trim().toUpperCase().replace(/[^A-Z2-9]/g, '').slice(0, 6);
  let rerender = () => {};

  const you = () => room?.players.find(p => p.you);
  const now = () => Date.now() + offset;

  function adopt(value, sentAt = Date.now()) {
    const newRoom = room?.code !== value.code;
    if (!newRoom && (
      (room.ended && !value.ended) || (room.starts && !value.starts) ||
      value.players.some(player => room.players.some(old => old.username === player.username && old.seq > player.seq))
    )) return;
    if (newRoom) {
      wrongKeys = [];
      clockSample = Infinity;
      clockSynced = false;
      renderedRacers = '';
      renderedText = '';
      renderedKey = null;
    }
    room = value;
    sessionStorage.setItem('teclea-room', room.code);
    const receivedAt = Date.now();
    const latency = receivedAt - sentAt;
    if (!clockSynced || (!room.starts && latency < clockSample)) {
      offset = room.now - (sentAt + receivedAt) / 2;
      clockSample = latency;
      clockSynced = true;
    }
    const me = you();
    if (me) queue = queue.filter(event => event.seq > me.seq);
    if (!busy && queue.length === 0 && me) {
      seq = me.seq;
      localPosition = me.position;
      localErrors = me.errors;
    }
    if (room.ended && me) {
      queue = [];
      wrongKeys = [];
      localPosition = me.position;
      localErrors = me.errors;
      clearInterval(timer);
      clearInterval(pollTimer);
      timer = null;
      pollTimer = null;
    }
    update();
  }

  function guestPreview() {
    const hasInvite = joinCode.length === 6;
    return `<div class="page-heading compact-heading">
      <div>
        <p class="eyebrow">MULTIJUGADOR EN TIEMPO REAL · 1V1</p>
        <h1>Duelos tecla a tecla<span class="dot">.</span></h1>
        <p>Invita a un amigo con un código de 6 letras y compitan en vivo sobre el mismo texto.</p>
      </div>
      <span class="mode-badge">ONLINE · 1V1</span>
    </div>
    <section class="card guest-duel-card">
      <div class="guest-duel-body">
        ${hasInvite ? `<div class="invite-pill">Tienes una invitación lista para la sala <strong>${esc(joinCode)}</strong></div>` : ''}
        <h2>${hasInvite ? 'Crea una cuenta rápida para unirte' : 'Necesitas un usuario para jugar 1v1'}</h2>
        <p>Las salas sincronizan tu nombre, velocidad y resultado en tiempo real desde el servidor. Crear tu cuenta toma 10 segundos (usuario + contraseña de al menos 8 caracteres) y conserva todo tu progreso local.</p>
        <div class="guest-duel-actions">
          <button type="button" class="button dark btn-lg" data-online="auth-register">Crear cuenta y jugar ↗</button>
          <button type="button" class="button" data-online="auth-login">Ya tengo cuenta</button>
        </div>
      </div>
      <div class="guest-duel-highlights">
        <div><b>12 textos en español</b><span>Tildes, puntuación y ritmo real en cada carrera.</span></div>
        <div><b>Salida sincronizada</b><span>Cuenta regresiva 3 · 2 · 1 coordinada por el servidor.</span></div>
        <div><b>Sin complicaciones</b><span>Comparte el código o enlace directo con tu rival.</span></div>
      </div>
    </section>`;
  }

  function lobby() {
    return `<div class="page-heading compact-heading">
      <div>
        <p class="eyebrow">DOS PERSONAS · UN MISMO TEXTO</p>
        <h1>El ritmo se comparte<span class="dot">.</span></h1>
        <p>Crea una sala privada o únete con un código de invitación para competir en vivo.</p>
      </div>
      <span class="mode-badge">ONLINE · 1V1</span>
    </div>
    <div class="online-lobby">
      <section class="card lobby-card">
        <span class="lobby-icon" aria-hidden="true">↗↙</span>
        <h2>Crea tu propia sala</h2>
        <p>Generamos un código de 6 caracteres y un enlace directo. Tu rival puede entrar desde cualquier computador.</p>
        <button type="button" class="button dark btn-lg" data-online="create">Crear sala 1v1 ↗</button>
      </section>
      <section class="card lobby-card">
        <span class="lobby-icon" aria-hidden="true">⌘</span>
        <h2>¿Tienes un código?</h2>
        <p>Ingresa el código de seis caracteres que te compartieron para unirte a la sala.</p>
        <form id="join-form" class="join-form">
          <label class="sr-only" for="room-code">Código de sala</label>
          <input id="room-code" maxlength="6" minlength="6" pattern="[A-Za-z2-9]{6}" value="${esc(joinCode)}" placeholder="ABC234" required autocomplete="off">
          <button class="button dark btn-lg" type="submit">Unirme ↗</button>
        </form>
      </section>
    </div>
    <div class="online-rules card">
      <b>Cómo funciona</b>
      <p>Cuando ambos estén dentro, pulsan «Estoy listo». Tras una cuenta atrás de 3 segundos arranca la carrera. Gana quien complete el texto primero; si se cumplen 2 minutos, gana quien vaya más adelante (la precisión desempata).</p>
    </div>`;
  }

  function arena() {
    return `<div class="page-heading compact-heading">
      <div>
        <p class="eyebrow">DUELO EN VIVO · SALA ${esc(room.code)}</p>
        <h1>Que hablen tus manos<span class="dot">.</span></h1>
        <p id="race-message">Preparando la sala…</p>
      </div>
      <button type="button" class="button" data-online="leave">← Salir de la sala</button>
    </div>
    <section class="card race-arena">
      <div class="room-share">
        <div class="room-code-box">
          <small>CÓDIGO DE INVITACIÓN</small>
          <strong>${esc(room.code)}</strong>
        </div>
        <div class="room-share-actions">
          <button type="button" class="button" data-online="copy-code">Copiar código</button>
          <button type="button" class="button" data-online="copy">Copiar enlace ↗</button>
        </div>
        <span id="race-clock" class="race-clock">Esperando</span>
      </div>
      <div class="race-track-heading">
        <b>Pista de carrera</b><span id="race-gap" class="race-gap">Esperando a tu rival</span>
      </div>
      <div id="racers" class="racers"></div>
      <div id="ready-row" class="ready-row">
        <button type="button" class="button dark btn-lg" id="ready" data-online="ready">Estoy listo ✓</button>
        <span class="microcopy" id="ready-hint">Los dos deben marcar «Estoy listo». El servidor sincroniza la salida.</span>
      </div>
      <div class="typing-zone race-typing-zone" id="race-zone">
        <p id="race-text" class="target race-text" aria-label="Texto del duelo"></p>
        <div id="race-start" class="race-start" role="status" aria-atomic="true" hidden>
          <span id="race-start-caption"></span><strong id="race-start-number"></strong>
        </div>
        <label class="sr-only" for="race-input">Escribe el texto del duelo</label>
        <textarea id="race-input" class="hidden-live-input" rows="1" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" disabled></textarea>
      </div>
      <div class="speed-footer-hint">
        <span id="race-tip">Toca el texto para abrir tu teclado.</span>
        <span><kbd>⌫</kbd> retroceder · pegar desactivado</span>
      </div>
      <div id="race-result" class="result" role="status" hidden></div>
      <div class="race-keyboard">
        <div class="race-keyboard-caption"><b>Teclado de apoyo</b><span id="race-key-hint"></span></div>
        ${keyboard('base', showHands()).value}
      </div>
    </section>`;
  }

  function render() {
    active = true;
    if (!isLoggedIn()) return raw(guestPreview());
    return raw(room ? arena() : lobby());
  }

  function flashMistake() {
    const zone = document.querySelector('#race-zone');
    if (!zone) return;
    zone.classList.add('mistake');
    clearTimeout(mistakeTimer);
    mistakeTimer = setTimeout(() => zone.classList.remove('mistake'), 220);
  }

  function update() {
    if (!active || !room || !document.querySelector('#race-message')) return;
    const me = you();
    if (!me) return;
    const remaining = room.starts ? Math.max(0, room.starts - now()) : 0;
    const running = !!room.starts && remaining <= 0 && !room.ended;
    const countdown = !!room.starts && remaining > 0 && !room.ended;

    const racersEl = document.querySelector('#racers');
    if (racersEl) {
      const racersMarkup = html`${room.players.map(p => {
        const pos = p.you ? localPosition : p.position;
        const pct = Math.round((pos / room.text.length) * 100);
        const errors = p.you ? localErrors : p.errors;
        const accuracy = pos + errors ? Math.round((100 * pos) / (pos + errors)) : 100;
        const elapsed = Math.max(1000, now() - room.starts);
        const speed = running && p.you ? Math.round(((pos / 5) * 60000) / elapsed) : p.wpm;
        const state = room.ended ? (room.winner === p.username ? 'Ganó' : 'Finalizó') : running ? `${pct} %` : p.ready ? 'Listo' : 'Esperando';
        return html`<div class="racer ${p.you ? 'you' : ''} ${room.winner === p.username ? 'winner' : ''}">
          <span class="racer-avatar">${p.username[0].toUpperCase()}</span>
          <div class="racer-main">
            <div class="racer-head">
              <b>${p.username} ${p.you ? html`<small>TÚ</small>` : ''}</b>
              <span class="racer-stats">${speed} ppm · ${accuracy} % precisión</span>
            </div>
            <progress class="racer-progress" value="${pos}" max="${room.text.length}" aria-label="Avance de ${p.username}"></progress>
          </div>
          <span class="racer-state ${p.ready ? 'is-ready' : ''}">${state}</span>
        </div>`;
      })}${
        room.players.length < 2
          ? html`<div class="racer waiting"><span class="racer-avatar">?</span><div class="racer-main"><div class="racer-head"><b>Esperando a tu rival</b></div><small class="racer-sub">Comparte el código o enlace de arriba para invitar.</small></div><span class="racer-state">Pendiente</span></div>`
          : ''
      }`;
      if (racersMarkup.value !== renderedRacers) {
        renderHtml(racersEl, racersMarkup);
        renderedRacers = racersMarkup.value;
      }
    }
    const rival = room.players.find(p => !p.you);
    const gap = document.querySelector('#race-gap');
    if (gap) {
      const difference = localPosition - (rival?.position || 0);
      gap.textContent = room.ended ? 'Meta' : !rival ? 'Esperando a tu rival' : !running ? 'Mismo texto para ambos'
        : !difference ? 'Van parejos' : `${difference > 0 ? 'Vas adelante' : 'Tu rival va adelante'} · ${Math.abs(difference)} ${Math.abs(difference) === 1 ? 'carácter' : 'caracteres'}`;
    }

    const message = room.ended
      ? room.winner
        ? `${room.winner} ganó esta carrera.`
        : 'La carrera terminó en empate.'
      : !room.starts
        ? room.players.length < 2
          ? 'Comparte el código o el enlace y espera a tu rival.'
          : 'Marquen ambos «Estoy listo» para iniciar la cuenta atrás.'
        : remaining > 0
          ? 'Manos en posición F y J… ¡prepárate!'
          : '¡Ahora! Escribe directo hasta completar el texto.';

    const msgEl = document.querySelector('#race-message');
    if (msgEl) msgEl.textContent = message;

    updateClock();
    const readyRow = document.querySelector('#ready-row');
    const readyBtn = document.querySelector('#ready');
    if (readyRow) readyRow.hidden = !!room.starts || room.ended;
    if (readyBtn) {
      readyBtn.disabled = me.ready || room.ended;
      readyBtn.textContent = me.ready ? '✓ Estás listo' : 'Estoy listo ✓';
    }

    const textEl = document.querySelector('#race-text');
    const textSignature = JSON.stringify([room.text, localPosition, wrongKeys]);
    if (textEl && textSignature !== renderedText) {
      const typed = [...room.text.slice(0, localPosition), ...wrongKeys];
      renderHtml(textEl, raw(formatTypingHtml(room.text, typed.length, typed, localPosition, typed.length - 1)));
      renderedText = textSignature;
    }

    const zone = document.querySelector('#race-zone');
    zone?.classList.toggle('is-locked', !running);
    zone?.classList.toggle('has-errors', wrongKeys.length > 0);

    const tip = document.querySelector('#race-tip');
    if (tip) {
      tip.textContent = wrongKeys.length
        ? `Corrige ${wrongKeys.length === 1 ? 'la letra roja' : 'las letras rojas'} con retroceso.`
        : running ? 'Toca el texto si necesitas abrir el teclado.' : countdown
          ? 'Puedes tocar el texto para tener listo el teclado.'
          : room.ended ? 'Carrera terminada.' : 'Esperando a que ambos estén listos.';
    }

    const input = document.querySelector('#race-input');
    if (input) {
      input.disabled = !room.starts || room.ended;
      const pointer = matchMedia('(pointer: coarse)').matches;
      const focus = document.activeElement;
      if (running && !pointer && startPhase !== 'race'
          && (focus === document.body || focus === readyBtn)) input.focus({ preventScroll: true });
    }

    const next = running && !wrongKeys.length ? room.text[localPosition] : null;
    const keySignature = JSON.stringify([next, composingDead, wrongKeys.length > 0]);
    if (renderedKey !== keySignature) {
      const stroke = syncKeyboardVisuals(next, composingDead, showHands());
      document.querySelectorAll('.race-keyboard [data-code="Backspace"]').forEach(key => key.classList.toggle('next', wrongKeys.length > 0));
      const hint = document.querySelector('#race-key-hint');
      if (hint) hint.textContent = wrongKeys.length ? 'Retroceso ⌫' : next
        ? `${stroke?.shift ? 'Shift + ' : ''}${next === ' ' ? 'Espacio' : next}` : '';
      renderedKey = keySignature;
    }
    startPhase = running ? 'race' : '';

    const resultEl = document.querySelector('#race-result');
    if (resultEl?.hidden && room.ended) {
      resultEl.hidden = false;
      const headline =
        room.winner === me.username
          ? '¡Victoria! Gran ritmo.'
          : room.winner
            ? 'Buena carrera. ¿Otra ronda?'
            : '¡Empate perfecto!';
      const summary = room.players.map(p => `${p.username}: ${p.wpm} ppm (${p.accuracy}%)`).join(' · ');
      renderHtml(
        resultEl,
        html`<div class="result-banner">
          <div>
            <b>${headline}</b>
            <p>${message} ${summary}</p>
          </div>
          <div class="result-actions">
            <button type="button" class="button dark btn-lg" data-online="rematch">Nueva sala 1v1 ↗</button>
            <button type="button" class="button" data-online="leave">Volver al lobby</button>
          </div>
        </div>`
      );
    }
  }

  let startPhase = '';

  function updateClock() {
    const current = now();
    const remaining = room.starts ? room.starts - current : 0;
    const countdown = !room.ended && remaining > 0;
    const go = !room.ended && !!room.starts && remaining <= 0 && remaining > -950;
    const clock = document.querySelector('#race-clock');
    const start = document.querySelector('#race-start');
    if (!clock || !start) return;
    const number = countdown ? String(Math.ceil(remaining / 1000)) : go ? '¡YA!' : '';
    start.hidden = !number;
    start.classList.toggle('is-go', go);
    const caption = document.querySelector('#race-start-caption');
    const numeral = document.querySelector('#race-start-number');
    const label = countdown ? 'Prepárate' : go ? 'En carrera' : '';
    if (caption.textContent !== label) caption.textContent = label;
    if (numeral.textContent !== number) numeral.textContent = number;
    const time = room.ended ? 'Finalizada' : !room.starts ? 'Esperando' : countdown
      ? `Salida en ${number}`
      : `${Math.ceil(Math.max(0, room.starts + room.duration - current) / 1000)} s`;
    if (clock.textContent !== time) clock.textContent = time;
    clock.classList.toggle('is-countdown', countdown);
    clock.classList.toggle('is-running', !!room.starts && !room.ended && !countdown);
  }

  function tick() {
    if (!active || !room || room.ended) return;
    if (room.starts && now() >= room.starts && startPhase !== 'race') update();
    else updateClock();
  }

  function enqueue(key) {
    if (!room?.starts || now() < room.starts || room.ended || localPosition === room.text.length) return;
    if (key === 'Backspace' && wrongKeys.length) {
      wrongKeys.pop();
      update();
      return;
    }
    const mistake = key !== 'Backspace' && (wrongKeys.length > 0 || key !== room.text[localPosition]);
    if (mistake) {
      if (wrongKeys.length >= Math.min(8, room.text.length - localPosition)) return;
      wrongKeys.push(key);
      localErrors++;
      tone(true);
      flashMistake();
    } else if (key === 'Backspace') {
      if (localPosition === 0) return;
      localPosition--;
    } else {
      localPosition++;
      tone(false);
    }
    queue.push({ seq: ++seq, key, ...(mistake ? { mistake: true } : {}) });
    update();
    if (!flushTimer) {
      flushTimer = setTimeout(() => {
        flushTimer = null;
        flush();
      }, 140);
    }
  }

  async function flush() {
    if (busy || !queue.length || !room || room.ended) return;
    busy = true;
    const events = queue.slice(0, 64);
    const code = room.code;
    try {
      const sentAt = Date.now();
      const data = await api('duels/input', { code, events });
      if (room?.code !== code) return;
      queue = queue.filter(e => e.seq > data.duel.players.find(p => p.you).seq);
      busy = false;
      adopt(data.duel, sentAt);
    } catch (e) {
      if (room?.code !== code) return;
      busy = false;
      notify('Reconectando la carrera… ' + e.message, 'warn');
      try {
        const sentAt = Date.now();
        const data = await api('duels/state?code=' + code);
        if (room?.code !== code) return;
        const ack = data.duel.players.find(p => p.you).seq;
        queue = queue.filter(e => e.seq > ack);
        adopt(data.duel, sentAt);
      } catch {
        // Next poll retries cleanly without dropping unacknowledged events.
      }
    } finally {
      if (room?.code === code) busy = false;
      if (room?.code === code && queue.length && !room.ended && !flushTimer) {
        flushTimer = setTimeout(() => {
          flushTimer = null;
          flush();
        }, 250);
      }
    }
  }

  async function poll() {
    if (!active || !room || room.ended || pollBusy) return;
    const code = room.code;
    pollBusy = true;
    try {
      const sentAt = Date.now();
      const data = await api('duels/state?code=' + code);
      if (room?.code === code && active) adopt(data.duel, sentAt);
    } catch (e) {
      if (room?.code === code && active) notify('No se pudo actualizar la sala: ' + e.message, 'error');
    } finally {
      pollBusy = false;
    }
  }

  function schedulePoll() {
    if (!active || !room || room.ended) return;
    clearTimeout(pollTimer);
    pollTimer = setTimeout(async () => {
      await poll();
      schedulePoll();
    }, !room.starts && you()?.ready ? 360 : 850);
  }

  function mount() {
    stop();
    active = true;
    if (!isLoggedIn()) return;
    renderedRacers = '';
    renderedText = '';
    renderedKey = null;
    startPhase = '';

    document.querySelector('#join-form')?.addEventListener('submit', e => {
      e.preventDefault();
      join(document.querySelector('#room-code').value);
    });

    // Una invitación explícita tiene prioridad sobre una sala de la pestaña anterior.
    if (!room && resumeCode && joinCode.length !== 6) {
      const code = resumeCode;
      resumeCode = '';
      join(code, true);
      return;
    }

    const input = document.querySelector('#race-input');
    const zone = document.querySelector('#race-zone');
    const marker = '\u200b';
    function resetInput() {
      input.value = marker;
      input.setSelectionRange(marker.length, marker.length);
    }
    if (input) resetInput();
    const focusInput = () => { if (input && !input.disabled) input.focus({ preventScroll: true }); };
    zone?.addEventListener('click', focusInput);
    document.querySelector('.race-keyboard')?.addEventListener('click', focusInput);

    input?.addEventListener('paste', e => {
      e.preventDefault();
      notify('En los duelos se escribe tecla a tecla.', 'warn');
    });
    input?.addEventListener('drop', e => e.preventDefault());
    input?.addEventListener('compositionstart', () => {
      composingDead = true;
      update();
    });
    input?.addEventListener('compositionend', () => {
      composingDead = false;
      const val = input.value.replaceAll(marker, '');
      resetInput();
      for (const c of val.normalize('NFC')) enqueue(c);
    });
    input?.addEventListener('keydown', e => {
      if (e.key === 'Dead') {
        composingDead = true;
        update();
        return;
      }
      if (e.key === 'Backspace') {
        e.preventDefault();
        enqueue('Backspace');
      }
    });
    input?.addEventListener('input', e => {
      if (e.isComposing) return;
      if (e.inputType === 'deleteContentBackward') {
        resetInput();
        enqueue('Backspace');
        return;
      }
      composingDead = false;
      const value = input.value.replaceAll(marker, '');
      resetInput();
      for (const c of value.normalize('NFC')) enqueue(c);
    });

    if (room) {
      update();
      if (!room.ended) {
        timer = setInterval(tick, 70);
        schedulePoll();
      }
    }
  }

  function handleGlobalKey(e) {
    if (!active || !room || room.ended) return false;
    const input = document.querySelector('#race-input');
    if (input && !input.disabled && document.activeElement !== input && !e.ctrlKey && !e.metaKey && !e.altKey
        && (e.key.length === 1 || e.key === 'Backspace' || e.key === 'Dead')
        && !e.target?.closest('button, a, input, select, textarea')) {
      input.focus({ preventScroll: true });
    }
    return false;
  }

  function stop() {
    active = false;
    clearInterval(timer);
    clearInterval(pollTimer);
    clearTimeout(mistakeTimer);
    timer = null;
    pollTimer = null;
  }

  async function join(code, resuming = false) {
    try {
      const cleaned = String(code || '').trim().toUpperCase();
      const sentAt = Date.now();
      const d = await api('duels/join', { code: cleaned });
      queue = [];
      busy = false;
      adopt(d.duel, sentAt);
      seq = you().seq;
      localPosition = you().position;
      resumeCode = '';
      joinCode = '';
      rerender();
    } catch (e) {
      if (resuming) sessionStorage.removeItem('teclea-room');
      notify(e.message, 'error');
    }
  }

  async function action(name) {
    try {
      if (name === 'auth-register') {
        onRequireAuth('register');
        return;
      }
      if (name === 'auth-login') {
        onRequireAuth('login');
        return;
      }
      if (name === 'create') {
        const sentAt = Date.now();
        const data = await api('duels/create', {});
        queue = [];
        busy = false;
        adopt(data.duel, sentAt);
        seq = you().seq;
        localPosition = you().position;
        rerender();
        return;
      }
      if (name === 'ready' && room) {
        const sentAt = Date.now();
        const d = await api('duels/ready', { code: room.code });
        if (room?.code === d.duel.code) {
          adopt(d.duel, sentAt);
          clearTimeout(pollTimer);
          schedulePoll();
        }
        return;
      }
      if (name === 'rematch') {
        const oldCode = room?.code;
        if (oldCode && !room.ended) await api('duels/leave', { code: oldCode });
        room = null;
        sessionStorage.removeItem('teclea-room');
        queue = [];
        busy = false;
        stop();
        const sentAt = Date.now();
        const data = await api('duels/create', {});
        adopt(data.duel, sentAt);
        seq = you().seq;
        localPosition = you().position;
        rerender();
        return;
      }
      if (name === 'leave') {
        const code = room?.code || resumeCode;
        if (code && (!room || !room.ended)) {
          try {
            await api('duels/leave', { code });
          } catch {}
        }
        room = null;
        resumeCode = '';
        sessionStorage.removeItem('teclea-room');
        queue = [];
        busy = false;
        stop();
        rerender();
        return;
      }
      if (name === 'copy-code' && room) {
        try {
          await navigator.clipboard.writeText(room.code);
          notify(`Código ${room.code} copiado al portapapeles.`, 'ok');
        } catch {
          notify(`Código de sala: ${room.code}`);
        }
        return;
      }
      if (name === 'copy' && room) {
        const u = new URL(location.href);
        u.search = '';
        u.searchParams.set('sala', room.code);
        try {
          await navigator.clipboard.writeText(u.href);
          notify('Enlace de invitación copiado. Compártelo con tu rival.', 'ok');
        } catch {
          notify('Comparte este enlace: ' + u.href);
        }
      }
    } catch (e) {
      notify(e.message, 'error');
    }
  }

  return {
    render,
    mount,
    stop,
    action,
    join,
    handleGlobalKey,
    setRender: fn => { rerender = fn; },
    setJoinCode: code => { joinCode = String(code || '').trim().toUpperCase().replace(/[^A-Z2-9]/g, '').slice(0, 6); },
    getJoinCode: () => joinCode,
    hasRoom: () => !!room || !!resumeCode
  };
}
