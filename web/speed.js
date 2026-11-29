// Modo Libre / Test de Velocidad (15s, 30s, 60s, 25 palabras, 50 palabras)
// Corpora: Español fluido, Tildes y signos, y Código (JS / Python).

const WORDS_ES = [
  'el','la','de','que','en','un','ser','con','por','para','como','pero','todo','esta','cuando',
  'muy','sin','sobre','entre','desde','donde','quien','cada','otro','parte','tiempo','vida','mundo',
  'casa','mano','tecla','ritmo','calma','paso','forma','lugar','punto','texto','frase','mente',
  'idea','juego','nivel','meta','curso','clase','campo','orden','valor','fuerza','camino','puente',
  'nube','viento','bosque','tierra','fuego','agua','luz','sombra','tarde','noche','alba','cielo',
  'mar','costa','monte','valle','sendero','viaje','rumbo','mapa','norte','sur','oeste','este',
  'escribir','leer','mirar','pensar','crear','seguir','volver','subir','bajar','abrir','cerrar',
  'tomar','dejar','llevar','traer','poner','hacer','decir','saber','poder','querer','llegar','pasar',
  'quedar','hablar','sentir','buscar','lograr','medir','probar','entrenar','mejorar','avanzar','ganar',
  'claro','suave','firme','breve','largo','nuevo','viejo','bueno','simple','libre','alto','bajo',
  'fuerte','ligero','estable','exacto','limpio','rapido','lento','seguro','real','vivo','pleno',
  'siempre','nunca','ahora','antes','luego','pronto','cerca','lejos','aqui','bien','mejor','menos',
  'teclado','pantalla','dedos','pulgar','indice','palma','muñeca','postura','enfoque','memoria',
  'proyecto','sistema','codigo','red','datos','archivo','carpeta','ventana','modelo','prueba',
  'velocidad','precision','constancia','practica','energia','silencio','compas','pulso','fluidez'
];

const PHRASES_ACCENT = [
  'La práctica metódica transforma la agilidad de tus manos cada día.',
  '¿Sabías que escribir sin mirar el teclado libera tu atención para pensar mejor?',
  '¡Qué sensación tan cómoda cuando los diez dedos encuentran su ritmo natural!',
  'Canción, brújula, médico, árbol, fácil, rápido, música, camión y también.',
  'El informe (versión 2.4) confirmó que el 92% superó las 60 palabras por minuto.',
  'Respira con calma: primero precisión, después velocidad; todo llega con constancia.',
  'Santiago, Bogotá, Córdoba, Valparaíso y Málaga comparten el mismo idioma vivo.',
  'Entre comas, puntos y guiones, cada pausa breve ordena mejor las ideas.',
  'Durante 15 minutos diarios, tu memoria muscular consolida cada fila del teclado.',
  '¿Cuál es tu próximo objetivo? Superar el 96% de precisión sin apurar los dedos.'
];

const SNIPPETS_CODE = [
  'const speed = Math.round((chars / 5) / (seconds / 60));',
  'async function fetchUser(id) { return await api.get(`/users/${id}`); }',
  'const clean = items.filter(x => x.active && x.score >= 90);',
  'for (const [key, value] of Object.entries(config)) { map.set(key, value); }',
  'def accuracy(ok: int, errs: int) -> float: return round(100 * ok / (ok + errs), 1)',
  'export default function Card({ title, active = false }) { return title; }',
  'const [count, setCount] = useState(0); useEffect(() => sync(count), [count]);',
  'try { const res = await fetch(url); if (!res.ok) throw new Error("HTTP"); } catch (e) {}',
  'SELECT username, MAX(wpm) AS best FROM attempts GROUP BY username ORDER BY best DESC;',
  'git commit -m "feat: improve typing engine and keyboard calibration"',
  'const unique = [...new Set(words.map(w => w.trim().toLowerCase()))];',
  'if (index < text.length && key === text[index]) { streak += 1; }'
];

const MODES = [
  { id: '15s', label: '15 s', type: 'time', value: 15 },
  { id: '30s', label: '30 s', type: 'time', value: 30 },
  { id: '60s', label: '60 s', type: 'time', value: 60 },
  { id: '25w', label: '25 pal.', type: 'words', value: 25 },
  { id: '50w', label: '50 pal.', type: 'words', value: 50 }
];

const CORPORA = [
  { id: 'es', label: 'Español' },
  { id: 'accent', label: 'Tildes y signos' },
  { id: 'code', label: 'Código' }
];

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function generateText(modeObj, corpusId) {
  const targetWords = modeObj.type === 'words' ? modeObj.value : Math.max(60, modeObj.value * 3);
  if (corpusId === 'es') {
    const out = [];
    let prev = '';
    for (let i = 0; i < targetWords; i++) {
      let w = pickRandom(WORDS_ES);
      if (w === prev) w = pickRandom(WORDS_ES);
      out.push(w);
      prev = w;
    }
    return out.join(' ');
  }
  const pool = corpusId === 'code' ? SNIPPETS_CODE : PHRASES_ACCENT;
  const shuffled = [...pool].sort(() => Math.random() - 0.5);
  const out = [];
  let wordsCount = 0;
  let idx = 0;
  while (wordsCount < targetWords) {
    const chunk = shuffled[idx % shuffled.length];
    idx++;
    if (modeObj.type === 'words') {
      const split = chunk.split(' ');
      const needed = targetWords - wordsCount;
      out.push(split.slice(0, needed).join(' '));
      wordsCount += Math.min(split.length, needed);
    } else {
      out.push(chunk);
      wordsCount += chunk.split(' ').length;
    }
  }
  return out.join(' ');
}

function buildSparklineSvg(series, errPoints) {
  if (!series.length) return '';
  const w = 520, h = 128, padL = 34, padR = 14, padT = 14, padB = 24;
  const innerW = w - padL - padR;
  const innerH = h - padT - padB;
  const maxWpm = Math.max(30, Math.ceil(Math.max(...series) / 10) * 10);
  const stepX = series.length > 1 ? innerW / (series.length - 1) : innerW;
  const coords = series.map((v, i) => {
    const x = padL + (series.length > 1 ? i * stepX : innerW / 2);
    const y = padT + innerH - (Math.min(maxWpm, Math.max(0, v)) / maxWpm) * innerH;
    return [Number(x.toFixed(1)), Number(y.toFixed(1))];
  });
  const linePoints = coords.map(([x, y]) => `${x},${y}`).join(' ');
  const areaPath =
    coords.length > 1
      ? `M ${coords[0][0]},${padT + innerH} L ${coords.map(([x, y]) => `${x},${y}`).join(' L ')} L ${coords[coords.length - 1][0]},${padT + innerH} Z`
      : '';
  const midVal = Math.round(maxWpm / 2);
  const errDots = errPoints
    .filter(sec => sec >= 0 && sec < coords.length)
    .map(sec => `<circle class="spark-err" cx="${coords[sec][0]}" cy="${coords[sec][1]}" r="3.6" />`)
    .join('');

  return `<div class="spark-wrap">
    <div class="spark-header">
      <span class="eyebrow">RITMO POR SEGUNDO (PPM)</span>
      <span class="spark-legend"><i></i> Velocidad ${errPoints.length ? '<b class="spark-err-dot"></b> Errores' : ''}</span>
    </div>
    <svg class="spark-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="Gráfica de palabras por minuto durante el test">
      <line class="spark-grid" x1="${padL}" y1="${padT}" x2="${w - padR}" y2="${padT}" />
      <line class="spark-grid" x1="${padL}" y1="${padT + innerH / 2}" x2="${w - padR}" y2="${padT + innerH / 2}" />
      <line class="spark-grid" x1="${padL}" y1="${padT + innerH}" x2="${w - padR}" y2="${padT + innerH}" />
      <text class="spark-axis" x="${padL - 6}" y="${padT + 4}" text-anchor="end">${maxWpm}</text>
      <text class="spark-axis" x="${padL - 6}" y="${padT + innerH / 2 + 4}" text-anchor="end">${midVal}</text>
      <text class="spark-axis" x="${padL - 6}" y="${padT + innerH + 4}" text-anchor="end">0</text>
      ${areaPath ? `<path class="spark-area" d="${areaPath}" />` : ''}
      ${coords.length > 1 ? `<polyline class="spark-line" points="${linePoints}" />` : `<circle class="spark-point" cx="${coords[0][0]}" cy="${coords[0][1]}" r="4" />`}
      ${errDots}
      <text class="spark-axis" x="${padL}" y="${h - 6}" text-anchor="start">1 s</text>
      <text class="spark-axis" x="${w - padR}" y="${h - 6}" text-anchor="end">${series.length} s</text>
    </svg>
  </div>`;
}

export function createSpeed({ esc, formatTypingHtml, keyboard, updateHandsOverlay, resolveStroke, syncKeyboardVisuals, tone, notify, getPrefs, onSaveRecord }) {
  let modeId = '30s';
  let corpusId = 'es';
  let showKeyboard = false;
  let text = '';
  let typed = [];
  let position = 0;
  let errors = 0;
  let streak = 0;
  let bestStreak = 0;
  let started = 0;
  let finished = false;
  let composingDead = false;
  let tickTimer = null;
  let wpmSeries = [];
  let errSeconds = new Set();
  let lastResult = null;
  let rerender = () => {};

  const currentMode = () => MODES.find(m => m.id === modeId) || MODES[1];

  function stopTimer() {
    if (tickTimer) {
      clearInterval(tickTimer);
      tickTimer = null;
    }
  }

  function reset(newText = true) {
    stopTimer();
    if (newText || !text) text = generateText(currentMode(), corpusId);
    typed = [];
    position = 0;
    errors = 0;
    streak = 0;
    bestStreak = 0;
    started = 0;
    finished = false;
    composingDead = false;
    wpmSeries = [];
    errSeconds = new Set();
    lastResult = null;
  }

  function calcLiveStats() {
    const elapsedSec = started ? Math.max(0.5, (performance.now() - started) / 1000) : 0;
    let correctChars = 0;
    for (let i = 0; i < typed.length; i++) {
      if (typed[i] === text[i]) correctChars++;
    }
    const netWpm = elapsedSec > 0 ? Math.max(0, Math.round((correctChars / 5) / (elapsedSec / 60))) : 0;
    const rawWpm = elapsedSec > 0 ? Math.max(0, Math.round((typed.length / 5) / (elapsedSec / 60))) : 0;
    const totalPresses = correctChars + errors;
    const accuracy = totalPresses > 0 ? Math.round((1000 * correctChars) / totalPresses) / 10 : 100;
    return { elapsedSec, correctChars, netWpm, rawWpm, accuracy };
  }

  function completeTest() {
    if (finished) return;
    finished = true;
    stopTimer();
    const { elapsedSec, correctChars, netWpm, rawWpm, accuracy } = calcLiveStats();
    const mode = currentMode();
    const durationSec = mode.type === 'time' ? mode.value : Math.max(1, Math.round(elapsedSec * 10) / 10);
    const finalWpm = Math.round(((correctChars / 5) / (durationSec / 60)) * 10) / 10;
    const finalRaw = Math.round(((typed.length / 5) / (durationSec / 60)) * 10) / 10;
    if (!wpmSeries.length) wpmSeries.push(Math.round(finalWpm));

    const prevBest = getPrefs().freeStats?.bestWpm || 0;
    const isNewRecord = finalWpm > prevBest && accuracy >= 80;
    lastResult = {
      wpm: finalWpm,
      rawWpm: finalRaw,
      accuracy,
      correctChars,
      errors,
      bestStreak,
      durationSec,
      mode: mode.id,
      corpus: corpusId,
      isNewRecord,
      series: [...wpmSeries],
      errPoints: [...errSeconds]
    };
    onSaveRecord({ wpm: finalWpm, accuracy, mode: mode.id, corpus: corpusId, at: Date.now() });
    rerender();
  }

  function draw() {
    const targetEl = document.querySelector('#speed-target');
    if (!targetEl) return;

    targetEl.innerHTML = formatTypingHtml
      ? formatTypingHtml(text, position, typed)
      : [...text]
          .map((c, i) => {
            if (i < position) {
              const ch = typed[i];
              const ok = ch === c;
              const shown = ok ? c : ch === ' ' ? '␣' : ch;
              return `<span class="${ok ? 'typed' : 'wrong'}">${esc(shown)}</span>`;
            }
            return `<span class="${i === position ? 'cursor' : ''}">${esc(c)}</span>`;
          })
          .join('');

    // Smooth auto-scroll inside fixed-height typing box so cursor stays visible on row 1-2
    const cursorEl = targetEl.querySelector('.cursor');
    const scroller = document.querySelector('#speed-scroller');
    if (cursorEl && scroller) {
      const top = cursorEl.offsetTop;
      const lineH = parseFloat(getComputedStyle(targetEl).lineHeight) || 44;
      scroller.scrollTop = Math.max(0, top - lineH);
    }

    const { elapsedSec, netWpm, accuracy } = calcLiveStats();
    const mode = currentMode();
    const wpmEl = document.querySelector('#speed-wpm');
    const accEl = document.querySelector('#speed-acc');
    const timerEl = document.querySelector('#speed-timer');
    const streakEl = document.querySelector('#speed-streak');
    const progEl = document.querySelector('#speed-progress');

    if (wpmEl) wpmEl.textContent = String(netWpm);
    if (accEl) accEl.innerHTML = `${Math.round(accuracy)}<span>%</span>`;
    if (streakEl) streakEl.textContent = String(streak);

    if (mode.type === 'time') {
      const left = started ? Math.max(0, Math.ceil(mode.value - elapsedSec)) : mode.value;
      if (timerEl) timerEl.textContent = `${left}s`;
      if (progEl) {
        progEl.max = mode.value;
        progEl.value = started ? Math.min(mode.value, elapsedSec) : 0;
      }
    } else {
      const doneWords = text.slice(0, position).trim() ? text.slice(0, position).trim().split(/\s+/).length : 0;
      if (timerEl) timerEl.textContent = `${Math.min(mode.value, doneWords)}/${mode.value}`;
      if (progEl) {
        progEl.max = text.length;
        progEl.value = position;
      }
    }

    if (showKeyboard) {
      if (syncKeyboardVisuals) {
        syncKeyboardVisuals(finished ? null : text[Math.min(position, text.length - 1)], composingDead, getPrefs().showHands !== false);
      } else {
        document.querySelectorAll('.keyboard-stage .key.next, .keyboard-stage .key.mod-next').forEach(el => {
          el.classList.remove('next', 'mod-next');
        });
        if (!finished) {
          const nextChar = text[Math.min(position, text.length - 1)];
          const stroke = resolveStroke(nextChar, composingDead);
          if (stroke.code) document.querySelector(`.keyboard-stage [data-code="${stroke.code}"]`)?.classList.add('next');
          if (stroke.shiftKey) document.querySelector(`.keyboard-stage [data-code="${stroke.shiftKey}"]`)?.classList.add('mod-next');
          if (getPrefs().showHands !== false) {
            requestAnimationFrame(() => updateHandsOverlay(stroke));
          }
        }
      }
    }
  }

  function startLoop() {
    stopTimer();
    let lastSecSampled = 0;
    tickTimer = setInterval(() => {
      if (!started || finished) return;
      const mode = currentMode();
      const { elapsedSec, netWpm } = calcLiveStats();
      const wholeSec = Math.floor(elapsedSec);
      if (wholeSec > lastSecSampled && wholeSec >= 1) {
        lastSecSampled = wholeSec;
        wpmSeries.push(netWpm);
      }
      if (mode.type === 'time' && elapsedSec >= mode.value) {
        completeTest();
        return;
      }
      draw();
    }, 200);
  }

  function stepBack() {
    composingDead = false;
    if (typed.length > 0) {
      typed.pop();
      position = typed.length;
      const hasWrong = typed.some((ch, idx) => ch !== text[idx]);
      document.querySelector('#speed-zone')?.classList.toggle('mistake', hasWrong);
      draw();
    }
  }

  function consume(value) {
    if (finished || !value) return;
    if (!started) {
      started = performance.now();
      startLoop();
    }
    const mode = currentMode();
    for (const c of value.normalize('NFC')) {
      if (position >= text.length) break;
      const correct = c === text[position];
      typed[position] = c;
      position = typed.length;
      if (correct) {
        streak++;
        if (streak > bestStreak) bestStreak = streak;
      } else {
        errors++;
        streak = 0;
        const secIdx = Math.max(0, Math.floor((performance.now() - started) / 1000));
        errSeconds.add(secIdx);
      }
      tone(!correct);
      document.querySelector('#speed-zone')?.classList.toggle('mistake', !correct);
    }

    // Extend text dynamically in time mode if user is super fast
    if (mode.type === 'time' && text.length - position < 80) {
      text += ' ' + generateText(mode, corpusId);
    }

    draw();
    if (mode.type === 'words' && position >= text.length) {
      completeTest();
    }
  }

  function render() {
    if (!text) reset(true);
    const mode = currentMode();
    const best = getPrefs().freeStats?.bestWpm || 0;
    const showHands = getPrefs().showHands !== false;

    const toolbar = `<div class="speed-toolbar">
      <div class="pill-group" role="group" aria-label="Duración o extensión">
        ${MODES.map(m => `<button type="button" class="pill-btn ${modeId === m.id ? 'active' : ''}" data-speed-mode="${m.id}">${m.label}</button>`).join('')}
      </div>
      <div class="pill-group" role="group" aria-label="Tipo de texto">
        ${CORPORA.map(c => `<button type="button" class="pill-btn ${corpusId === c.id ? 'active' : ''}" data-speed-corpus="${c.id}">${c.label}</button>`).join('')}
      </div>
      <div class="speed-toggles">
        <button type="button" class="text-button" data-speed-action="toggle-kb">${showKeyboard ? '⌨ Ocultar teclado' : '⌨ Ver teclado'}</button>
        <button type="button" class="text-button" data-speed-action="restart">↻ Nuevo texto (Tab)</button>
      </div>
    </div>`;

    if (finished && lastResult) {
      return `<div class="learn-container">
        <div class="page-heading compact-heading">
          <div>
            <p class="eyebrow">TEST DE VELOCIDAD · RESULTADO</p>
            <h1>${lastResult.wpm} <span class="unit-accent">ppm</span>${lastResult.isNewRecord ? ' <span class="record-badge">★ Nuevo récord</span>' : ''}</h1>
          </div>
          <div class="heading-actions">
            <button type="button" class="button dark btn-lg" data-speed-action="restart">Siguiente test (Enter ↵) ↻</button>
          </div>
        </div>
        ${toolbar}
        <section class="card speed-result-card">
          <div class="speed-result-grid">
            <div class="metric-tile primary">
              <span>Velocidad neta</span>
              <strong>${lastResult.wpm}<small> ppm</small></strong>
            </div>
            <div class="metric-tile">
              <span>Precisión</span>
              <strong>${lastResult.accuracy}<small>%</small></strong>
            </div>
            <div class="metric-tile">
              <span>Velocidad bruta</span>
              <strong>${lastResult.rawWpm}<small> ppm</small></strong>
            </div>
            <div class="metric-tile">
              <span>Mejor racha</span>
              <strong>${lastResult.bestStreak}<small> teclas</small></strong>
            </div>
            <div class="metric-tile">
              <span>Caracteres</span>
              <strong>${lastResult.correctChars}<small> / ${lastResult.errors} err</small></strong>
            </div>
          </div>
          ${buildSparklineSvg(lastResult.series, lastResult.errPoints)}
          <div class="result-footer-row">
            <span class="microcopy">Modo: <b>${esc(mode.label)}</b> · Texto: <b>${esc(CORPORA.find(c => c.id === corpusId)?.label || corpusId)}</b> · Récord personal: <b>${Math.max(best, lastResult.wpm)} ppm</b></span>
            <button type="button" class="button dark" data-speed-action="restart">Intentar otra vez (Tab) ↻</button>
          </div>
        </section>
      </div>`;
    }

    return `<div class="learn-container">
      <div class="page-heading compact-heading">
        <div>
          <p class="eyebrow">MODO LIBRE · TEST DE VELOCIDAD</p>
          <h1>Mide tu ritmo<span class="dot">.</span></h1>
        </div>
        ${best > 0 ? `<span class="mode-badge">★ Récord personal: ${best} ppm</span>` : '<span class="mode-badge">Empieza a escribir directo</span>'}
      </div>
      ${toolbar}
      <section class="card practice speed-card">
        <div class="metrics speed-metrics">
          <div><strong id="speed-wpm">0</strong><span>palabras / min</span></div>
          <div><strong id="speed-acc">100<span>%</span></strong><span>precisión</span></div>
          <div><strong id="speed-timer">${mode.type === 'time' ? mode.value + 's' : '0/' + mode.value}</strong><span>${mode.type === 'time' ? 'restante' : 'palabras'}</span></div>
          <div><strong id="speed-streak">0</strong><span>racha</span></div>
          <span class="status">${started ? 'En marcha · Tab para reiniciar' : 'Escribe la primera letra para iniciar el reloj'}</span>
        </div>
        <div class="typing-zone speed-typing-zone" id="speed-zone">
          <div class="speed-scroller" id="speed-scroller">
            <p class="target speed-target" id="speed-target" aria-label="Texto del test de velocidad"></p>
          </div>
          <label class="sr-only" for="speed-input">Escribe el texto del test</label>
          <textarea id="speed-input" class="hidden-live-input" rows="1" autocomplete="off" autocapitalize="off" spellcheck="false"></textarea>
        </div>
        <progress id="speed-progress" value="0" max="${mode.type === 'time' ? mode.value : text.length}" aria-label="Progreso del test"></progress>
        <div class="speed-footer-hint">
          <span><kbd>Tab</kbd> reiniciar con nuevo texto</span>
          <span><kbd>⌫</kbd> o <kbd>←</kbd> corregir errores</span>
        </div>
        ${showKeyboard ? keyboard('base', showHands) : ''}
      </section>
    </div>`;
  }

  function mount() {
    const input = document.querySelector('#speed-input');
    draw();
    if (!input) return;
    input.focus({ preventScroll: true });
    document.querySelector('#speed-zone')?.addEventListener('click', () => input.focus({ preventScroll: true }));
    input.addEventListener('paste', e => {
      e.preventDefault();
      notify('En el test de velocidad se escribe tecla a tecla.');
    });
    input.addEventListener('compositionstart', () => {
      composingDead = true;
      draw();
    });
    input.addEventListener('compositionend', () => {
      composingDead = false;
      consume(input.value);
      input.value = '';
    });
    input.addEventListener('keydown', e => {
      if (e.key === 'Tab') {
        e.preventDefault();
        reset(true);
        rerender();
        return;
      }
      if (e.key === 'Dead') {
        composingDead = true;
        draw();
        return;
      }
      if (e.key === 'Backspace' || e.key === 'ArrowLeft') {
        e.preventDefault();
        stepBack();
      }
    });
    input.addEventListener('input', e => {
      if (e.isComposing) return;
      composingDead = false;
      consume(input.value);
      input.value = '';
    });
  }

  function handleGlobalKey(e) {
    if (e.key === 'Tab') {
      e.preventDefault();
      reset(true);
      rerender();
      return true;
    }
    if (finished && e.key === 'Enter') {
      e.preventDefault();
      reset(true);
      rerender();
      return true;
    }
    const input = document.querySelector('#speed-input');
    if (input && document.activeElement !== input && !e.ctrlKey && !e.metaKey && !e.altKey) {
      if (e.key === 'Backspace' || e.key === 'ArrowLeft') {
        e.preventDefault();
        stepBack();
      }
      input.focus({ preventScroll: true });
    }
    return false;
  }

  function action(kind, val) {
    if (kind === 'mode' && val) {
      modeId = val;
      reset(true);
      rerender();
    } else if (kind === 'corpus' && val) {
      corpusId = val;
      reset(true);
      rerender();
    } else if (kind === 'toggle-kb') {
      showKeyboard = !showKeyboard;
      rerender();
    } else if (kind === 'restart') {
      reset(true);
      rerender();
    }
  }

  return {
    render,
    mount,
    stop: stopTimer,
    reset,
    action,
    handleGlobalKey,
    setRender: fn => { rerender = fn; }
  };
}
