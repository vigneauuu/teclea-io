import { resolveExpectedStroke } from './keyboards.js';
import {
  computeAccuracy,
  computeWpm,
  countCompletedLessons,
  nextLessonIndex,
  formatTypingHtml,
  buildWpmChartSvg
} from './metrics.js';
import {
  $,
  esc,
  html,
  raw,
  renderHtml,
  createNotifier,
  applyThemeAndMotion,
  detectDefaultKeyboard,
  createAudioEngine
} from './dom.js';
import { createKeyboardUI } from './keyboard-ui.js';
import { createAuth } from './auth.js';
import { createLessons } from './lessons.js';
import { createProgressAndSettings } from './progress.js';
import { createOnline } from './online.js';
import { createSpeed } from './speed.js';
import { createMobileNotice, isTouchDeviceWithoutDesktop } from './mobile-notice.js';

const detectedKb = detectDefaultKeyboard();
const DEFAULT_PREFS = {
  layout: detectedKb.layout,
  geometry: detectedKb.geometry,
  custom: {},
  sound: true,
  soundStyle: 'soft',
  showHands: true,
  theme: matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light',
  reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
  tutorialDone: true,
  keyboardChosen: false,
  freeStats: { bestWpm: 0, testsCompleted: 0, history: [] }
};

let lessons = [];
let session = { user: null };
let guestMode = sessionStorage.getItem('teclea-guest') === '1';
let view = 'home'; // 'home' | 'learn' | 'speed' | 'online' | 'progress' | 'settings'
let lastRenderedView = '';
let pendingInvite = (new URL(location.href).searchParams.get('sala') || '')
  .trim()
  .toUpperCase()
  .replace(/[^A-Z2-9]/g, '')
  .slice(0, 6);

const notify = createNotifier();

function cleanCustomMap(rawMap) {
  if (!rawMap || typeof rawMap !== 'object' || Array.isArray(rawMap)) return {};
  return Object.fromEntries(
    Object.entries(rawMap).filter(([k, v]) => !k.startsWith('p_') && typeof v === 'string' && v.length <= 8)
  );
}

function normalizePrefs(input) {
  const merged = { ...DEFAULT_PREFS, ...(input || {}) };
  merged.custom = cleanCustomMap(merged.custom);
  if (!['soft', 'mech', 'off'].includes(merged.soundStyle)) {
    merged.soundStyle = merged.sound === false ? 'off' : 'soft';
  }
  merged.sound = merged.soundStyle !== 'off';
  merged.showHands = merged.showHands !== false;
  merged.theme = merged.theme === 'dark' ? 'dark' : 'light';
  merged.reducedMotion = !!merged.reducedMotion;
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
applyThemeAndMotion(prefs);

const tone = createAudioEngine(() => prefs);
const isLoggedIn = () => !!session.user;

function loadGuestProgress() {
  try {
    const data = JSON.parse(localStorage.getItem('teclea-guest-progress') || '[]');
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function saveGuestProgressList(list) {
  localStorage.setItem('teclea-guest-progress', JSON.stringify(list));
}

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
    applyThemeAndMotion(prefs);
  }
}

async function savePrefs() {
  prefs = normalizePrefs(prefs);
  applyThemeAndMotion(prefs);
  localStorage.setItem('teclea-preferences', JSON.stringify(prefs));
  if (session.user) {
    await api('preferences', {
      layout: prefs.layout,
      geometry: kb.geometry(),
      sound: prefs.soundStyle !== 'off',
      soundStyle: prefs.soundStyle,
      showHands: prefs.showHands,
      theme: prefs.theme,
      reducedMotion: prefs.reducedMotion,
      tutorialDone: true,
      keyboardChosen: !!prefs.keyboardChosen,
      custom: cleanCustomMap(prefs.custom),
      freeStats: prefs.freeStats
    });
  }
}

async function migrateGuestProgress() {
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

const kb = createKeyboardUI({
  getPrefs: () => prefs,
  setPrefs: patch => {
    prefs = normalizePrefs({ ...prefs, ...patch });
  },
  savePrefs,
  cleanCustomMap,
  notify,
  rerender: () => render(),
  onDone: () => {
    view = 'learn';
    lessonsCtrl.reset();
    render();
  }
});

const online = createOnline({
  api,
  esc,
  html,
  raw,
  renderHtml,
  formatTypingHtml,
  keyboard: kb.keyboard,
  syncKeyboardVisuals: kb.syncKeyboardVisuals,
  showHands: () => prefs.showHands,
  notify,
  tone,
  isLoggedIn,
  onRequireAuth: mode => {
    auth.setMode(mode || 'register');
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
  html,
  raw,
  renderHtml,
  computeAccuracy,
  computeWpm,
  buildWpmChartSvg,
  formatTypingHtml,
  keyboard: kb.keyboard,
  updateHandsOverlay: kb.updateHandsOverlay,
  resolveStroke: (ch, comp) => resolveExpectedStroke(ch, kb.layout(), prefs.custom, comp),
  syncKeyboardVisuals: kb.syncKeyboardVisuals,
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

const lessonsCtrl = createLessons({
  getLessons: () => lessons,
  getProgress: progress,
  getPrefs: () => prefs,
  isLoggedIn,
  api,
  refresh,
  loadGuestProgress,
  saveGuestProgressList,
  kb,
  tone,
  notify,
  rerender: () => render(),
  onOpenSettings: () => {
    view = 'settings';
    lessonsCtrl.reset();
    render();
  }
});

const progressCtrl = createProgressAndSettings({
  getSession: () => session,
  getLessons: () => lessons,
  getProgress: progress,
  getPrefs: () => prefs,
  setPrefs: patch => {
    prefs = normalizePrefs({ ...prefs, ...patch });
  },
  savePrefs,
  api,
  kb,
  notify,
  rerender: () => render(),
  onAccountDeleted: async () => {
    if (online.hasRoom()) await online.action('leave');
    session = { user: null };
    guestMode = false;
    sessionStorage.removeItem('teclea-guest');
    view = 'home';
    lessonsCtrl.setSelected(0);
    lessonsCtrl.reset();
    render();
    notify('Tu cuenta fue eliminada.', 'ok');
  },
  onClearGuest: async () => {
    localStorage.removeItem('teclea-guest-progress');
    prefs.freeStats = { bestWpm: 0, testsCompleted: 0, history: [] };
    await savePrefs();
    lessonsCtrl.setSelected(0);
    render();
    notify('Progreso local reiniciado.', 'ok');
  },
  onEnterTyping: () => {
    view = 'learn';
    lessonsCtrl.reset();
    render();
  }
});

const auth = createAuth({
  api,
  getPrefs: () => prefs,
  getInviteCode: () => online.getJoinCode() || pendingInvite,
  loadGuestProgress,
  migrateGuestProgress,
  notify,
  tone,
  onAuthenticated: async ({ registered, migrated, recoveryCode }) => {
    await refresh();
    if (registered && recoveryCode) {
      progressCtrl.setRecoveryCode(recoveryCode);
    }
    if (registered) {
      if (migrated > 0) notify(`¡Cuenta creada! Sincronizamos ${migrated} clase(s) de tu avance local.`, 'ok');
      else notify(`¡Bienvenido, ${session.user.username}! Guarda tu código de recuperación.`, 'ok');
    } else {
      notify(`Sesión iniciada como ${session.user.username}.`, 'ok');
    }
    lessonsCtrl.setSelected(nextLessonIndex(progress(), lessons.length));
    const codeToJoin = online.getJoinCode() || pendingInvite;
    pendingInvite = '';
    if (codeToJoin.length === 6) {
      view = 'online';
      lessonsCtrl.reset();
      render();
      await online.join(codeToJoin);
      return;
    }
    view = 'home';
    lessonsCtrl.reset();
    render();
  },
  onEnterGuest: () => {
    guestMode = true;
    sessionStorage.setItem('teclea-guest', '1');
    lessonsCtrl.setSelected(nextLessonIndex(progress(), lessons.length));
    view = 'home';
    lessonsCtrl.reset();
    render();
    notify('Modo invitado activado. Tu avance se guarda en este navegador.');
  },
  onToggleTheme: async () => {
    prefs.theme = prefs.theme === 'dark' ? 'light' : 'dark';
    await savePrefs();
  },
  onToggleMotion: async () => {
    prefs.reducedMotion = !prefs.reducedMotion;
    await savePrefs();
  }
});

const NAV_ICONS = {
  learn: raw('<svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="2"/><path d="M6 9h.01M10 9h.01M14 9h.01M18 9h.01M7 13h10"/></svg>'),
  speed: raw('<svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5"/><path d="M9 2h6"/></svg>'),
  online: raw('<svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>'),
  progress: raw('<svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3v18h18"/><path d="m7 14 4-4 4 3 5-6"/></svg>'),
  settings: raw('<svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"/></svg>')
};

const NAV_ITEMS = [
  { id: 'learn', label: 'Aprender', icon: NAV_ICONS.learn },
  { id: 'speed', label: 'Velocidad', icon: NAV_ICONS.speed },
  { id: 'online', label: 'Duelo', icon: NAV_ICONS.online },
  { id: 'progress', label: 'Progreso', icon: NAV_ICONS.progress }
];

function renderHeader() {
  const userControls = session.user
    ? html`<span class="user-chip">${session.user.username}</span>
        <button type="button" class="mini-link" data-action="logout">Salir</button>`
    : html`<span class="user-chip user-chip-guest">Invitado</span>
        <button type="button" class="mini-link mini-link-accent" data-action="open-auth-register">Crear cuenta</button>`;

  return html`<header class="mini-header">
    <a class="logo logo-sm" href="#" aria-label="Teclea.io inicio"><span aria-hidden="true">t<span class="logo-dot">.</span></span>teclea<span class="logo-suffix">.io</span></a>
    <nav class="mini-nav" aria-label="Navegación principal">
      ${NAV_ITEMS.map(
        item =>
          html`<button type="button" class="mini-link ${view === item.id ? 'active' : ''}" data-view="${item.id}" aria-current="${view === item.id ? 'page' : 'false'}">${item.icon}<span>${item.label}</span></button>`
      )}
    </nav>
    <div class="mini-user">
      <button type="button" class="mini-link icon-btn ${view === 'settings' ? 'active' : ''}" data-view="settings" title="Ajustes y Mi teclado" aria-label="Ajustes y Mi teclado">${NAV_ICONS.settings}<span class="hide-xs">Ajustes</span></button>
      <button type="button" class="mini-link theme-btn" data-action="toggle-theme" title="${prefs.theme === 'dark' ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'}" aria-label="${prefs.theme === 'dark' ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'}"><span aria-hidden="true">${prefs.theme === 'dark' ? '☀' : '☾'}</span><span class="hide-xs">${prefs.theme === 'dark' ? 'Claro' : 'Oscuro'}</span></button>
      ${userControls}
    </div>
  </header>`;
}

function renderBottomNav() {
  return html`<nav class="bottom-nav" aria-label="Navegación rápida móvil">
    ${NAV_ITEMS.map(
      item =>
        html`<button type="button" class="bottom-nav-item ${view === item.id ? 'active' : ''}" data-view="${item.id}" aria-current="${view === item.id ? 'page' : 'false'}">
          ${item.icon}
          <span>${item.label}</span>
        </button>`
    )}
  </nav>`;
}

function renderHomePage() {
  const prog = progress();
  const doneCount = countCompletedLessons(prog);
  const nextIdx = nextLessonIndex(prog, lessons.length);
  const nextLesson = lessons[nextIdx];
  const pct = lessons.length ? Math.round((100 * doneCount) / lessons.length) : 0;
  const bestCourse = Math.max(0, ...prog.map(x => x.wpm || 0));
  const bestFree = prefs.freeStats?.bestWpm || 0;
  const bestPersonal = Math.max(bestCourse, bestFree);
  const pendingRecovery = auth.getPendingRecoveryCode();
  const latestSpeed = prefs.freeStats?.history?.[0] || null;
  const completedLessons = prog.filter(x => x.passed);
  const latestCompleted = completedLessons.length
    ? completedLessons.reduce((a, b) => (Number(b.lesson) > Number(a.lesson) ? b : a))
    : null;
  const latestLessonIdx = latestCompleted ? Number(latestCompleted.lesson) : -1;
  const latestLessonMeta = latestLessonIdx >= 0 ? lessons[latestLessonIdx] : null;
  const speedTestsCount = prefs.freeStats?.testsCompleted || 0;

  let recentEyebrow = 'CALENTAMIENTO RÁPIDO';
  let recentBody = '¿Solo tienes un minuto? Mide tu ritmo base con un test de 15 segundos antes de entrar al curso.';
  if (latestSpeed) {
    recentEyebrow = 'TU ÚLTIMA SESIÓN · VELOCIDAD';
    recentBody = `Último test (${latestSpeed.mode || 'libre'}): ${Math.round(latestSpeed.wpm || 0)} ppm y ${Math.round(latestSpeed.accuracy || 0)}% de precisión.`;
  } else if (latestCompleted) {
    recentEyebrow = 'TU ÚLTIMA SESIÓN · CURSO';
    recentBody = `Clase ${latestLessonIdx + 1}${latestLessonMeta ? ` (${latestLessonMeta.title})` : ''}: ${Math.round(latestCompleted.wpm || 0)} ppm y ${Math.round(latestCompleted.accuracy || 0)}% de precisión.`;
  }

  return html`<div class="home-wrap">
    ${pendingRecovery
      ? html`<div class="recovery-banner home-recovery" role="alert">
          <div class="recovery-banner-head">
            <strong>Guarda tu código de recuperación de cuenta</strong>
            <span class="tag">SOLO SE MUESTRA UNA VEZ</span>
          </div>
          <p>Te servirá para restablecer tu contraseña si la olvidas. También puedes generar uno nuevo después en Ajustes.</p>
          <code class="recovery-code-box">${pendingRecovery}</code>
          <div class="recovery-banner-actions">
            <button type="button" class="button" data-home-recovery="copy">Copiar código</button>
            <button type="button" class="button dark" data-home-recovery="dismiss">Ya lo guardé ✓</button>
          </div>
        </div>`
      : ''}

    <section class="home-hero-card">
      <div class="home-hero-meta">
        <span class="eyebrow">${session.user ? `HOLA, ${session.user.username.toUpperCase()}` : 'MODO INVITADO · PROGRESO LOCAL'}</span>
        <button type="button" class="summary-pill summary-pill-btn" data-view="settings" title="Cambiar distribución o geometría en Ajustes">⚙ ${kb.layout().name} · ${kb.geometry().toUpperCase()}${!prefs.keyboardChosen ? ' · Auto' : ''}</button>
      </div>
      <h1>${doneCount === 0 ? 'Empieza la clase 1' : doneCount >= lessons.length ? 'Curso completado' : `Continuar clase ${nextIdx + 1}`}<span class="dot">.</span></h1>
      <p class="home-hero-sub">${
        nextLesson
          ? `${nextLesson.unit || 'Curso guiado'} — ${nextLesson.title}. Meta: ${nextLesson.target}% de precisión.`
          : '18 clases progresivas con guía visual de manos sobre tu teclado.'
      }</p>
      <div class="home-course-progress">
        <div class="home-course-progress-head">
          <span>Progreso del curso: <b>${doneCount} de ${lessons.length} clases</b></span>
          <span>${pct}%</span>
        </div>
        <progress value="${doneCount}" max="${Math.max(1, lessons.length)}" aria-label="Progreso total del curso"></progress>
      </div>
      <div class="home-hero-actions">
        <button type="button" class="button dark btn-xl" data-action="enter-typing">
          ${doneCount === 0 ? 'Empezar clase 1 (Enter ↵) ↗' : `Continuar clase ${nextIdx + 1} (Enter ↵) ↗`}
        </button>
        ${bestPersonal > 0 ? html`<span class="summary-pill">Tu mejor marca: <b>${bestPersonal} ppm</b></span>` : ''}
      </div>
    </section>

    <section class="home-secondary" aria-label="Otros modos de práctica">
      <button type="button" class="secondary-mode-card" data-view="speed">
        <div class="secondary-mode-icon">${NAV_ICONS.speed}</div>
        <div class="secondary-mode-body">
          <span class="hub-tag">MODO LIBRE · 15S / 30S / 60S / CÓDIGO</span>
          <h2>Test de Velocidad</h2>
          <p>Mide tu ritmo con español fluido, tildes o código y revisa tu gráfica de PPM.</p>
        </div>
        <span class="secondary-mode-cta">Abrir ↗</span>
      </button>

      <button type="button" class="secondary-mode-card" data-view="online">
        <div class="secondary-mode-icon">${NAV_ICONS.online}</div>
        <div class="secondary-mode-body">
          <span class="hub-tag">MULTIJUGADOR · 1V1 EN VIVO</span>
          <h2>Duelo 1v1</h2>
          <p>Crea una sala con código de 6 letras o comparte enlace para correr en tiempo real.</p>
        </div>
        <span class="secondary-mode-cta">Jugar ↗</span>
      </button>
    </section>

    <section class="card home-recent-strip" aria-label="Resumen reciente y test rápido">
      <div class="home-recent-info">
        <span class="eyebrow">${recentEyebrow}</span>
        <p>${recentBody}</p>
      </div>
      <div class="home-recent-stats">
        ${speedTestsCount > 0 ? html`<span class="summary-pill">Tests: <b>${speedTestsCount}</b></span>` : ''}
        <button type="button" class="button" data-action="quick-speed-15s">Test rápido 15 s ↗</button>
        <button type="button" class="button" data-view="progress">Ver progreso</button>
      </div>
    </section>

    ${!session.user
      ? html`<div class="guest-strip">
          <span>Estás practicando en <b>modo invitado</b>. Tu progreso se guarda en este navegador.</span>
          <button type="button" class="button dark" data-action="open-auth-register">Crear cuenta gratis ↗</button>
        </div>`
      : ''}
  </div>`;
}

const mobileNotice = createMobileNotice({
  getPrefs: () => prefs,
  getInviteCode: () => online.getJoinCode() || pendingInvite,
  notify,
  tone,
  onToggleTheme: async () => {
    prefs.theme = prefs.theme === 'dark' ? 'light' : 'dark';
    await savePrefs();
  },
  onContinueAnyway: openInitialView
});

function render() {
  online.stop();
  speed.stop();
  lessonsCtrl.stop();

  if (isTouchDeviceWithoutDesktop()) {
    lastRenderedView = 'mobile-notice';
    mobileNotice.render();
    window.scrollTo({ top: 0, behavior: 'instant' });
    return;
  }

  if (!session.user && !guestMode) {
    lastRenderedView = 'gate';
    auth.render();
    window.scrollTo({ top: 0, behavior: 'instant' });
    return;
  }

  const viewChanged = view !== lastRenderedView;
  lastRenderedView = view;

  let body;
  if (view === 'home') body = renderHomePage();
  else if (view === 'learn') body = lessonsCtrl.render();
  else if (view === 'speed') body = speed.render();
  else if (view === 'online') body = online.render();
  else if (view === 'settings') body = progressCtrl.renderSettingsPage();
  else body = progressCtrl.renderProgressPage();

  renderHtml(
    '#app',
    html`<div class="minimal-shell">
      ${renderHeader()}
      <main class="full-main"><div class="page">${body}</div></main>
      ${renderBottomNav()}
    </div>`
  );

  if (viewChanged) window.scrollTo({ top: 0, behavior: 'instant' });

  if (view === 'learn') lessonsCtrl.mount();
  if (view === 'speed') speed.mount();
  if (view === 'online') online.mount();
  if (view === 'settings') progressCtrl.mountSettings();
}

async function handleClick(e) {
  const b = e.target.closest('button, a.logo');
  if (!b) return;

  if (isTouchDeviceWithoutDesktop()) {
    await mobileNotice.handleAction(b);
    return;
  }

  if (!session.user && !guestMode) {
    if (await auth.handleAction(b)) return;
    return;
  }

  if (b.dataset.homeRecovery === 'copy') {
    const code = auth.getPendingRecoveryCode();
    if (code) {
      try {
        await navigator.clipboard.writeText(code);
        notify('Código de recuperación copiado.', 'ok');
      } catch {
        notify('Copia el código manualmente.', 'warn');
      }
    }
    return;
  }
  if (b.dataset.homeRecovery === 'dismiss') {
    auth.clearPendingRecoveryCode();
    render();
    return;
  }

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

  try {
    if (b.matches('a.logo')) {
      e.preventDefault();
      await kb.stopCalibrating();
      view = 'home';
      lessonsCtrl.reset();
      render();
      return;
    }

    if (b.dataset.view) {
      await kb.stopCalibrating();
      view = b.dataset.view;
      if (view === 'learn') lessonsCtrl.setSelected(nextLessonIndex(progress(), lessons.length));
      lessonsCtrl.reset();
      render();
      return;
    }

    if (await kb.handleAction(b)) return;
    if (await lessonsCtrl.handleAction(b)) return;
    if (await progressCtrl.handleAction(b)) return;

    switch (b.dataset.action) {
      case 'quick-speed-15s':
        await kb.stopCalibrating();
        lessonsCtrl.reset();
        speed.action('mode', '15s');
        break;
      case 'open-auth-register':
        auth.setMode('register');
        guestMode = false;
        sessionStorage.removeItem('teclea-guest');
        render();
        break;
      case 'open-auth-login':
        auth.setMode('login');
        guestMode = false;
        sessionStorage.removeItem('teclea-guest');
        render();
        break;
      case 'toggle-theme':
        prefs.theme = prefs.theme === 'dark' ? 'light' : 'dark';
        await savePrefs();
        render();
        break;
      case 'toggle-motion':
        prefs.reducedMotion = !prefs.reducedMotion;
        await savePrefs();
        render();
        notify(prefs.reducedMotion ? 'Menos movimiento activado.' : 'Animaciones activadas.', 'ok');
        break;
      case 'toggle-hands':
        prefs.showHands = !prefs.showHands;
        await savePrefs();
        render();
        break;
      case 'sound': {
        const order = ['soft', 'mech', 'off'];
        const nextIdx = (order.indexOf(prefs.soundStyle) + 1) % order.length;
        prefs.soundStyle = order[nextIdx];
        prefs.sound = prefs.soundStyle !== 'off';
        await savePrefs();
        b.textContent = prefs.soundStyle === 'mech' ? '♪ Mecánico' : prefs.soundStyle === 'soft' ? '♪ Suave' : '♪ Silencio';
        if (prefs.sound) tone(false);
        break;
      }
      case 'logout':
        if (online.hasRoom()) await online.action('leave');
        await api('logout', {});
        session = { user: null };
        guestMode = false;
        sessionStorage.removeItem('teclea-guest');
        auth.clearPendingRecoveryCode();
        view = 'home';
        lessonsCtrl.setSelected(0);
        lessonsCtrl.reset();
        render();
        notify('Sesión cerrada.');
        break;
    }
  } catch (err) {
    notify(err.message, 'error');
  }
}

document.addEventListener('click', handleClick);

document.addEventListener('keydown', async e => {
  if (!session.user && !guestMode) return;
  if ($('#delete-dialog')?.open) return;

  document.querySelectorAll(`[data-code="${e.code}"]`).forEach(x => x.classList.add('pressed'));

  if (view === 'settings') {
    await kb.handleKey(e);
    return;
  }

  if (view === 'home' && e.key === 'Enter' && document.activeElement?.tagName !== 'BUTTON') {
    e.preventDefault();
    lessonsCtrl.setSelected(nextLessonIndex(progress(), lessons.length));
    view = 'learn';
    lessonsCtrl.reset();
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
    lessonsCtrl.handleGlobalKey(e);
  }
});

document.addEventListener('keyup', e =>
  document.querySelectorAll(`[data-code="${e.code}"]`).forEach(x => x.classList.remove('pressed'))
);
window.addEventListener('blur', () => document.querySelectorAll('.pressed').forEach(x => x.classList.remove('pressed')));
window.addEventListener('resize', () => {
  if (view === 'learn') lessonsCtrl.onResize();
});

async function openInitialView() {
  if (!isTouchDeviceWithoutDesktop()) {
    kb.fetchHandsSvg();
    if (session.user && pendingInvite.length === 6) {
      const code = pendingInvite;
      pendingInvite = '';
      view = 'online';
      render();
      await online.join(code);
      return;
    }
  }
  view = 'home';
  render();
}

async function boot() {
  try {
    const data = await api('lessons');
    lessons = data.lessons || [];
    await refresh();
    lessonsCtrl.setSelected(nextLessonIndex(progress(), lessons.length));
    if (pendingInvite.length === 6) online.setJoinCode(pendingInvite);
    await openInitialView();
  } catch (err) {
    renderHtml(
      '#app',
      html`<div class="boot-error"><h1>No pudimos abrir Teclea.io.</h1><p>${err.message}</p><p>Comprueba tu conexión y recarga la página.</p></div>`
    );
  }
}

boot();
