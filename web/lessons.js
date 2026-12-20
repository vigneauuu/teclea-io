import { fingerNames } from './keyboards.js';
import {
  computeAccuracy,
  computeWpm,
  isLessonUnlocked,
  countCompletedLessons,
  formatTypingHtml,
  buildWpmChartSvg
} from './metrics.js';
import { $, html, raw, renderHtml } from './dom.js';

export function createLessons({
  getLessons,
  getProgress,
  getPrefs,
  isLoggedIn,
  api,
  refresh,
  loadGuestProgress,
  saveGuestProgressList,
  kb,
  tone,
  notify,
  rerender,
  onOpenSettings
}) {
  let selected = 0;
  let position = 0;
  let errors = 0;
  let streak = 0;
  let started = 0;
  let finished = false;
  let saving = false;
  let result = null;
  let generation = 0;
  let composingDead = false;
  let typedChars = [];
  let wpmSeries = [];
  let errSeconds = new Set();
  let lastSecSampled = 0;
  let lastTypedIdx = -1;
  let tickTimer = null;

  const stopTimer = () => {
    if (tickTimer) {
      clearInterval(tickTimer);
      tickTimer = null;
    }
  };

  function reset() {
    stopTimer();
    generation++;
    position = 0;
    errors = 0;
    streak = 0;
    started = 0;
    finished = false;
    saving = false;
    result = null;
    composingDead = false;
    typedChars = [];
    wpmSeries = [];
    errSeconds = new Set();
    lastSecSampled = 0;
    lastTypedIdx = -1;
  }

  function soundButtonLabel() {
    const style = getPrefs().soundStyle;
    if (style === 'mech') return '♪ Mecánico';
    if (style === 'soft') return '♪ Suave';
    return '♪ Silencio';
  }

  function levelGraphMarkup() {
    const lessons = getLessons();
    const prog = getProgress();
    const l = lessons[selected];
    if (!l) return '';
    const doneCount = countCompletedLessons(prog);
    const pct = lessons.length ? Math.round((100 * doneCount) / lessons.length) : 0;
    return html`<div class="level-graph" id="level-graph" aria-label="Progreso del curso">
      <div class="level-graph-top">
        <span class="level-graph-title"><b>Clase ${selected + 1} de ${lessons.length}</b> · ${l.unit || 'Curso de mecanografía'}</span>
        <span class="level-graph-pct">${doneCount}/${lessons.length} completadas (${pct}%)</span>
      </div>
      <div class="level-track" role="navigation" aria-label="Niveles del curso">
        ${lessons.map((x, i) => {
          const done = !!prog.find(p => p.lesson === i && p.passed);
          const isCur = i === selected;
          const can = isLessonUnlocked(i, prog);
          return html`<button type="button" class="level-node ${done ? 'done' : ''} ${isCur ? 'current' : ''}" data-jump-lesson="${i}" ${raw(can ? '' : 'disabled')} title="Clase ${i + 1}: ${x.title}">${i + 1}</button>`;
        })}
      </div>
    </div>`;
  }

  function render() {
    const lessons = getLessons();
    const prog = getProgress();
    const prefs = getPrefs();
    const l = lessons[selected];
    if (!l) return html`<p class="microcopy">Cargando clases…</p>`;

    return html`<div class="learn-container">
      ${levelGraphMarkup()}
      <section class="practice card">
        <div class="section-top">
          <div>
            <span class="eyebrow">${l.unit || 'CURSO DE MECANOGRAFÍA'} · CLASE ${String(selected + 1).padStart(2, '0')} DE ${lessons.length}</span>
            <h2>${l.title}</h2>
          </div>
          <div class="practice-controls">
            <select id="lesson-jumper" class="lesson-select" aria-label="Cambiar de clase">
              ${lessons.map((x, i) => {
                const done = prog.find(p => p.lesson === i && p.passed);
                const can = isLessonUnlocked(i, prog);
                const prefix = done ? '✓ ' : can ? '' : '🔒 ';
                return html`<option value="${i}" ${raw(i === selected ? 'selected' : '')} ${raw(can ? '' : 'disabled')}>${prefix}Clase ${i + 1}: ${x.title}</option>`;
              })}
            </select>
            <button type="button" class="layout-pill" data-action="open-keyboard-settings">▦ ${kb.layout().name} (${kb.geometry().toUpperCase()})</button>
            <button type="button" class="text-button" data-action="toggle-hands" aria-pressed="${String(prefs.showHands)}">${prefs.showHands ? '✋ Manos: Sí' : '✋ Manos: No'}</button>
            <button type="button" class="text-button" data-action="sound">${soundButtonLabel()}</button>
            <button type="button" class="text-button" data-action="restart">↻ Reiniciar (Tab)</button>
          </div>
        </div>
        <p class="instruction">${l.instruction}</p>
        <div class="metrics">
          <div><strong id="wpm">0</strong><span>palabras / min</span></div>
          <div><strong id="accuracy">100<span>%</span></strong><span>precisión</span></div>
          <div><strong>${l.target}<span>%</span></strong><span>meta</span></div>
          <div><strong id="learn-streak">0</strong><span>racha</span></div>
          <div class="finger-badge"><span class="eyebrow">DEDO RECOMENDADO</span><strong id="finger-hint">Índices en F y J</strong></div>
          <span id="practice-status" class="status">Escribe directo · toca el texto en móvil</span>
        </div>
        <div class="typing-zone" id="typing-zone">
          <p class="target" id="target" aria-label="Texto de la lección: ${l.text}"></p>
          <label class="sr-only" for="typing-input">Escribe el texto de la lección</label>
          <textarea id="typing-input" class="hidden-live-input" rows="1" autocomplete="off" autocapitalize="off" spellcheck="false"></textarea>
        </div>
        <progress id="lesson-progress" value="0" max="${l.text.length}" aria-label="Avance de la lección"></progress>
        <div id="result" class="result" aria-live="polite" hidden></div>
        ${kb.keyboard('base', prefs.showHands)}
      </section>
    </div>`;
  }

  function updateLiveMetrics() {
    const accuracy = Math.round(computeAccuracy(position, errors));
    const elapsedSec = started ? Math.max(1, (performance.now() - started) / 1000) : 0;
    const currentWpm = started ? Math.round(computeWpm(position, elapsedSec)) : 0;
    const accEl = $('#accuracy');
    const wpmEl = $('#wpm');
    const streakEl = $('#learn-streak');
    if (accEl) renderHtml(accEl, html`${accuracy}<span>%</span>`);
    if (wpmEl) wpmEl.textContent = String(currentWpm);
    if (streakEl) streakEl.textContent = String(streak);

    if (started && !finished) {
      const wholeSec = Math.floor(elapsedSec);
      if (wholeSec > lastSecSampled && wholeSec >= 1) {
        lastSecSampled = wholeSec;
        wpmSeries.push(currentWpm);
      }
    }
  }

  function drawTarget() {
    const l = getLessons()[selected];
    const targetEl = $('#target');
    if (!l || !targetEl) return;
    const text = l.text;
    renderHtml(targetEl, raw(formatTypingHtml(text, position, typedChars, Infinity, lastTypedIdx)));

    const progBar = $('#lesson-progress');
    if (progBar) progBar.value = position;
    updateLiveMetrics();

    const hintEl = $('#finger-hint');
    const showHands = getPrefs().showHands;
    if (!finished && position < text.length) {
      const nextChar = text[position];
      const stroke = kb.syncKeyboardVisuals(nextChar, composingDead, showHands);
      if (hintEl && stroke) {
        if (stroke.dead) {
          hintEl.textContent = `1º Tilde (´) con ${fingerNames[stroke.fingerIndex]} → luego ${stroke.nextVowel}`;
        } else if (stroke.altgr) {
          hintEl.textContent = `${fingerNames[stroke.fingerIndex]} + AltGr`;
        } else if (stroke.shift) {
          hintEl.textContent = `${fingerNames[stroke.fingerIndex]} + Shift (${fingerNames[stroke.modFingerIndex]})`;
        } else if (stroke.fingerIndex !== null) {
          hintEl.textContent = fingerNames[stroke.fingerIndex];
        }
      }
    } else if (!finished && position === text.length) {
      kb.syncKeyboardVisuals(null, false, showHands);
      if (hintEl) hintEl.textContent = 'Corrige en rojo con ⌫ o pulsa Enter ↵';
    } else {
      kb.syncKeyboardVisuals(null, false, showHands);
      if (hintEl) hintEl.textContent = '¡Clase terminada! Pulsa Enter ↵';
    }
  }

  function triggerZonePulse(ok) {
    const zone = $('#typing-zone');
    if (!zone) return;
    zone.classList.remove('flash-ok', 'flash-err');
    void zone.offsetWidth;
    zone.classList.add(ok ? 'flash-ok' : 'flash-err');
  }

  function stepBack() {
    composingDead = false;
    if (typedChars.length > 0) {
      typedChars.pop();
      position = typedChars.length;
      lastTypedIdx = -1;
      const text = getLessons()[selected].text;
      const wrongCount = typedChars.reduce((acc, ch, idx) => acc + (ch !== text[idx] ? 1 : 0), 0);
      $('#typing-zone')?.classList.toggle('mistake', wrongCount > 0);
      const st = $('#practice-status');
      if (st) st.textContent = wrongCount > 0 ? `${wrongCount} en rojo · corrige con ⌫ o ←` : 'En marcha · mira la pantalla';
      drawTarget();
    }
  }

  function showResult() {
    const box = $('#result');
    const l = getLessons()[selected];
    if (!box || !l || !result) return;
    box.hidden = false;
    const hasNext = result.passed && selected < getLessons().length - 1;
    const headline = saving
      ? 'Guardando tu avance…'
      : result.saveError
        ? 'No se pudo guardar en la nube.'
        : result.passed
          ? '¡Clase aprobada! Excelente ritmo.'
          : `Casi lo logras. Necesitas ${l.target}% de precisión.`;

    renderHtml(
      box,
      html`<div class="result-panel">
        <div class="result-banner">
          <div>
            <b>${headline}</b>
            <p>${result.accuracy}% precisión · ${result.wpm} ppm · ${result.errors} ${result.errors === 1 ? 'error' : 'errores'}.${
              result.saveError ? html` ${result.saveError}` : ''
            }${
              !isLoggedIn() && result.passed
                ? html` <button type="button" class="inline-link" data-action="open-auth-register">Guardar en la nube ↗</button>`
                : ''
            }</p>
          </div>
          <div class="result-actions">
            ${result.saveError ? html`<button type="button" class="button" data-action="retry-save">Reintentar guardado</button>` : ''}
            <button type="button" class="button btn-lg ${hasNext ? '' : 'dark'}" data-action="restart">↻ Reintentar</button>
            ${hasNext ? html`<button type="button" class="button dark btn-lg" data-action="next">Siguiente clase (Enter ↵) ↗</button>` : ''}
          </div>
        </div>
        ${raw(buildWpmChartSvg(result.series, result.errPoints, { label: `Ritmo en Clase ${selected + 1} (PPM)` }))}
      </div>`
    );
  }

  function refreshGraphDom() {
    const container = document.getElementById('level-graph');
    if (container && container.parentElement) {
      const wrap = document.createElement('div');
      renderHtml(wrap, levelGraphMarkup());
      if (wrap.firstElementChild) container.replaceWith(wrap.firstElementChild);
    }
  }

  function saveGuestAttempt(duration) {
    const list = loadGuestProgress();
    const idx = list.findIndex(x => x.lesson === selected);
    const prev = idx >= 0 ? list[idx] : null;
    const nextEntry = {
      lesson: selected,
      passed: prev?.passed || result.passed ? 1 : 0,
      accuracy: Math.max(prev?.accuracy || 0, result.accuracy),
      wpm: Math.max(prev?.wpm || 0, result.wpm),
      attempts: (prev?.attempts || 0) + 1,
      total: position,
      errors,
      duration
    };
    if (idx >= 0) list[idx] = nextEntry;
    else list.push(nextEntry);
    saveGuestProgressList(list);
    result.saved = true;
    refreshGraphDom();
  }

  async function saveAttempt(duration) {
    const ticket = generation;
    try {
      await api('attempt', { lesson: selected, total: position, errors, duration });
      await refresh();
      if (ticket !== generation) return;
      saving = false;
      result.saved = true;
      result.saveError = null;
      refreshGraphDom();
      showResult();
    } catch (e) {
      if (ticket !== generation) return;
      saving = false;
      result.saveError = e.message;
      result.duration = duration;
      showResult();
    }
  }

  async function finish() {
    finished = true;
    stopTimer();
    const st = $('#practice-status');
    if (st) st.textContent = 'Completada · Pulsa Enter ↵';
    const hintEl = $('#finger-hint');
    if (hintEl) hintEl.textContent = '¡Clase terminada! Pulsa Enter ↵';
    kb.syncKeyboardVisuals(null, false, getPrefs().showHands);
    const duration = Math.max(1, (performance.now() - started) / 1000);
    const accuracy = computeAccuracy(position, errors);
    const wpm = computeWpm(position, duration);
    const finalSeries = wpmSeries.length ? [...wpmSeries, Math.round(wpm)] : [Math.round(wpm), Math.round(wpm)];
    result = {
      accuracy,
      wpm,
      errors,
      passed: accuracy >= getLessons()[selected].target,
      duration,
      series: finalSeries,
      errPoints: [...errSeconds]
    };

    if (isLoggedIn()) {
      saving = true;
      showResult();
      await saveAttempt(duration);
    } else {
      saveGuestAttempt(duration);
      showResult();
    }
  }

  function consume(value) {
    if (finished || !value) return;
    if (!started) {
      started = performance.now();
      stopTimer();
      tickTimer = setInterval(() => {
        if (!finished) updateLiveMetrics();
      }, 400);
    }
    const text = getLessons()[selected].text;
    for (const c of value.normalize('NFC')) {
      if (position >= text.length) break;
      const correct = c === text[position];
      typedChars[position] = c;
      lastTypedIdx = position;
      position = typedChars.length;
      if (correct) {
        streak++;
      } else {
        errors++;
        streak = 0;
        const secIdx = Math.max(0, Math.floor((performance.now() - started) / 1000));
        errSeconds.add(secIdx);
      }
      tone(!correct);
      triggerZonePulse(correct);
      $('#typing-zone')?.classList.toggle('mistake', !correct);
    }
    const wrongCount = typedChars.reduce((acc, ch, idx) => acc + (ch !== text[idx] ? 1 : 0), 0);
    const st = $('#practice-status');
    if (st) {
      st.textContent =
        position === text.length && wrongCount > 0
          ? `${wrongCount} en rojo · corrige con ⌫ o pulsa Enter ↵`
          : wrongCount > 0
            ? `${wrongCount} en rojo · corrige con ⌫ o ←`
            : 'En marcha · mira la pantalla';
    }
    drawTarget();
    if (position === text.length && wrongCount === 0) finish();
  }

  function mount() {
    drawTarget();
    $('#lesson-jumper')?.addEventListener('change', e => {
      selected = Number(e.target.value);
      reset();
      rerender();
    });

    const input = $('#typing-input');
    if (!input) return;
    const isCoarse = matchMedia('(pointer: coarse)').matches;
    if (!isCoarse) input.focus({ preventScroll: true });
    $('#typing-zone')?.addEventListener('click', () => input.focus({ preventScroll: true }));
    input.addEventListener('paste', e => {
      e.preventDefault();
      notify('Escribe tecla a tecla con tus manos.', 'warn');
    });
    input.addEventListener('compositionstart', () => {
      composingDead = true;
      drawTarget();
    });
    input.addEventListener('compositionend', () => {
      composingDead = false;
      consume(input.value);
      input.value = '';
    });
    input.addEventListener('keydown', e => {
      if (e.key === 'Tab') {
        e.preventDefault();
        reset();
        rerender();
        return;
      }
      if (finished) {
        if (e.key === 'Enter') {
          e.preventDefault();
          if (result?.passed && selected < getLessons().length - 1) selected++;
          reset();
          rerender();
        }
        return;
      }
      if (!finished && position === getLessons()[selected].text.length && e.key === 'Enter') {
        e.preventDefault();
        finish();
        return;
      }
      if (e.key === 'Dead') {
        composingDead = true;
        drawTarget();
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
    const input = $('#typing-input');
    if (!input) return;
    if (e.key === 'Tab') {
      e.preventDefault();
      reset();
      rerender();
      return;
    }
    if (finished && e.key === 'Enter') {
      e.preventDefault();
      if (result?.passed && selected < getLessons().length - 1) selected++;
      reset();
      rerender();
      return;
    }
    if (!finished && (e.key === 'ArrowLeft' || e.key === 'Backspace') && document.activeElement !== input) {
      e.preventDefault();
      stepBack();
      input.focus({ preventScroll: true });
      return;
    }
    if (document.activeElement !== input && document.activeElement?.tagName !== 'SELECT' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      input.focus({ preventScroll: true });
    }
  }

  async function handleAction(b) {
    if (b.dataset.jumpLesson !== undefined) {
      const idx = Number(b.dataset.jumpLesson);
      if (isLessonUnlocked(idx, getProgress())) {
        selected = idx;
        reset();
        rerender();
      }
      return true;
    }
    switch (b.dataset.action) {
      case 'restart':
        reset();
        rerender();
        return true;
      case 'next':
        if (selected < getLessons().length - 1) selected++;
        reset();
        rerender();
        return true;
      case 'retry-save':
        if (result) {
          saving = true;
          showResult();
          await saveAttempt(result.duration);
        }
        return true;
      case 'open-keyboard-settings':
        if (onOpenSettings) onOpenSettings();
        return true;
      default:
        return false;
    }
  }

  return {
    render,
    mount,
    reset,
    stop: stopTimer,
    handleGlobalKey,
    handleAction,
    getSelected: () => selected,
    setSelected: idx => {
      selected = Math.max(0, Math.min(idx, Math.max(0, getLessons().length - 1)));
    },
    onResize: () => {
      if (!finished && getPrefs().showHands) {
        const nextChar = getLessons()[selected]?.text[position];
        kb.syncKeyboardVisuals(nextChar, composingDead, true);
      }
    }
  };
}
