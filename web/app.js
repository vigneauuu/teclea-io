import { createOnline } from './online.js';
import { createSpeed } from './speed.js';
import {
  codes,
  layouts,
  brands,
  catalogModels,
  label,
  isDeadKey,
  finger,
  fingerNames,
  resolveExpectedStroke,
  physicalRows
} from './keyboards.js';

const $ = s => document.querySelector(s);
const esc = s =>
  String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const DEFAULT_PREFS = {
  layout: 'latam',
  geometry: 'iso',
  custom: {},
  sound: true,
  soundStyle: 'soft',
  showHands: true,
  theme: 'light',
  tutorialDone: false,
  keyboardChosen: false,
  freeStats: { bestWpm: 0, testsCompleted: 0, history: [] }
};

let lessons = [];
let session = { user: null };
let guestMode = sessionStorage.getItem('teclea-guest') === '1';
let view = 'home';
let lastRenderedView = '';
let selected = 0;
let position = 0;
let errors = 0;
let streak = 0;
let started = 0;
let finished = false;
let saving = false;
let result = null;
let calibrating = false;
let activeLayer = 'base';
let brand = 'ASUS';
let audio = null;
let noiseBuffer = null;
let generation = 0;
let composingDead = false;
let typedChars = [];
let authMode = 'register';
let learnTickTimer = null;
let toastTimer = null;
let pendingInvite = (new URL(location.href).searchParams.get('sala') || '')
  .trim()
  .toUpperCase()
  .replace(/[^A-Z2-9]/g, '')
  .slice(0, 6);

function cleanCustomMap(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  return Object.fromEntries(
    Object.entries(raw).filter(([k, v]) => !k.startsWith('p_') && typeof v === 'string' && v.length <= 8)
  );
}

function normalizePrefs(raw) {
  const merged = { ...DEFAULT_PREFS, ...(raw || {}) };
  merged.custom = cleanCustomMap(merged.custom);
  if (!['soft', 'mech', 'off'].includes(merged.soundStyle)) {
    merged.soundStyle = merged.sound === false ? 'off' : 'soft';
  }
  merged.sound = merged.soundStyle !== 'off';
  merged.showHands = merged.showHands !== false;
  merged.theme = merged.theme === 'dark' ? 'dark' : 'light';
  const fs = merged.freeStats && typeof merged.freeStats === 'object' ? merged.freeStats : {};
  merged.freeStats = {
    bestWpm: Number.isFinite(fs.bestWpm) ? fs.bestWpm : 0,
    testsCompleted: Number.isInteger(fs.testsCompleted) ? fs.testsCompleted : 0,
    history: Array.isArray(fs.history) ? fs.history.slice(0, 20) : []
  };
  return merged;
}

let prefs = normalizePrefs(
  (() => {
    try {
      return JSON.parse(localStorage.getItem('teclea-preferences') || localStorage.getItem('teclario-preferences') || '{}');
    } catch {
      return {};
    }
  })()
);

function applyTheme() {
  const dark = prefs.theme === 'dark';
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', dark ? '#111714' : '#f5f4ee');
}
applyTheme();

function loadGuestProgress() {
  try {
    const raw = JSON.parse(localStorage.getItem('teclea-guest-progress') || '[]');
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

function saveGuestProgressList(list) {
  localStorage.setItem('teclea-guest-progress', JSON.stringify(list));
}

const layout = () => layouts.find(x => x.id === prefs.layout) || layouts[0];
const geometry = () => (['ansi', 'iso'].includes(prefs.geometry) ? prefs.geometry : layout().shape);
const keyboardChosen = () => !!(prefs.tutorialDone || prefs.keyboardChosen);
const isLoggedIn = () => !!session.user;

function progress() {
  const source = session.user ? session.progress || [] : loadGuestProgress();
  const map = new Map();
  for (const p of source) {
    const idx = Number(p.lesson);
    if (!Number.isInteger(idx)) continue;
    map.set(idx, { ...p, lesson: idx });
  }
  return [...map.values()].sort((a, b) => a.lesson - b.lesson);
}

const completed = () => progress().filter(x => x.passed).length;
const unlocked = i => i === 0 || !!progress().find(x => x.lesson === i - 1 && x.passed);

async function api(path, body) {
  const response = await fetch('/api/' + path, {
    method: body ? 'POST' : 'GET',
    credentials: 'same-origin',
    headers: body ? { 'Content-Type': 'application/json', 'X-CSRF-Token': session.csrf || '' } : {},
    body: body ? JSON.stringify(body) : undefined
  }).catch(() => {
    throw new Error('No se pudo conectar. Revisa tu conexión y vuelve a intentar.');
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'No se pudo completar la solicitud.');
  return data;
}

async function refresh() {
  session = await api('session');
  if (session.user) {
    guestMode = false;
    sessionStorage.removeItem('teclea-guest');
    if (session.preferences && Object.keys(session.preferences).length > 0) {
      prefs = normalizePrefs({ ...prefs, ...session.preferences });
    }
    applyTheme();
  }
}

async function savePrefs() {
  prefs = normalizePrefs(prefs);
  applyTheme();
  localStorage.setItem('teclea-preferences', JSON.stringify(prefs));
  if (session.user) {
    await api('preferences', {
      layout: prefs.layout,
      geometry: geometry(),
      sound: prefs.soundStyle !== 'off',
      soundStyle: prefs.soundStyle,
      showHands: prefs.showHands,
      theme: prefs.theme,
      tutorialDone: keyboardChosen(),
      keyboardChosen: keyboardChosen(),
      custom: cleanCustomMap(prefs.custom),
      freeStats: prefs.freeStats
    });
  }
}

function notify(message, kind = 'info') {
  const root = $('#toast-root');
  if (!root || !message) return;
  clearTimeout(toastTimer);
  root.innerHTML = `<div class="toast toast-${esc(kind)}" role="status">${esc(message)}</div>`;
  toastTimer = setTimeout(() => {
    const t = root.querySelector('.toast');
    if (t) t.classList.add('toast-out');
    setTimeout(() => {
      if (root.querySelector('.toast-out')) root.innerHTML = '';
    }, 240);
  }, 3400);
}

function stopLearnTimer() {
  if (learnTickTimer) {
    clearInterval(learnTickTimer);
    learnTickTimer = null;
  }
}

function reset() {
  stopLearnTimer();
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
}

function ensureAudio() {
  audio ??= new AudioContext();
  if (audio.state === 'suspended') audio.resume();
  if (!noiseBuffer) {
    const len = Math.floor(audio.sampleRate * 0.03);
    noiseBuffer = audio.createBuffer(1, len, audio.sampleRate);
    const ch = noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.25));
    }
  }
}

function tone(wrong = false) {
  if (prefs.soundStyle === 'off' || !prefs.sound) return;
  try {
    ensureAudio();
    const t = audio.currentTime;
    if (prefs.soundStyle === 'mech') {
      // Crisp filtered tactile click + low switch resonance
      const src = audio.createBufferSource();
      src.buffer = noiseBuffer;
      const filter = audio.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = wrong ? 620 : 1950;
      filter.Q.value = 1.4;
      const ng = audio.createGain();
      ng.gain.setValueAtTime(wrong ? 0.08 : 0.065, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.024);
      src.connect(filter);
      filter.connect(ng);
      ng.connect(audio.destination);
      src.start(t);

      const o = audio.createOscillator();
      const g = audio.createGain();
      o.type = wrong ? 'sawtooth' : 'triangle';
      o.frequency.setValueAtTime(wrong ? 125 : 190, t);
      o.frequency.exponentialRampToValueAtTime(wrong ? 82 : 95, t + 0.038);
      g.gain.setValueAtTime(wrong ? 0.045 : 0.038, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.042);
      o.connect(g);
      g.connect(audio.destination);
      o.start(t);
      o.stop(t + 0.045);
      return;
    }

    const o = audio.createOscillator();
    const g = audio.createGain();
    o.type = 'sine';
    o.frequency.value = wrong ? 190 : 520;
    o.connect(g);
    g.connect(audio.destination);
    g.gain.setValueAtTime(0.025, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.052);
    o.start(t);
    o.stop(t + 0.056);
  } catch {}
}

function miniKeyboard(l, shapeOverride) {
  const shape = shapeOverride || l.shape;
  return `<div class="mini-keyboard ${shape}" aria-hidden="true">${physicalRows({ ...l, shape })
    .slice(1, 4)
    .map(
      row =>
        `<div>${row
          .map(
            c =>
              `<i class="${c.startsWith('Key') ? '' : 'mini-utility'} ${['KeyF', 'KeyJ'].includes(c) ? 'mini-anchor' : ''}">${esc(
                c === 'ISOEnterTop'
                  ? '↵'
                  : c === 'ShiftLeft' || c === 'ShiftRight'
                    ? '⇧'
                    : c === 'Enter'
                      ? '↵'
                      : c === 'CapsLock'
                        ? '⇪'
                        : c === 'Tab'
                          ? '⇥'
                          : label(c, l)
              )}</i>`
          )
          .join('')}</div>`
    )
    .join('')}</div>`;
}

let handsSvgDoc = null;
async function fetchHandsSvg() {
  if (handsSvgDoc) return handsSvgDoc;
  try {
    const res = await fetch('/hands.svg');
    if (!res.ok) return null;
    const text = await res.text();
    const doc = new DOMParser().parseFromString(text, 'image/svg+xml');
    handsSvgDoc = doc.querySelector('#hand-both');
    return handsSvgDoc;
  } catch {
    return null;
  }
}

const CODE_TO_HAND = {
  KeyA: 'hand-a', KeyB: 'hand-b', KeyC: 'hand-c', KeyD: 'hand-d', KeyE: 'hand-e',
  KeyF: 'hand-f', KeyG: 'hand-g', KeyH: 'hand-h', KeyI: 'hand-i', KeyJ: 'hand-j',
  KeyK: 'hand-k', KeyL: 'hand-l', KeyM: 'hand-m', KeyN: 'hand-n', KeyO: 'hand-o',
  KeyP: 'hand-p', KeyQ: 'hand-q', KeyR: 'hand-r', KeyS: 'hand-s', KeyT: 'hand-t',
  KeyU: 'hand-u', KeyV: 'hand-v', KeyW: 'hand-w', KeyX: 'hand-x', KeyY: 'hand-y',
  KeyZ: 'hand-z',
  Digit1: 'hand-1', Digit2: 'hand-2', Digit3: 'hand-3', Digit4: 'hand-4', Digit5: 'hand-5',
  Digit6: 'hand-6', Digit7: 'hand-7', Digit8: 'hand-8', Digit9: 'hand-9', Digit0: 'hand-0',
  Minus: 'hand-minus', Equal: 'hand-equal', Backquote: 'hand-tilda',
  BracketLeft: 'hand-left-center-bracket', BracketRight: 'hand-right-center-bracket',
  Backslash: 'hand-backslash', IntlBackslash: 'hand-backslash',
  Semicolon: 'hand-semicolon', Quote: 'hand-single-quote',
  Comma: 'hand-comma', Period: 'hand-dot', Slash: 'hand-slash',
  Space: 'hand-space', Enter: 'hand-enter', Tab: 'hand-tab', Backspace: 'hand-equal',
  ShiftLeft: 'hand-shift-left', ShiftRight: 'hand-shift-right',
  AltLeft: 'hand-alt-left', AltRight: 'hand-alt-right'
};

const LEFT_HAND_CODES = new Set([
  'KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG',
  'KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5',
  'Backquote', 'Tab', 'CapsLock', 'ShiftLeft', 'AltLeft', 'IntlBackslash'
]);

function handsOverlaySvg() {
  return '<div id="hands-wrapper" class="hands-overlay" aria-hidden="true"></div>';
}

function keyboard(showLayer = activeLayer, withOverlay = false) {
  return `<div class="keyboard-scroll"><div class="keyboard-stage ${withOverlay ? 'with-hands' : ''}"><div class="keyboard ${geometry()}" aria-label="Teclado visual: ${esc(layout().name)} (${showLayer})">${physicalRows({ ...layout(), shape: geometry() })
    .map(
      row =>
        `<div class="key-row">${row
          .map(c => {
            const txt = c === 'ISOEnterTop' ? '↵' : label(c, layout(), prefs.custom, showLayer);
            const dead = isDeadKey(c, layout());
            return `<div aria-hidden="true" data-code="${c === 'ISOEnterTop' ? 'Enter' : c}" class="key finger-${finger(c)} ${c === 'Space' ? 'space' : ''} ${!c.startsWith('Key') && !c.startsWith('Digit') ? 'utility' : ''} ${c === 'ISOEnterTop' ? 'iso-enter-top' : ''} ${['KeyF', 'KeyJ'].includes(c) ? 'anchor' : ''} ${dead ? 'dead-key' : ''}" title="${dead ? 'Tecla muerta (acento/diacrítico)' : ''}">${esc(txt)}</div>`;
          })
          .join('')}</div>`
    )
    .join('')}</div>${withOverlay ? handsOverlaySvg() : ''}</div></div>`;
}

function updateHandsOverlay(stroke) {
  const container = document.getElementById('hands-wrapper');
  const board = document.querySelector('.keyboard-stage .keyboard');
  if (!container || !board) return;
  if (!prefs.showHands) {
    container.innerHTML = '';
    return;
  }
  let svg = container.querySelector('#hand-both');
  if (!svg) {
    if (!handsSvgDoc) {
      fetchHandsSvg().then(() => updateHandsOverlay(stroke));
      return;
    }
    container.innerHTML = '';
    svg = handsSvgDoc.cloneNode(true);
    container.appendChild(svg);
  }
  const boardRect = board.getBoundingClientRect();
  if (!boardRect.width || !boardRect.height) return;
  const svgScale = 900 / boardRect.width;

  function keyCenter(code) {
    const el = board.querySelector(`[data-code="${code}"]`);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return {
      cx: (r.left + r.width / 2 - boardRect.left) * svgScale,
      cy: (r.top + r.height / 2 - boardRect.top) * svgScale
    };
  }

  const sx = 1.68;
  const sy = 1.5;
  const fCenter = keyCenter('KeyF') || { cx: 275, cy: 128 };
  const jCenter = keyCenter('KeyJ') || { cx: 439, cy: 128 };
  let leftPose = 'hand-neutral-left';
  let rightPose = 'hand-neutral-right';
  let leftTx = fCenter.cx - 263 * sx;
  let leftTy = fCenter.cy - 168 * sy;
  let rightTx = jCenter.cx - 354 * sx;
  let rightTy = jCenter.cy - 168 * sy;
  let mainDot = null;
  let modDot = null;

  if (stroke && stroke.code) {
    const code = stroke.code === 'ISOEnterTop' ? 'Enter' : stroke.code;
    const handId = CODE_TO_HAND[code];
    const kc = keyCenter(code);
    if (handId && kc) {
      mainDot = kc;
      if (code === 'Space') {
        rightPose = 'hand-space';
        const g = svg.querySelector(`#${rightPose}`);
        const tx = Number(g?.dataset.tipX || 323.4);
        const ty = Number(g?.dataset.tipY || 218.2);
        mainDot = { cx: kc.cx + 35, cy: kc.cy };
        rightTx = mainDot.cx - tx * sx;
        rightTy = mainDot.cy - ty * sy;
      } else if (LEFT_HAND_CODES.has(code)) {
        leftPose = handId;
        const g = svg.querySelector(`#${leftPose}`);
        const tx = Number(g?.dataset.tipX || 265.6);
        const ty = Number(g?.dataset.tipY || 168.1);
        leftTx = kc.cx - tx * sx;
        leftTy = kc.cy - ty * sy;
        if (stroke.shiftKey) {
          const sc = keyCenter(stroke.shiftKey);
          if (sc) {
            rightPose = stroke.altgr ? 'hand-alt-right' : 'hand-shift-right';
            const sg = svg.querySelector(`#${rightPose}`);
            const stx = Number(sg?.dataset.tipX || (stroke.altgr ? 424.4 : 495.7));
            const sty = Number(sg?.dataset.tipY || (stroke.altgr ? 215.3 : 191));
            rightTx = sc.cx - stx * sx;
            rightTy = sc.cy - sty * sy;
            modDot = sc;
          }
        }
      } else {
        rightPose = handId;
        const g = svg.querySelector(`#${rightPose}`);
        const tx = Number(g?.dataset.tipX || 357.1);
        const ty = Number(g?.dataset.tipY || 159.1);
        rightTx = kc.cx - tx * sx;
        rightTy = kc.cy - ty * sy;
        if (stroke.shiftKey) {
          const sc = keyCenter(stroke.shiftKey);
          if (sc) {
            modDot = sc;
            if (!stroke.altgr) {
              leftPose = 'hand-shift-left';
              const sg = svg.querySelector(`#${leftPose}`);
              const stx = Number(sg?.dataset.tipX || 142.8);
              const sty = Number(sg?.dataset.tipY || 191.9);
              leftTx = sc.cx - stx * sx;
              leftTy = sc.cy - sty * sy;
            }
          }
        }
      }
    }
  }

  const dotEl = svg.querySelector('#finger-press-dot');
  if (dotEl) {
    if (mainDot) {
      dotEl.setAttribute('cx', mainDot.cx.toFixed(1));
      dotEl.setAttribute('cy', mainDot.cy.toFixed(1));
      dotEl.classList.add('dot-active');
    } else {
      dotEl.classList.remove('dot-active');
    }
  }
  const modDotEl = svg.querySelector('#finger-mod-dot');
  if (modDotEl) {
    if (modDot) {
      modDotEl.setAttribute('cx', modDot.cx.toFixed(1));
      modDotEl.setAttribute('cy', modDot.cy.toFixed(1));
      modDotEl.classList.add('dot-active');
    } else {
      modDotEl.classList.remove('dot-active');
    }
  }
  const groups = svg.querySelectorAll('g.hand-pose');
  for (let i = 0; i < groups.length; i++) {
    const g = groups[i];
    if (g.id === leftPose) {
      g.setAttribute('transform', `translate(${leftTx.toFixed(1)},${leftTy.toFixed(1)}) scale(${sx},${sy})`);
      g.classList.add('pose-active');
    } else if (g.id === rightPose) {
      g.setAttribute('transform', `translate(${rightTx.toFixed(1)},${rightTy.toFixed(1)}) scale(${sx},${sy})`);
      g.classList.add('pose-active');
    } else {
      g.classList.remove('pose-active');
    }
  }
}

function syncKeyboardVisuals(nextChar, isComposing = false, withHands = true) {
  document.querySelectorAll('.keyboard-stage .key.next, .keyboard-stage .key.mod-next').forEach(el => {
    el.classList.remove('next', 'mod-next');
  });
  if (!nextChar) {
    if (withHands) requestAnimationFrame(() => updateHandsOverlay(null));
    return null;
  }
  const stroke = resolveExpectedStroke(nextChar, layout(), prefs.custom, isComposing);
  const targetLayer = stroke.shift ? 'shift' : stroke.altgr ? 'altgr' : 'base';
  document.querySelectorAll('.keyboard-stage .key[data-code]').forEach(el => {
    const c = el.dataset.code;
    if (c && c !== 'Enter') el.textContent = label(c, layout(), prefs.custom, targetLayer);
  });
  if (stroke.code) document.querySelector(`.keyboard-stage [data-code="${stroke.code}"]`)?.classList.add('next');
  if (stroke.shiftKey) document.querySelector(`.keyboard-stage [data-code="${stroke.shiftKey}"]`)?.classList.add('mod-next');
  if (withHands) requestAnimationFrame(() => updateHandsOverlay(stroke));
  return stroke;
}

function formatTypingHtml(text, pos, typedArr = null, wrongFrom = Infinity) {
  const chars = [...text];
  let out = '';
  let inWord = false;
  for (let i = 0; i < chars.length; i++) {
    const c = chars[i];
    const isSpace = c === ' ';
    if (isSpace) {
      if (inWord) {
        out += '</span>';
        inWord = false;
      }
      if (i < pos) {
        const typed = typedArr ? typedArr[i] : c;
        const ok = typed === c && i < wrongFrom;
          out += `<span class="sp ${ok ? 'typed' : 'wrong'}">${ok ? ' ' : esc(typed === ' ' ? '␣' : typed)}</span>`;
      } else {
        out += `<span class="sp ${i === pos ? 'cursor' : ''}"> </span>`;
      }
    } else {
      if (!inWord) {
        out += '<span class="word">';
        inWord = true;
      }
      if (i < pos) {
        const typed = typedArr ? typedArr[i] : c;
        const ok = typed === c && i < wrongFrom;
        const shown = ok ? c : typed === ' ' ? '␣' : typed;
        out += `<span class="${ok ? 'typed' : 'wrong'}">${esc(shown)}</span>`;
      } else {
        out += `<span class="${i === pos ? 'cursor' : ''}">${esc(c)}</span>`;
      }
    }
  }
  if (inWord) out += '</span>';
  return out;
}

const online = createOnline({
  api,
  esc,
  formatTypingHtml,
  keyboard,
  syncKeyboardVisuals,
  showHands: () => prefs.showHands,
  notify,
  tone,
  isLoggedIn,
  onRequireAuth: mode => {
    authMode = mode || 'register';
    guestMode = false;
    sessionStorage.removeItem('teclea-guest');
    render();
  }
});
online.setRender(() => {
  view = 'online';
  render();
});

const speed = createSpeed({
  esc,
  formatTypingHtml,
  keyboard,
  updateHandsOverlay,
  resolveStroke: (ch, comp) => resolveExpectedStroke(ch, layout(), prefs.custom, comp),
  syncKeyboardVisuals,
  tone,
  notify,
  getPrefs: () => prefs,
  onSaveRecord: async entry => {
    const fs = prefs.freeStats || { bestWpm: 0, testsCompleted: 0, history: [] };
    const nextBest = entry.accuracy >= 80 ? Math.max(fs.bestWpm || 0, entry.wpm) : fs.bestWpm || 0;
    prefs.freeStats = {
      bestWpm: Math.round(nextBest * 10) / 10,
      testsCompleted: (fs.testsCompleted || 0) + 1,
      history: [entry, ...(fs.history || [])].slice(0, 15)
    };
    try {
      await savePrefs();
    } catch {}
  }
});
speed.setRender(() => {
  view = 'speed';
  render();
});

const popularPresets = [
  {
    id: 'latam-iso',
    layout: 'latam',
    geometry: 'iso',
    title: 'Español Latinoamericano · ISO',
    subtitle: 'Tecla Ñ, @ en la Q, tilde junto a P y Enter alto de 2 filas (estándar en notebooks Latam)'
  },
  {
    id: 'latam-ansi',
    layout: 'latam',
    geometry: 'ansi',
    title: 'Español Latinoamericano · ANSI',
    subtitle: 'Con tecla Ñ, @ en la Q y tecla Enter horizontal ancha de 1 fila'
  },
  {
    id: 'es-iso',
    layout: 'es',
    geometry: 'iso',
    title: 'Español de España · ISO',
    subtitle: 'Con tecla Ñ, Ç, @ en el número 2 y Enter alto de 2 filas'
  },
  {
    id: 'us-ansi',
    layout: 'us',
    geometry: 'ansi',
    title: 'Inglés US · ANSI',
    subtitle: 'Sin tecla Ñ física impresa y Enter horizontal ancho'
  }
];

function modelHint() {
  const m = catalogModels.find(x => x.brand === brand);
  if (!m) {
    return `<div class="model-note"><b>¿No sabes el modelo exacto? No hace falta.</b><p>Compara la tecla Enter (alta ISO vs horizontal ANSI) y fíjate si tienes la Ñ. Si una tecla de símbolo cambia, usa «Personalizar una tecla» abajo.</p></div>`;
  }
  return `<div class="model-note"><b>Ficha de referencia · ${esc(m.family)}</b><p><b>Formato:</b> ${esc(m.form)} · <b>Estado:</b> ${esc(m.verification)}</p><p>${esc(m.notes)}</p><div class="model-chips"><span>Geometrías: ${m.geometries.map(g => g.toUpperCase()).join(' / ')}</span><span>Mapas: ${m.layouts.map(id => layouts.find(l => l.id === id)?.name || id).join(', ')}</span></div></div>`;
}

function layoutCard(l) {
  return `<button type="button" class="layout-card ${layout().id === l.id ? 'selected' : ''}" data-layout="${l.id}" aria-pressed="${layout().id === l.id}">${miniKeyboard(l)}<b>${esc(l.name)}</b><small>${esc(l.tag)}</small><span class="selection-mark">${layout().id === l.id ? '✓' : '○'}</span></button>`;
}

function keyboardPage() {
  return `<div class="learn-container">
    <div class="page-heading compact-heading">
      <div>
        <p class="eyebrow">CONFIGURACIÓN DE TECLADO · CALIBRACIÓN REAL</p>
        <h1>Tu teclado físico<span class="dot">.</span></h1>
        <p>Elige el esquema que coincide con tus teclas físicas y presiona <b>Enter ↵</b> para practicar.</p>
      </div>
      <button type="button" class="button dark btn-lg" data-action="confirm-keyboard">Ir a Mecanografía (Enter ↵) ↗</button>
    </div>
    <section class="card catalog">
      <div class="section-top">
        <h2>1. Elige idioma y forma física</h2>
        <span class="tag">SELECCIÓN RÁPIDA</span>
      </div>
      <div class="preset-grid">
        ${popularPresets
          .map(p => {
            const l = layouts.find(x => x.id === p.layout) || layouts[0];
            const isSel = prefs.layout === p.layout && geometry() === p.geometry;
            return `<button type="button" class="layout-card preset-card ${isSel ? 'selected' : ''}" data-preset-layout="${p.layout}" data-preset-geo="${p.geometry}" aria-pressed="${isSel}">${miniKeyboard(l, p.geometry)}<b>${esc(p.title)}</b><small>${esc(p.subtitle)}</small><span class="selection-mark">${isSel ? '✓ Seleccionado' : 'Elegir'}</span></button>`;
          })
          .join('')}
      </div>
      <details id="more-layouts">
        <summary>Más distribuciones (Dvorak, Colemak, Francés, Alemán, Portugués…) o referencia por marca <span>↓</span></summary>
        <div class="catalog-details">
          <label for="brand">Referencia rápida por marca de notebook</label>
          <select id="brand">${brands.map(x => `<option ${x === brand ? 'selected' : ''}>${x}</option>`).join('')}</select>
          <div id="model-hint">${modelHint()}</div>
          <label for="layout-search">Buscar distribución</label>
          <input id="layout-search" type="search" placeholder="ej: España, US, Colemak, Dvorak…">
          <div class="layout-grid" id="all-layouts">${layouts.map(l => layoutCard(l)).join('')}</div>
        </div>
      </details>
    </section>
    <section class="card calibration">
      <div class="section-top">
        <div>
          <span class="eyebrow">2. PRUEBA EN VIVO Y CALIBRACIÓN</span>
          <h2>Comprueba tus teclas</h2>
        </div>
        <div class="layer-tabs" role="group" aria-label="Capa del teclado">
          ${[
            ['base', 'Normal'],
            ['shift', '⇧ Shift'],
            ['altgr', 'AltGr / ⌥']
          ]
            .map(
              ([id, name]) =>
                `<button type="button" class="button ${activeLayer === id ? 'dark' : ''}" data-layer="${id}">${name}</button>`
            )
            .join('')}
        </div>
      </div>
      <div class="geometry-row">
        <div class="geometry-picker">
          <label for="geometry">Forma de la tecla Enter:</label>
          <select id="geometry">
            <option value="iso" ${geometry() === 'iso' ? 'selected' : ''}>ISO · Enter alto + tecla &lt; &gt; a la izquierda</option>
            <option value="ansi" ${geometry() === 'ansi' ? 'selected' : ''}>ANSI · Enter horizontal de una fila</option>
          </select>
        </div>
        <span id="key-tester-badge" class="key-tester-badge">Pulsa cualquier tecla para probarla</span>
      </div>
      ${keyboard(activeLayer, false)}
      <div class="calibration-actions">
        <button type="button" class="button dark btn-lg" data-action="confirm-keyboard">✓ Confirmar teclado y practicar (Enter ↵)</button>
        <button type="button" class="button" data-action="calibrate">${calibrating ? 'Terminar calibración (Esc)' : 'Corregir una tecla'}</button>
        <button type="button" class="button" data-action="detect">Detectar del navegador</button>
        <button type="button" class="text-button" data-action="clear-custom">Restablecer símbolos</button>
      </div>
      <p class="microcopy" id="calibration-status" aria-live="polite">${
        calibrating
          ? `Calibración activa (${activeLayer}): pulsa en tu teclado físico la tecla que quieres reasignar. Pulsa Escape al terminar.`
          : 'Todas las teclas se iluminan al pulsarlas. Si algún símbolo no coincide con tu teclado real, usa «Corregir una tecla».'
      }</p>
    </section>
  </div>`;
}

function homePage() {
  const bestCourse = Math.max(0, ...progress().map(x => x.wpm || 0));
  const bestFree = prefs.freeStats?.bestWpm || 0;
  const bestOverall = Math.max(bestCourse, bestFree);
  const nextLessonNum = Math.min(completed() + 1, lessons.length);

  return `<div class="home-wrap">
    <section class="home-hero">
      <div>
        <p class="eyebrow">${session.user ? `SESIÓN ACTIVA · ${esc(session.user.username.toUpperCase())}` : 'MODO INVITADO · PROGRESO LOCAL'}</p>
        <h1>¿Cómo quieres practicar hoy<span class="dot">?</span></h1>
      </div>
      <div class="home-summary-pills">
        <span class="summary-pill"><b>${completed()}/${lessons.length}</b> clases</span>
        <span class="summary-pill"><b>${bestOverall}</b> ppm récord</span>
        <button type="button" class="summary-pill summary-pill-btn" data-view="keyboard">▦ ${esc(layout().name)} · ${geometry().toUpperCase()}</button>
      </div>
    </section>
    <div class="hub-grid">
      <button type="button" class="hub-card hub-primary" data-action="enter-typing">
        <div class="hub-top">
          <span class="hub-tag">CURSO GUIADO · ${completed()}/${lessons.length}</span>
          <span class="hub-icon" aria-hidden="true">⌨</span>
        </div>
        <h2>Mecanografía</h2>
        <p>18 clases progresivas con manos vectoriales sobre tu propio teclado hasta dominar tildes, puntuación y números sin mirar abajo.</p>
        <span class="hub-cta">${keyboardChosen() ? `Continuar clase ${nextLessonNum} (Enter ↵) ↗` : 'Elegir teclado y empezar (Enter ↵) ↗'}</span>
      </button>
      <button type="button" class="hub-card" data-view="speed">
        <div class="hub-top">
          <span class="hub-tag">MODO LIBRE · 15S / 30S / 60S / CÓDIGO</span>
          <span class="hub-icon" aria-hidden="true">⚡</span>
        </div>
        <h2>Test de Velocidad</h2>
        <p>Mide tu velocidad real con texto fluido en español, tildes y signos o fragmentos de código JS/Python, con gráfica de PPM al final.</p>
        <span class="hub-cta">Abrir test de velocidad ↗</span>
      </button>
      <button type="button" class="hub-card" data-view="online">
        <div class="hub-top">
          <span class="hub-tag">MULTIJUGADOR · 1V1 EN VIVO</span>
          <span class="hub-icon" aria-hidden="true">⇄</span>
        </div>
        <h2>Duelo 1v1</h2>
        <p>Crea una sala privada con código de 6 caracteres o únete a un amigo para correr en tiempo real sobre el mismo texto.</p>
        <span class="hub-cta">Entrar a duelos 1v1 ↗</span>
      </button>
    </div>
    ${
      !session.user
        ? `<div class="guest-strip">
            <span>Estás practicando en <b>modo invitado</b>. Tu progreso y récords se guardan en este navegador.</span>
            <button type="button" class="button dark" data-action="open-auth-register">Crear cuenta gratis para guardar en la nube ↗</button>
          </div>`
        : ''
    }
  </div>`;
}

function levelGraphHtml() {
  const l = lessons[selected];
  const pct = lessons.length ? Math.round((100 * completed()) / lessons.length) : 0;
  return `<div class="level-graph" aria-label="Progreso del curso">
    <div class="level-graph-top">
      <span class="level-graph-title"><b>Clase ${selected + 1} de ${lessons.length}</b> · ${esc(l.unit || 'Curso de mecanografía')}</span>
      <span class="level-graph-pct">${completed()}/${lessons.length} completadas (${pct}%)</span>
    </div>
    <div class="level-track" role="navigation" aria-label="Niveles del curso">
      ${lessons
        .map((x, i) => {
          const done = !!progress().find(p => p.lesson === i && p.passed);
          const isCur = i === selected;
          const can = unlocked(i);
          return `<button type="button" class="level-node ${done ? 'done' : ''} ${isCur ? 'current' : ''}" data-jump-lesson="${i}" ${can ? '' : 'disabled'} title="Clase ${i + 1}: ${esc(x.title)}">${i + 1}</button>`;
        })
        .join('')}
    </div>
  </div>`;
}

function soundButtonLabel() {
  if (prefs.soundStyle === 'mech') return '♪ Mecánico';
  if (prefs.soundStyle === 'soft') return '♪ Suave';
  return '♪ Silencio';
}

function learn() {
  const l = lessons[selected];
  return `<div class="learn-container">
    ${levelGraphHtml()}
    <section class="practice card">
      <div class="section-top">
        <div>
          <span class="eyebrow">${esc(l.unit || 'CURSO DE MECANOGRAFÍA')} · CLASE ${String(selected + 1).padStart(2, '0')} DE ${lessons.length}</span>
          <h2>${esc(l.title)}</h2>
        </div>
        <div class="practice-controls">
          <select id="lesson-jumper" class="lesson-select" aria-label="Cambiar de clase">
            ${lessons
              .map((x, i) => {
                const done = progress().find(p => p.lesson === i && p.passed);
                return `<option value="${i}" ${i === selected ? 'selected' : ''} ${unlocked(i) ? '' : 'disabled'}>${done ? '✓ ' : unlocked(i) ? '' : '🔒 '}Clase ${i + 1}: ${esc(x.title)}</option>`;
              })
              .join('')}
          </select>
          <button type="button" class="layout-pill" data-view="keyboard">▦ ${esc(layout().name)} (${geometry().toUpperCase()})</button>
          <button type="button" class="text-button" data-action="toggle-hands" aria-pressed="${prefs.showHands}">${prefs.showHands ? '✋ Manos: Sí' : '✋ Manos: No'}</button>
          <button type="button" class="text-button" data-action="sound">${soundButtonLabel()}</button>
          <button type="button" class="text-button" data-action="restart">↻ Reiniciar (Tab)</button>
        </div>
      </div>
      <p class="instruction">${esc(l.instruction)}</p>
      <div class="metrics">
        <div><strong id="wpm">0</strong><span>palabras / min</span></div>
        <div><strong id="accuracy">100<span>%</span></strong><span>precisión</span></div>
        <div><strong>${l.target}<span>%</span></strong><span>meta</span></div>
        <div><strong id="learn-streak">0</strong><span>racha</span></div>
        <div class="finger-badge"><span class="eyebrow">DEDO RECOMENDADO</span><strong id="finger-hint">Índices en F y J</strong></div>
        <span id="practice-status" class="status">Escribe directo · sin usar el mouse</span>
      </div>
      <div class="typing-zone" id="typing-zone">
        <p class="target" id="target" aria-label="Texto de la lección: ${esc(l.text)}"></p>
        <label class="sr-only" for="typing-input">Escribe el texto de la lección</label>
        <textarea id="typing-input" class="hidden-live-input" rows="1" autocomplete="off" autocapitalize="off" spellcheck="false"></textarea>
      </div>
      <progress id="lesson-progress" value="0" max="${l.text.length}" aria-label="Avance de la lección"></progress>
      <div id="result" class="result" aria-live="polite" hidden></div>
      ${keyboard('base', prefs.showHands)}
    </section>
  </div>`;
}

function formatDate(ts) {
  try {
    return new Date(ts).toLocaleDateString('es-CL', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
  } catch {
    return '—';
  }
}

function progressPage() {
  const p = progress();
  const bestCourse = Math.max(0, ...p.map(x => x.wpm || 0));
  const fs = prefs.freeStats || { bestWpm: 0, testsCompleted: 0, history: [] };
  const corpusLabels = { es: 'Español', accent: 'Tildes y signos', code: 'Código' };

  return `<div class="learn-container">
    <div class="page-heading compact-heading">
      <div>
        <p class="eyebrow">ESTADÍSTICAS Y CUENTA</p>
        <h1>Tu progreso<span class="dot">.</span></h1>
      </div>
      <div class="heading-actions">
        <button type="button" class="button" data-view="speed">⚡ Ir al Test de Velocidad</button>
        <button type="button" class="button dark" data-action="enter-typing">Seguir Mecanografía ↗</button>
      </div>
    </div>
    <div class="stat-grid stat-grid-4">
      <div class="card"><span>Clases superadas</span><strong>${completed()}<small> / ${lessons.length}</small></strong></div>
      <div class="card"><span>Mejor ritmo (curso)</span><strong>${bestCourse}<small> ppm</small></strong></div>
      <div class="card"><span>Récord modo libre</span><strong>${fs.bestWpm || 0}<small> ppm</small></strong></div>
      <div class="card"><span>Tests completados</span><strong>${fs.testsCompleted || 0}</strong></div>
    </div>
    <section class="card progress-list">
      <div class="section-top">
        <h2>Historial del curso</h2>
        <span class="tag">${p.reduce((a, x) => a + (x.attempts || 1), 0)} INTENTOS</span>
      </div>
      ${
        p.length
          ? `<div class="table-scroll"><table><thead><tr><th>Clase</th><th>Mejor precisión</th><th>Mejor velocidad</th><th>Estado</th></tr></thead><tbody>${p
              .map(
                x =>
                  `<tr><td>${esc(lessons[x.lesson]?.title || 'Clase ' + (x.lesson + 1))}</td><td>${x.accuracy}%</td><td>${x.wpm} ppm</td><td>${x.passed ? '<span class="pill-ok">✓ Completada</span>' : '<span class="pill-pending">En práctica</span>'}</td></tr>`
              )
              .join('')}</tbody></table></div>`
          : `<div class="empty"><span>⌨</span><h3>Aún no has completado tu primera clase.</h3><p>El curso arranca con la fila base (ASDF · JKLÑ) y se adapta a tu teclado real.</p><button type="button" class="button dark" data-action="enter-typing">Empezar primera clase ↗</button></div>`
      }
    </section>
    <section class="card progress-list">
      <div class="section-top">
        <h2>Últimos tests de velocidad</h2>
        <button type="button" class="text-button" data-view="speed">Hacer nuevo test ↗</button>
      </div>
      ${
        fs.history && fs.history.length
          ? `<div class="table-scroll"><table><thead><tr><th>Modo</th><th>Texto</th><th>Velocidad</th><th>Precisión</th><th>Fecha</th></tr></thead><tbody>${fs.history
              .map(
                h =>
                  `<tr><td><b>${esc(h.mode)}</b></td><td>${esc(corpusLabels[h.corpus] || h.corpus)}</td><td>${h.wpm} ppm</td><td>${h.accuracy}%</td><td>${esc(formatDate(h.at))}</td></tr>`
              )
              .join('')}</tbody></table></div>`
          : `<div class="empty"><span>⚡</span><h3>Todavía no tienes marcas en modo libre.</h3><p>Prueba un test rápido de 15 o 30 segundos para registrar tu primer récord.</p><button type="button" class="button dark" data-view="speed">Abrir test de velocidad ↗</button></div>`
      }
    </section>
    ${
      session.user
        ? `<section class="card progress-list">
            <div class="section-top">
              <h2>Tu cuenta</h2>
              <span class="tag">${esc(session.user.username)}</span>
            </div>
            <p class="microcopy">Tu avance del curso, teclado calibrado y récords de velocidad se sincronizan automáticamente en la nube.</p>
            <div class="calibration-actions">
              <button type="button" class="button" data-action="export-account">Exportar mis datos (JSON)</button>
              <button type="button" class="button button-danger" data-action="open-delete-dialog">Eliminar mi cuenta</button>
            </div>
          </section>
          <dialog id="delete-dialog" class="modal-dialog" aria-labelledby="delete-title">
            <button type="button" class="dialog-close" data-action="close-delete-dialog" aria-label="Cerrar">×</button>
            <h2 id="delete-title">Eliminar cuenta</h2>
            <p>Esta acción borra permanentemente tu usuario <b>${esc(session.user.username)}</b>, tus intentos y tus preferencias. No se puede deshacer.</p>
            <form id="delete-form">
              <label for="delete-confirm">Escribe tu nombre de usuario para confirmar</label>
              <input id="delete-confirm" name="confirm" autocomplete="off" placeholder="${esc(session.user.username)}" required>
              <p id="delete-error" class="form-error" role="alert"></p>
              <div class="modal-actions">
                <button type="button" class="button" data-action="close-delete-dialog">Cancelar</button>
                <button type="submit" class="button button-danger-solid">Eliminar definitivamente</button>
              </div>
            </form>
          </dialog>`
        : `<section class="card progress-list">
            <div class="section-top">
              <h2>Modo invitado</h2>
              <span class="tag">GUARDADO LOCAL</span>
            </div>
            <p class="microcopy">Si creas una cuenta ahora, migraremos automáticamente tus clases completadas y récords a la nube para usarlos desde cualquier equipo y competir en duelos 1v1.</p>
            <div class="calibration-actions">
              <button type="button" class="button dark" data-action="open-auth-register">Crear cuenta y sincronizar ↗</button>
              <button type="button" class="button" data-action="open-auth-login">Ya tengo cuenta</button>
              <button type="button" class="text-button" data-action="clear-guest">Reiniciar progreso local</button>
            </div>
          </section>`
    }
  </div>`;
}

async function migrateGuestProgressToAccount() {
  const localProg = loadGuestProgress()
    .filter(x => x.passed && Number.isInteger(x.lesson))
    .sort((a, b) => a.lesson - b.lesson);
  let migrated = 0;
  for (const item of localProg) {
    const l = lessons[item.lesson];
    if (!l) continue;
    try {
      await api('attempt', {
        lesson: item.lesson,
        total: l.text.length,
        errors: Number.isInteger(item.errors) ? item.errors : 0,
        duration: typeof item.duration === 'number' && item.duration >= 1 ? item.duration : 15
      });
      migrated++;
    } catch {
      break;
    }
  }
  try {
    await savePrefs();
  } catch {}
  localStorage.removeItem('teclea-guest-progress');
  return migrated;
}

function renderGate() {
  const register = authMode === 'register';
  const inviteCode = online.getJoinCode() || pendingInvite;
  const hasLocalWork = loadGuestProgress().length > 0 || (prefs.freeStats?.testsCompleted || 0) > 0;

  $('#app').innerHTML = `<div class="auth-shell">
    <section class="auth-story">
      <div class="auth-story-top">
        <a class="logo" href="#" aria-label="Teclea.io"><span>t<span class="logo-dot">.</span></span>teclea<span class="logo-suffix">.io</span></a>
        <button type="button" class="mini-link" data-action="toggle-theme" title="Cambiar tema">${prefs.theme === 'dark' ? '☀ Claro' : '☾ Oscuro'}</button>
      </div>
      <div class="auth-story-body">
        <p class="eyebrow">ESCUELA INTERACTIVA DE MECANOGRAFÍA</p>
        <h1>Encuentra<br>tu ritmo<span class="dot">.</span></h1>
        <p>Aprende de cero con manos vectoriales sobre tu teclado real, mide tu velocidad en modo libre o compite 1v1 en vivo.</p>
        <div class="auth-key-art" aria-hidden="true">
          <span>a</span><span>s</span><span>d</span><span>f</span><span>j</span><span>k</span><span>l</span><span>ñ</span>
        </div>
        <div class="auth-features">
          <span>✓ 18 clases con tildes y signos</span>
          <span>✓ Test libre + modo código</span>
          <span>✓ Duelos 1v1 sincronizados</span>
        </div>
      </div>
      <small>Directo con tu teclado. Sin anuncios, sin relleno.</small>
    </section>
    <section class="auth-panel">
      ${
        inviteCode.length === 6
          ? `<div class="invite-pill">Invitación activa a la sala <strong>${esc(inviteCode)}</strong> — entra para unirte automáticamente.</div>`
          : ''
      }
      <div class="auth-tabs" role="tablist">
        <button type="button" class="auth-tab ${register ? 'active' : ''}" data-auth="register">Crear cuenta</button>
        <button type="button" class="auth-tab ${!register ? 'active' : ''}" data-auth="login">Iniciar sesión</button>
      </div>
      <h2>${register ? 'Crea tu cuenta en segundos.' : 'Qué bueno verte de vuelta.'}</h2>
      <p>${
        register
          ? hasLocalWork
            ? 'Al registrarte guardaremos automáticamente tu progreso local en la nube.'
            : 'Elige un usuario y una contraseña simple para guardar tu avance y jugar 1v1.'
          : 'Ingresa tu usuario y contraseña para continuar.'
      }</p>
      <form id="gate-form">
        <label for="username">Nombre de usuario</label>
        <input id="username" name="username" autocomplete="username" pattern="[a-zA-Z0-9_]{3,24}" minlength="3" maxlength="24" required placeholder="ej: ana_teclas">
        <small>Entre 3 y 24 caracteres: letras sin tildes, números o guion bajo (_).</small>
        <label for="password">Contraseña</label>
        <div class="password-field">
          <input id="password" name="password" type="password" autocomplete="${register ? 'new-password' : 'current-password'}" minlength="8" maxlength="128" required placeholder="Mínimo 8 caracteres">
          <button type="button" class="password-toggle" id="toggle-pass" aria-label="Alternar visibilidad" title="Mostrar u ocultar">Ver</button>
        </div>
        <p id="auth-error" class="form-error" role="alert"></p>
        <button class="button dark btn-xl" type="submit">${register ? 'Crear cuenta y entrar' : 'Iniciar sesión'} ↗</button>
      </form>
      <div class="auth-divider"><span>o empieza sin registrarte</span></div>
      <button type="button" class="button btn-guest" data-action="enter-guest">Probar sin cuenta (modo invitado) →</button>
      <p class="microcopy auth-foot">En modo invitado puedes hacer el curso completo y tests de velocidad sin crear cuenta.</p>
    </section>
  </div>`;

  $('#username')?.focus();
  $('#toggle-pass')?.addEventListener('click', () => {
    const inp = $('#password');
    const btn = $('#toggle-pass');
    if (!inp || !btn) return;
    const showing = inp.type === 'text';
    inp.type = showing ? 'password' : 'text';
    btn.textContent = showing ? 'Ver' : 'Ocultar';
    inp.focus();
  });

  $('#gate-form')?.addEventListener('submit', async e => {
    e.preventDefault();
    const enteredName = $('#username').value.trim();
    const enteredPass = $('#password').value;
    $('#auth-error').textContent = '';
    if (!/^[a-zA-Z0-9_]{3,24}$/.test(enteredName)) {
      $('#auth-error').textContent = 'El usuario debe tener entre 3 y 24 letras, números o guion bajo (_).';
      return;
    }
    if (enteredPass.length < 8 || enteredPass.length > 128) {
      $('#auth-error').textContent = 'La contraseña debe tener entre 8 y 128 caracteres.';
      return;
    }
    const b = e.target.querySelector('[type=submit]');
    b.disabled = true;
    try {
      await api(register ? 'register' : 'login', { username: enteredName, password: enteredPass });
      await refresh();
      if (register) {
        const migrated = await migrateGuestProgressToAccount();
        await refresh();
        if (migrated > 0) notify(`¡Cuenta creada! Sincronizamos ${migrated} clase(s) de tu progreso local.`, 'ok');
        else notify(`¡Bienvenido, ${session.user.username}!`, 'ok');
      } else {
        notify(`Sesión iniciada como ${session.user.username}.`, 'ok');
      }
      selected = Math.min(completed(), Math.max(0, lessons.length - 1));
      const codeToJoin = online.getJoinCode() || pendingInvite;
      pendingInvite = '';
      if (codeToJoin.length === 6) {
        view = 'online';
        reset();
        render();
        await online.join(codeToJoin);
        return;
      }
      view = 'home';
      reset();
      render();
    } catch (err) {
      $('#auth-error').textContent = err.message;
      b.disabled = false;
    }
  });
}

function renderHeader() {
  const userControls = session.user
    ? `<span class="user-chip">${esc(session.user.username)}</span>
       <button type="button" class="mini-link" data-action="logout">Salir</button>`
    : `<span class="user-chip user-chip-guest">Invitado</span>
       <button type="button" class="mini-link mini-link-accent" data-action="open-auth-register">Crear cuenta</button>`;

  return `<header class="mini-header">
    <a class="logo logo-sm" href="#" aria-label="Teclea.io inicio"><span>t<span class="logo-dot">.</span></span>teclea<span class="logo-suffix">.io</span></a>
    <nav class="mini-nav" aria-label="Navegación principal">
      <button type="button" class="mini-link ${view === 'home' ? 'active' : ''}" data-view="home">Inicio</button>
      <button type="button" class="mini-link ${view === 'learn' ? 'active' : ''}" data-action="enter-typing">Mecanografía</button>
      <button type="button" class="mini-link ${view === 'speed' ? 'active' : ''}" data-view="speed">Velocidad</button>
      <button type="button" class="mini-link ${view === 'online' ? 'active' : ''}" data-view="online">Duelo 1v1</button>
      <button type="button" class="mini-link ${view === 'keyboard' ? 'active' : ''}" data-view="keyboard">Teclado</button>
      <button type="button" class="mini-link ${view === 'progress' ? 'active' : ''}" data-view="progress">Progreso</button>
    </nav>
    <div class="mini-user">
      <button type="button" class="mini-link theme-btn" data-action="toggle-theme" title="Cambiar entre tema claro y oscuro">${prefs.theme === 'dark' ? '☀' : '☾'}</button>
      ${userControls}
    </div>
  </header>`;
}

function render() {
  online.stop();
  speed.stop();
  stopLearnTimer();

  if (!session.user && !guestMode) {
    lastRenderedView = 'gate';
    renderGate();
    window.scrollTo({ top: 0, behavior: 'instant' });
    return;
  }

  const viewChanged = view !== lastRenderedView;
  lastRenderedView = view;

  let bodyHtml = '';
  if (view === 'home') bodyHtml = homePage();
  else if (view === 'learn') bodyHtml = learn();
  else if (view === 'speed') bodyHtml = speed.render();
  else if (view === 'online') bodyHtml = online.render();
  else if (view === 'keyboard') bodyHtml = keyboardPage();
  else bodyHtml = progressPage();

  $('#app').innerHTML = `<div class="minimal-shell">
    ${renderHeader()}
    <main class="full-main"><div class="page">${bodyHtml}</div></main>
  </div>`;

  if (viewChanged) window.scrollTo({ top: 0, behavior: 'instant' });

  if (view === 'learn') {
    drawTarget();
    bindPractice();
  }
  if (view === 'speed') speed.mount();
  if (view === 'online') online.mount();

  $('#lesson-jumper')?.addEventListener('change', e => {
    selected = Number(e.target.value);
    reset();
    render();
  });
  $('#brand')?.addEventListener('change', e => {
    brand = e.target.value;
    $('#model-hint').innerHTML = modelHint();
  });
  $('#geometry')?.addEventListener('change', async e => {
    prefs.geometry = e.target.value;
    try {
      await savePrefs();
      render();
      notify('Forma física actualizada.', 'ok');
    } catch (err) {
      notify(err.message, 'error');
    }
  });
  $('#layout-search')?.addEventListener('input', e => {
    const q = e.target.value.toLowerCase();
    $('#all-layouts').innerHTML = layouts
      .filter(l => (l.name + ' ' + l.tag).toLowerCase().includes(q))
      .map(layoutCard)
      .join('');
  });
  $('#delete-form')?.addEventListener('submit', async e => {
    e.preventDefault();
    const errEl = $('#delete-error');
    const val = ($('#delete-confirm')?.value || '').trim().toLowerCase();
    if (errEl) errEl.textContent = '';
    try {
      if (online.hasRoom()) await online.action('leave');
      await api('account/delete', { confirm: val });
      session = { user: null };
      guestMode = false;
      sessionStorage.removeItem('teclea-guest');
      view = 'home';
      selected = 0;
      reset();
      render();
      notify('Tu cuenta fue eliminada.', 'ok');
    } catch (err) {
      if (errEl) errEl.textContent = err.message;
    }
  });
}

function updateLiveMetrics() {
  const accuracy = position + errors ? Math.round((100 * position) / (position + errors)) : 100;
  const accEl = $('#accuracy');
  const wpmEl = $('#wpm');
  const streakEl = $('#learn-streak');
  if (accEl) accEl.innerHTML = `${accuracy}<span>%</span>`;
  if (wpmEl) {
    wpmEl.textContent = started ? String(Math.round(position / 5 / (Math.max(1, (performance.now() - started) / 1000) / 60))) : '0';
  }
  if (streakEl) streakEl.textContent = String(streak);
}

function drawTarget() {
  const l = lessons[selected];
  if (!l || !$('#target')) return;
  const text = l.text;
  $('#target').innerHTML = formatTypingHtml(text, position, typedChars);

  $('#lesson-progress').value = position;
  updateLiveMetrics();

  const hintEl = $('#finger-hint');
  if (!finished && position < text.length) {
    const nextChar = text[position];
    const stroke = syncKeyboardVisuals(nextChar, composingDead, prefs.showHands);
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
    syncKeyboardVisuals(null, false, prefs.showHands);
    if (hintEl) hintEl.textContent = 'Corrige en rojo con ⌫ o pulsa Enter ↵';
  } else {
    syncKeyboardVisuals(null, false, prefs.showHands);
    if (hintEl) hintEl.textContent = '¡Clase terminada! Pulsa Enter ↵';
  }
}

function stepBack() {
  composingDead = false;
  if (typedChars.length > 0) {
    typedChars.pop();
    position = typedChars.length;
    const text = lessons[selected].text;
    const wrongCount = typedChars.reduce((acc, ch, idx) => acc + (ch !== text[idx] ? 1 : 0), 0);
    $('#typing-zone')?.classList.toggle('mistake', wrongCount > 0);
    $('#practice-status').textContent =
      wrongCount > 0 ? `${wrongCount} en rojo · corrige con ⌫ o ←` : 'En marcha · mira la pantalla';
    drawTarget();
  }
}

function bindPractice() {
  const input = $('#typing-input');
  if (!input) return;
  input.focus({ preventScroll: true });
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
      render();
      return;
    }
    if (finished) {
      if (e.key === 'Enter') {
        e.preventDefault();
        if (result?.passed && selected < lessons.length - 1) selected++;
        reset();
        render();
      }
      return;
    }
    if (!finished && position === lessons[selected].text.length && e.key === 'Enter') {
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

function consume(value) {
  if (finished || !value) return;
  if (!started) {
    started = performance.now();
    stopLearnTimer();
    learnTickTimer = setInterval(() => {
      if (!finished && view === 'learn') updateLiveMetrics();
    }, 400);
  }
  const text = lessons[selected].text;
  for (const c of value.normalize('NFC')) {
    if (position >= text.length) break;
    const correct = c === text[position];
    typedChars[position] = c;
    position = typedChars.length;
    if (correct) {
      streak++;
    } else {
      errors++;
      streak = 0;
    }
    tone(!correct);
    $('#typing-zone')?.classList.toggle('mistake', !correct);
  }
  const wrongCount = typedChars.reduce((acc, ch, idx) => acc + (ch !== text[idx] ? 1 : 0), 0);
  if (position === text.length && wrongCount > 0) {
    $('#practice-status').textContent = `${wrongCount} en rojo · corrige con ⌫ o pulsa Enter ↵`;
  } else {
    $('#practice-status').textContent =
      wrongCount > 0 ? `${wrongCount} en rojo · corrige con ⌫ o ←` : 'En marcha · mira la pantalla';
  }
  drawTarget();
  if (position === text.length && wrongCount === 0) finish();
}

async function finish() {
  finished = true;
  stopLearnTimer();
  $('#practice-status').textContent = 'Completada · Pulsa Enter ↵';
  const duration = Math.max(1, (performance.now() - started) / 1000);
  const accuracy = Math.round((1000 * position) / (position + errors)) / 10;
  const wpm = Math.round((position / 5 / (duration / 60)) * 10) / 10;
  result = {
    accuracy,
    wpm,
    passed: accuracy >= lessons[selected].target,
    duration
  };

  if (session.user) {
    saving = true;
    showResult();
    await saveAttempt(duration);
  } else {
    saveGuestAttempt(duration);
    showResult();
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
  // Refresh level graph immediately to reflect newly unlocked class
  const graph = document.querySelector('.level-graph');
  if (graph) graph.outerHTML = levelGraphHtml();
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
    const graph = document.querySelector('.level-graph');
    if (graph) graph.outerHTML = levelGraphHtml();
    showResult();
  } catch (e) {
    if (ticket !== generation) return;
    saving = false;
    result.saveError = e.message;
    result.duration = duration;
    showResult();
  }
}

function showResult() {
  const box = $('#result');
  if (!box) return;
  box.hidden = false;
  const hasNext = result.passed && selected < lessons.length - 1;
  const nextActionText = hasNext
    ? 'Pulsa <b>Enter ↵</b> para pasar a la siguiente clase'
    : 'Pulsa <b>Enter ↵</b> para repetir y superar el ' + lessons[selected].target + '%';
  const headline = saving
    ? 'Guardando tu avance…'
    : result.saveError
      ? 'No se pudo guardar en la nube.'
      : result.passed
        ? '¡Clase aprobada! Excelente ritmo.'
        : 'Casi lo logras. Necesitas ' + lessons[selected].target + '% de precisión.';

  box.innerHTML = `<div class="result-banner">
    <div>
      <b>${headline}</b>
      <p>${result.accuracy}% precisión · ${result.wpm} ppm · ${result.saveError ? esc(result.saveError) : nextActionText}.${
        !session.user && result.passed
          ? ' <button type="button" class="inline-link" data-action="open-auth-register">Guardar en la nube ↗</button>'
          : ''
      }</p>
    </div>
    <div class="result-actions">
      ${result.saveError ? '<button type="button" class="button" data-action="retry-save">Reintentar guardado</button>' : ''}
      <button type="button" class="button dark" data-action="${hasNext ? 'next' : 'restart'}">${hasNext ? 'Siguiente clase (Enter ↵) ↗' : 'Repetir clase (Enter ↵) ↻'}</button>
    </div>
  </div>`;
}

async function confirmKeyboardSelection() {
  prefs.tutorialDone = true;
  prefs.keyboardChosen = true;
  calibrating = false;
  await savePrefs();
  view = 'learn';
  reset();
  render();
}

async function act(e) {
  const b = e.target.closest('button, a.logo');
  if (!b) return;
  if (b.dataset.online) {
    await online.action(b.dataset.online);
    return;
  }
  if (b.dataset.speedMode) {
    speed.action('mode', b.dataset.speedMode);
    return;
  }
  if (b.dataset.speedCorpus) {
    speed.action('corpus', b.dataset.speedCorpus);
    return;
  }
  if (b.dataset.speedAction) {
    speed.action(b.dataset.speedAction);
    return;
  }
  if (b.dataset.auth && !session.user) {
    authMode = b.dataset.auth;
    renderGate();
    return;
  }

  try {
    if (b.matches('a.logo')) {
      e.preventDefault();
      if (!session.user && !guestMode) return;
      view = 'home';
      calibrating = false;
      reset();
      render();
      return;
    }
    if (b.dataset.jumpLesson !== undefined) {
      const idx = Number(b.dataset.jumpLesson);
      if (unlocked(idx)) {
        selected = idx;
        reset();
        render();
      }
      return;
    }
    if (b.dataset.view) {
      if (calibrating) await savePrefs();
      view = b.dataset.view;
      calibrating = false;
      reset();
      render();
      return;
    }
    if (b.dataset.presetLayout) {
      prefs.layout = b.dataset.presetLayout;
      prefs.geometry = b.dataset.presetGeo;
      calibrating = false;
      await savePrefs();
      render();
      notify('Teclado seleccionado. Presiona Enter ↵ para practicar.', 'ok');
      return;
    }
    if (b.dataset.layout) {
      prefs.layout = b.dataset.layout;
      prefs.geometry = layout().shape;
      calibrating = false;
      await savePrefs();
      render();
      notify('Distribución cambiada. Prueba las teclas abajo.', 'ok');
      return;
    }
    if (b.dataset.layer) {
      activeLayer = b.dataset.layer;
      render();
      return;
    }

    switch (b.dataset.action) {
      case 'enter-guest':
        guestMode = true;
        sessionStorage.setItem('teclea-guest', '1');
        selected = Math.min(completed(), Math.max(0, lessons.length - 1));
        view = 'home';
        reset();
        render();
        notify('Modo invitado activado. Tu avance se guarda en este navegador.');
        break;
      case 'open-auth-register':
        authMode = 'register';
        guestMode = false;
        sessionStorage.removeItem('teclea-guest');
        render();
        break;
      case 'open-auth-login':
        authMode = 'login';
        guestMode = false;
        sessionStorage.removeItem('teclea-guest');
        render();
        break;
      case 'clear-guest':
        localStorage.removeItem('teclea-guest-progress');
        prefs.freeStats = { bestWpm: 0, testsCompleted: 0, history: [] };
        await savePrefs();
        selected = 0;
        render();
        notify('Progreso local reiniciado.', 'ok');
        break;
      case 'toggle-theme':
        prefs.theme = prefs.theme === 'dark' ? 'light' : 'dark';
        await savePrefs();
        render();
        break;
      case 'toggle-hands':
        prefs.showHands = !prefs.showHands;
        await savePrefs();
        render();
        break;
      case 'enter-typing':
        view = keyboardChosen() ? 'learn' : 'keyboard';
        calibrating = false;
        reset();
        render();
        break;
      case 'confirm-keyboard':
        await confirmKeyboardSelection();
        break;
      case 'restart':
        reset();
        render();
        break;
      case 'next':
        if (selected < lessons.length - 1) selected++;
        reset();
        render();
        break;
      case 'sound': {
        const order = ['soft', 'mech', 'off'];
        const nextIdx = (order.indexOf(prefs.soundStyle) + 1) % order.length;
        prefs.soundStyle = order[nextIdx];
        prefs.sound = prefs.soundStyle !== 'off';
        await savePrefs();
        b.textContent = soundButtonLabel();
        if (prefs.sound) tone(false);
        break;
      }
      case 'logout':
        if (online.hasRoom()) await online.action('leave');
        await api('logout', {});
        session = { user: null };
        guestMode = false;
        sessionStorage.removeItem('teclea-guest');
        view = 'home';
        selected = 0;
        reset();
        render();
        notify('Sesión cerrada.');
        break;
      case 'calibrate':
        if (calibrating) await savePrefs();
        calibrating = !calibrating;
        render();
        break;
      case 'clear-custom':
        prefs.custom = {};
        await savePrefs();
        render();
        notify('Símbolos personalizados restablecidos.', 'ok');
        break;
      case 'detect':
        if (!navigator.keyboard?.getLayoutMap) {
          notify('Tu navegador no expone el mapa automático. Usa «Corregir una tecla».', 'warn');
          break;
        }
        try {
          const map = await navigator.keyboard.getLayoutMap();
          prefs.custom = {
            ...cleanCustomMap(prefs.custom),
            ...Object.fromEntries([...map].filter(([c, v]) => codes.flat().includes(c) && v.length <= 8))
          };
          await savePrefs();
          render();
          notify('Mapa leído desde el navegador.', 'ok');
        } catch {
          notify('No se pudo leer el mapa automático. Usa «Corregir una tecla».', 'warn');
        }
        break;
      case 'retry-save':
        saving = true;
        showResult();
        await saveAttempt(result.duration);
        break;
      case 'export-account': {
        const data = await api('account/export', {});
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `teclea-${session.user.username}.json`;
        a.click();
        URL.revokeObjectURL(url);
        notify('Datos exportados en formato JSON.', 'ok');
        break;
      }
      case 'open-delete-dialog':
        $('#delete-dialog')?.showModal();
        $('#delete-confirm')?.focus();
        break;
      case 'close-delete-dialog':
        $('#delete-dialog')?.close();
        break;
    }
  } catch (err) {
    notify(err.message, 'error');
  }
}

document.addEventListener('click', act);

document.addEventListener('keydown', async e => {
  if (!session.user && !guestMode) return;
  if ($('#delete-dialog')?.open) return;

  document.querySelectorAll(`[data-code="${e.code}"]`).forEach(x => x.classList.add('pressed'));

  if (view === 'keyboard') {
    const tester = $('#key-tester-badge');
    if (tester && e.code) {
      const fIdx = finger(e.code);
      const disp = e.key === ' ' ? 'Espacio' : e.key;
      tester.textContent = `Tecla: ${e.code} → "${disp}" (${fingerNames[fIdx] || 'Tecla auxiliar'})`;
    }
    if (
      !calibrating &&
      e.key === 'Enter' &&
      document.activeElement?.tagName !== 'INPUT' &&
      document.activeElement?.tagName !== 'SELECT'
    ) {
      e.preventDefault();
      await confirmKeyboardSelection();
      return;
    }
    if (!calibrating) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      calibrating = false;
      try {
        await savePrefs();
        render();
        notify('Calibración guardada.', 'ok');
      } catch (err) {
        notify(err.message, 'error');
      }
      return;
    }
    if (e.ctrlKey || e.metaKey || ['Shift', 'Alt', 'AltGraph', 'Control', 'Meta'].includes(e.key)) return;
    if (codes.flat().includes(e.code) && [...e.key].length === 1) {
      const k = activeLayer === 'base' ? e.code : activeLayer + ':' + e.code;
      e.preventDefault();
      prefs.custom = { ...cleanCustomMap(prefs.custom), [k]: e.key };
      document.querySelectorAll(`[data-code="${e.code}"]`).forEach(x => {
        x.textContent = e.key;
      });
      const st = $('#calibration-status');
      if (st) st.textContent = `Registrada (${activeLayer}): ${e.code} → ${e.key === ' ' ? 'espacio' : e.key}. Pulsa Escape para guardar.`;
    }
    return;
  }

  if (view === 'home' && e.key === 'Enter' && document.activeElement?.tagName !== 'BUTTON') {
    e.preventDefault();
    view = keyboardChosen() ? 'learn' : 'keyboard';
    reset();
    render();
    return;
  }

  if (view === 'speed') {
    speed.handleGlobalKey(e);
    return;
  }

  if (view === 'online') {
    online.handleGlobalKey(e);
    return;
  }

  if (view === 'learn') {
    const input = $('#typing-input');
    if (!input) return;
    if (e.key === 'Tab') {
      e.preventDefault();
      reset();
      render();
      return;
    }
    if (finished && e.key === 'Enter') {
      e.preventDefault();
      if (result?.passed && selected < lessons.length - 1) selected++;
      reset();
      render();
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
});

document.addEventListener('keyup', e =>
  document.querySelectorAll(`[data-code="${e.code}"]`).forEach(x => x.classList.remove('pressed'))
);
window.addEventListener('blur', () => document.querySelectorAll('.pressed').forEach(x => x.classList.remove('pressed')));
window.addEventListener('resize', () => {
  if (view === 'learn' && !finished && prefs.showHands) {
    const nextChar = lessons[selected]?.text[position];
    updateHandsOverlay(resolveExpectedStroke(nextChar, layout(), prefs.custom, composingDead));
  }
});

async function boot() {
  fetchHandsSvg();
  try {
    const data = await api('lessons');
    lessons = data.lessons || [];
    await refresh();
    selected = Math.min(completed(), Math.max(0, lessons.length - 1));
    if (pendingInvite.length === 6) {
      online.setJoinCode(pendingInvite);
      if (session.user) {
        view = 'online';
        render();
        const code = pendingInvite;
        pendingInvite = '';
        await online.join(code);
        return;
      }
    }
    view = 'home';
    render();
  } catch (err) {
    $('#app').innerHTML = `<div class="boot-error"><h1>No pudimos abrir Teclea.io.</h1><p>${esc(err.message)}</p><p>Comprueba tu conexión y recarga la página.</p></div>`;
  }
}

boot();
