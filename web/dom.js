import { esc } from './metrics.js';

export { esc };

const RAW_SYMBOL = Symbol('teclea.rawHtml');

export const $ = (selector, root = document) => root.querySelector(selector);

export function raw(markup) {
  return { [RAW_SYMBOL]: true, value: String(markup ?? '') };
}

function stringifyPart(part) {
  if (part === null || part === undefined || part === false) return '';
  if (Array.isArray(part)) return part.map(stringifyPart).join('');
  if (typeof part === 'object' && part[RAW_SYMBOL]) return part.value;
  return esc(part);
}

export function html(strings, ...values) {
  let out = '';
  for (let i = 0; i < strings.length; i++) {
    out += strings[i];
    if (i < values.length) out += stringifyPart(values[i]);
  }
  return raw(out);
}

/**
 * Single safe HTML rendering point for the entire frontend.
 * Accepts either a tagged `html\`...\`` / `raw(...)` fragment or plain text (escaped automatically).
 */
export function renderHtml(target, content) {
  const el = typeof target === 'string' ? $(target) : target;
  if (!el) return;
  if (content === null || content === undefined || content === '') {
    el.textContent = '';
    return;
  }
  if (typeof content === 'object' && content[RAW_SYMBOL]) {
    el.innerHTML = content.value;
    return;
  }
  el.textContent = String(content);
}

export function createNotifier() {
  let timer = null;
  return function notify(message, kind = 'info') {
    const root = $('#toast-root');
    if (!root || !message) return;
    clearTimeout(timer);
    renderHtml(root, html`<div class="toast toast-${kind}" role="status">${message}</div>`);
    timer = setTimeout(() => {
      const t = root.querySelector('.toast');
      if (t) t.classList.add('toast-out');
      setTimeout(() => {
        if (root.querySelector('.toast-out')) renderHtml(root, '');
      }, 240);
    }, 3400);
  };
}

export function applyThemeAndMotion(prefs) {
  const dark = prefs.theme === 'dark';
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.documentElement.dataset.motion = prefs.reducedMotion ? 'reduce' : 'normal';
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', dark ? '#0f1512' : '#f5f4ee');
}

export function detectDefaultKeyboard() {
  const lang = (navigator.language || 'es-CL').toLowerCase();
  if (lang === 'es-es') return { layout: 'es', geometry: 'iso' };
  if (lang.startsWith('es')) return { layout: 'latam', geometry: 'iso' };
  if (lang === 'en-gb') return { layout: 'uk', geometry: 'iso' };
  if (lang.startsWith('en')) return { layout: 'us', geometry: 'ansi' };
  if (lang.startsWith('de')) return { layout: 'de', geometry: 'iso' };
  if (lang.startsWith('fr')) return { layout: 'fr', geometry: 'iso' };
  if (lang.startsWith('pt')) return { layout: 'pt', geometry: 'iso' };
  return { layout: 'latam', geometry: 'iso' };
}

export function createAudioEngine(getPrefs) {
  let audio = null;
  let noiseBuffer = null;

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

  return function tone(wrong = false) {
    const prefs = getPrefs();
    if (prefs.soundStyle === 'off' || !prefs.sound) return;
    try {
      ensureAudio();
      const t = audio.currentTime;
      if (prefs.soundStyle === 'mech') {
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
  };
}
