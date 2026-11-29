// Real two-player duel room. Server owns start time, accepted progress, and winner.
export function createOnline({
  api,
  esc,
  formatTypingHtml,
  keyboard,
  syncKeyboardVisuals,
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
  let composingDead = false;
  let joinCode = (new URL(location.href).searchParams.get('sala') || '').trim().toUpperCase().replace(/[^A-Z2-9]/g, '').slice(0, 6);
  let rerender = () => {};

  const you = () => room?.players.find(p => p.you);
  const now = () => Date.now() + offset;

  function adopt(value) {
    room = value;
    sessionStorage.setItem('teclea-room', room.code);
    offset = room.now - Date.now();
    const me = you();
    if (!busy && queue.length === 0 && me) {
      seq = me.seq;
      localPosition = me.position;
      localErrors = me.errors;
    }
    if (room.ended && me) {
      queue = [];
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
        <span class="lobby-icon" aria-hidden="true">↗↙</span>
        <h2>${hasInvite ? 'Crea una cuenta rápida para unirte' : 'Necesitas un usuario para jugar 1v1'}</h2>
        <p>Las salas sincronizan tu nombre, velocidad y resultado en tiempo real desde el servidor. Crear tu cuenta toma 10 segundos (usuario + contraseña de al menos 4 caracteres) y conserva todo tu progreso local.</p>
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
      <div id="racers" class="racers"></div>
      <div id="ready-row" class="ready-row">
        <button type="button" class="button dark btn-lg" id="ready" data-online="ready">Estoy listo ✓</button>
        <span class="microcopy" id="ready-hint">Los dos deben marcar «Estoy listo». El servidor sincroniza la salida.</span>
      </div>
      <div class="typing-zone race-typing-zone" id="race-zone">
        <p id="race-text" class="target race-text" aria-label="Texto del duelo"></p>
        <label class="sr-only" for="race-input">Escribe el texto del duelo</label>
        <textarea id="race-input" class="hidden-live-input" rows="1" autocomplete="off" autocapitalize="off" spellcheck="false" disabled></textarea>
      </div>
      <div class="speed-footer-hint">
        <span id="race-tip">Cuando termine la cuenta regresiva, escribe directo aquí sin usar el mouse.</span>
        <span><kbd>⌫</kbd> retroceder · pegar desactivado</span>
      </div>
      <div id="race-result" class="result" role="status" hidden></div>
      ${keyboard('base', false)}
    </section>`;
  }

  function render() {
    active = true;
    if (!isLoggedIn()) return guestPreview();
    return room ? arena() : lobby();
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
      racersEl.innerHTML =
        room.players
          .map(p => {
            const pos = p.you ? localPosition : p.position;
            const pct = Math.min(100, Math.round((pos / room.text.length) * 100));
            return `<div class="racer ${p.you ? 'you' : ''} ${room.winner === p.username ? 'winner' : ''}">
              <span class="racer-avatar">${esc(p.username[0].toUpperCase())}</span>
              <div class="racer-main">
                <div class="racer-head">
                  <b>${esc(p.username)} ${p.you ? '<small>TÚ</small>' : ''}</b>
                  <span class="racer-stats">${pct}% · ${p.wpm} ppm · ${p.accuracy}%</span>
                </div>
                <progress value="${pos}" max="${room.text.length}" aria-label="Avance de ${esc(p.username)}"></progress>
              </div>
              <span class="racer-state ${p.ready ? 'is-ready' : ''}">${p.ready ? '✓ Listo' : '○ Esperando'}</span>
            </div>`;
          })
          .join('') +
        (room.players.length < 2
          ? '<div class="racer waiting"><span class="racer-avatar">?</span><div class="racer-main"><div class="racer-head"><b>Esperando a tu rival</b></div><small class="racer-sub">Comparte el código o enlace de arriba para invitar.</small></div><span class="racer-state">Pendiente</span></div>'
          : '');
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

    const clockEl = document.querySelector('#race-clock');
    if (clockEl) {
      clockEl.textContent = room.ended
        ? 'Finalizada'
        : room.starts
          ? remaining > 0
            ? `Salida en ${Math.ceil(remaining / 1000)}`
            : `${Math.ceil(Math.max(0, room.starts + room.duration - now()) / 1000)} s`
          : 'Esperando';
      clockEl.classList.toggle('is-countdown', countdown);
      clockEl.classList.toggle('is-running', running);
    }

    const readyRow = document.querySelector('#ready-row');
    const readyBtn = document.querySelector('#ready');
    if (readyRow) readyRow.hidden = running || room.ended;
    if (readyBtn) {
      readyBtn.disabled = me.ready || room.ended;
      readyBtn.textContent = me.ready ? '✓ Estás listo' : 'Estoy listo ✓';
    }

    const textEl = document.querySelector('#race-text');
    if (textEl) {
      textEl.innerHTML = formatTypingHtml
        ? formatTypingHtml(room.text, localPosition)
        : [...room.text]
            .map((c, i) => `<span class="${i < localPosition ? 'typed' : i === localPosition ? 'cursor' : ''}">${esc(c)}</span>`)
            .join('');
    }

    const zone = document.querySelector('#race-zone');
    if (zone) zone.classList.toggle('is-locked', !running);

    const tip = document.querySelector('#race-tip');
    if (tip) {
      tip.textContent = running
        ? '¡En marcha! Escribe directo con tu teclado.'
        : countdown
          ? 'Cuenta regresiva activa… dedos listos.'
          : room.ended
            ? 'Carrera terminada.'
            : 'Esperando a que ambos marquen «Estoy listo».';
    }

    const input = document.querySelector('#race-input');
    if (input) {
      const wasDisabled = input.disabled;
      input.disabled = !running;
      if (running && wasDisabled) input.focus({ preventScroll: true });
    }

    if (running && localPosition < room.text.length) {
      syncKeyboardVisuals(room.text[localPosition], composingDead, false);
    } else {
      syncKeyboardVisuals(null, false, false);
    }

    const resultEl = document.querySelector('#race-result');
    if (resultEl && room.ended) {
      resultEl.hidden = false;
      const headline =
        room.winner === me.username
          ? '¡Victoria! Gran ritmo.'
          : room.winner
            ? 'Buena carrera. ¿Otra ronda?'
            : '¡Empate perfecto!';
      const summary = room.players.map(p => `${esc(p.username)}: ${p.wpm} ppm (${p.accuracy}%)`).join(' · ');
      resultEl.innerHTML = `<div class="result-banner">
        <div>
          <b>${headline}</b>
          <p>${esc(message)} ${summary}</p>
        </div>
        <div class="result-actions">
          <button type="button" class="button dark" data-online="rematch">Nueva sala 1v1 ↗</button>
          <button type="button" class="button" data-online="leave">Volver al lobby</button>
        </div>
      </div>`;
    }
  }

  function tick() {
    if (!active || !room || room.ended) return;
    const clockEl = document.querySelector('#race-clock');
    if (!clockEl) return;
    const remaining = room.starts ? Math.max(0, room.starts - now()) : 0;
    const text = room.starts
      ? remaining > 0
        ? `Salida en ${Math.ceil(remaining / 1000)}`
        : `${Math.ceil(Math.max(0, room.starts + room.duration - now()) / 1000)} s`
      : 'Esperando';
    if (clockEl.textContent !== text) clockEl.textContent = text;
    if (room.starts && remaining <= 0 && document.querySelector('#race-input')?.disabled) {
      update();
    }
  }

  function enqueue(key) {
    if (!room?.starts || now() < room.starts || room.ended) return;
    queue.push({ seq: ++seq, key });
    if (key === 'Backspace') {
      localPosition = Math.max(0, localPosition - 1);
    } else if (key === room.text[localPosition]) {
      localPosition++;
      tone(false);
    } else {
      localErrors++;
      tone(true);
      flashMistake();
    }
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
      const data = await api('duels/input', { code, events });
      if (room?.code !== code) return;
      queue = queue.filter(e => e.seq > data.duel.players.find(p => p.you).seq);
      busy = false;
      adopt(data.duel);
    } catch (e) {
      busy = false;
      notify('Reconectando la carrera… ' + e.message, 'warn');
      try {
        const data = await api('duels/state?code=' + code);
        if (room?.code !== code) return;
        const ack = data.duel.players.find(p => p.you).seq;
        queue = queue.filter(e => e.seq > ack);
        adopt(data.duel);
      } catch {
        // Next poll retries cleanly without dropping unacknowledged events.
      }
    } finally {
      busy = false;
      if (queue.length && !room?.ended && !flushTimer) {
        flushTimer = setTimeout(() => {
          flushTimer = null;
          flush();
        }, 250);
      }
    }
  }

  async function poll() {
    if (!active || !room) return;
    const code = room.code;
    try {
      const data = await api('duels/state?code=' + code);
      if (room?.code === code) adopt(data.duel);
    } catch (e) {
      notify('No se pudo actualizar la sala: ' + e.message, 'error');
    }
  }

  function mount() {
    stop();
    active = true;
    if (!isLoggedIn()) return;

    document.querySelector('#join-form')?.addEventListener('submit', e => {
      e.preventDefault();
      join(document.querySelector('#room-code').value);
    });

    if (!room && resumeCode) {
      const code = resumeCode;
      resumeCode = '';
      join(code, true);
      return;
    }

    const input = document.querySelector('#race-input');
    const zone = document.querySelector('#race-zone');
    zone?.addEventListener('click', () => {
      if (input && !input.disabled) input.focus({ preventScroll: true });
    });

    input?.addEventListener('paste', e => {
      e.preventDefault();
      notify('En los duelos se escribe tecla a tecla.', 'warn');
    });
    input?.addEventListener('compositionstart', () => {
      composingDead = true;
      update();
    });
    input?.addEventListener('compositionend', () => {
      composingDead = false;
      const val = input.value;
      input.value = '';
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
      composingDead = false;
      const value = input.value;
      input.value = '';
      for (const c of value.normalize('NFC')) enqueue(c);
    });

    if (room) {
      update();
      if (!room.ended) {
        timer = setInterval(tick, 180);
        pollTimer = setInterval(poll, 1000);
      }
    }
  }

  function handleGlobalKey(e) {
    if (!active || !room || room.ended) return false;
    const input = document.querySelector('#race-input');
    if (input && !input.disabled && document.activeElement !== input && !e.ctrlKey && !e.metaKey && !e.altKey) {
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
      const d = await api('duels/join', { code: cleaned });
      queue = [];
      busy = false;
      adopt(d.duel);
      seq = you().seq;
      localPosition = you().position;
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
        const data = await api('duels/create', {});
        queue = [];
        busy = false;
        adopt(data.duel);
        seq = you().seq;
        localPosition = you().position;
        rerender();
        return;
      }
      if (name === 'ready' && room) {
        const d = await api('duels/ready', { code: room.code });
        adopt(d.duel);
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
        const data = await api('duels/create', {});
        adopt(data.duel);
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
