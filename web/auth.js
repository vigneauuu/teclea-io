import {
  PASSWORD_MIN_LENGTH,
  PASSWORD_MAX_LENGTH,
  USERNAME_PATTERN,
  USERNAME_POLICY_ERROR,
  PASSWORD_POLICY_ERROR,
  computeAccuracy,
  computeWpm,
  formatTypingHtml
} from './metrics.js';
import { $, html, raw, renderHtml } from './dom.js';

const DEMO_PHRASES = [
  'Encuentra tu ritmo y deja que tus diez dedos recuerden cada tecla.',
  'La precisión primero, la velocidad llega sola cuando no miras abajo.',
  'Cinco minutos al día bastan para escribir rápido, cómodo y sin errores.'
];

export function createAuth({
  api,
  getPrefs,
  getInviteCode,
  loadGuestProgress,
  migrateGuestProgress,
  notify,
  tone,
  onAuthenticated,
  onEnterGuest,
  onToggleTheme,
  onToggleMotion
}) {
  let authMode = 'register'; // 'register' | 'login' | 'recover'
  let issuedRecoveryCode = null;
  let recoveryModalReason = '';

  // Live 10-second landing demo state
  let demoIdx = 0;
  let demoTyped = [];
  let demoErrors = 0;
  let demoStarted = 0;
  let demoDone = false;

  function resetDemo(nextPhrase = false) {
    if (nextPhrase) demoIdx = (demoIdx + 1) % DEMO_PHRASES.length;
    demoTyped = [];
    demoErrors = 0;
    demoStarted = 0;
    demoDone = false;
  }

  function updateDemoDom() {
    const phrase = DEMO_PHRASES[demoIdx];
    const targetEl = $('#demo-target');
    if (!targetEl) return;
    renderHtml(targetEl, raw(formatTypingHtml(phrase, demoTyped.length, demoTyped, Infinity, demoTyped.length - 1)));
    const correct = demoTyped.reduce((acc, ch, i) => acc + (ch === phrase[i] ? 1 : 0), 0);
    const elapsed = demoStarted ? Math.max(0.5, (performance.now() - demoStarted) / 1000) : 0;
    const wpmEl = $('#demo-wpm');
    const accEl = $('#demo-acc');
    const statusEl = $('#demo-status');
    if (wpmEl) wpmEl.textContent = String(Math.round(computeWpm(correct, elapsed)));
    if (accEl) accEl.textContent = `${Math.round(computeAccuracy(correct, demoErrors))}%`;
    if (statusEl) {
      statusEl.textContent = demoDone
        ? '¡Bien hecho! Crea tu cuenta o entra como invitado para las 18 clases.'
        : demoTyped.length === 0
          ? 'Haz clic aquí y escribe esta frase en 10 segundos'
          : 'Sigue escribiendo… (⌫ corrige)';
    }
  }

  function bindDemo() {
    const input = $('#demo-input');
    const zone = $('#demo-zone');
    if (!input || !zone) return;
    updateDemoDom();
    zone.addEventListener('click', () => input.focus({ preventScroll: true }));
    input.addEventListener('keydown', e => {
      if (e.key === 'Backspace' || e.key === 'ArrowLeft') {
        e.preventDefault();
        if (demoTyped.length > 0 && !demoDone) {
          demoTyped.pop();
          updateDemoDom();
        }
      }
    });
    input.addEventListener('input', e => {
      if (e.isComposing || demoDone) return;
      const val = input.value.normalize('NFC');
      input.value = '';
      if (!val) return;
      if (!demoStarted) demoStarted = performance.now();
      const phrase = DEMO_PHRASES[demoIdx];
      for (const ch of val) {
        if (demoTyped.length >= phrase.length) break;
        const ok = ch === phrase[demoTyped.length];
        demoTyped.push(ch);
        if (!ok) demoErrors++;
        tone(!ok);
        zone.classList.remove('flash-ok', 'flash-err');
        void zone.offsetWidth;
        zone.classList.add(ok ? 'flash-ok' : 'flash-err');
      }
      if (demoTyped.length === phrase.length && demoTyped.every((ch, i) => ch === phrase[i])) {
        demoDone = true;
      }
      updateDemoDom();
    });
  }

  function renderRecoveryBanner() {
    if (!issuedRecoveryCode) return '';
    return html`<div class="recovery-banner" role="alert">
      <div class="recovery-banner-head">
        <strong>Guarda tu código de recuperación</strong>
        <span class="tag">USO ÚNICO</span>
      </div>
      <p>${recoveryModalReason || 'Si olvidas tu contraseña, este código es la única forma de recuperar tu cuenta.'}</p>
      <code class="recovery-code-box" id="issued-recovery-code">${issuedRecoveryCode}</code>
      <div class="recovery-banner-actions">
        <button type="button" class="button" data-auth-action="copy-recovery">Copiar código</button>
        <button type="button" class="button dark" data-auth-action="ack-recovery">Ya lo guardé, continuar ↗</button>
      </div>
    </div>`;
  }

  function render() {
    const prefs = getPrefs();
    const inviteCode = getInviteCode();
    const hasLocalWork = loadGuestProgress().length > 0 || (prefs.freeStats?.testsCompleted || 0) > 0;
    const isReg = authMode === 'register';
    const isLogin = authMode === 'login';
    const isRecover = authMode === 'recover';

    renderHtml(
      '#app',
      html`<div class="auth-shell">
        <section class="auth-story">
          <div class="auth-story-top">
            <a class="logo" href="#" aria-label="Teclea.io"><span aria-hidden="true">t<span class="logo-dot">.</span></span>teclea<span class="logo-suffix">.io</span></a>
            <div class="auth-story-toggles">
              <button type="button" class="mini-link" data-auth-action="toggle-motion" title="Reducir animaciones">${prefs.reducedMotion ? '✦ Sin animación' : '✦ Animaciones'}</button>
              <button type="button" class="mini-link" data-auth-action="toggle-theme" title="Cambiar tema">${prefs.theme === 'dark' ? '☀ Claro' : '☾ Oscuro'}</button>
            </div>
          </div>
          <div class="auth-story-body">
            <p class="eyebrow">ESCUELA INTERACTIVA DE MECANOGRAFÍA EN ESPAÑOL</p>
            <h1>Encuentra<br>tu ritmo<span class="dot">.</span></h1>
            <p class="auth-lead">Aprende a escribir sin mirar el teclado con manos guía, mide tu velocidad real o compite 1v1 en vivo.</p>

            <div class="landing-demo-card">
              <div class="landing-demo-top">
                <span class="eyebrow">PRUEBA EN 10 SEGUNDOS</span>
                <div class="landing-demo-metrics">
                  <span><b id="demo-wpm">0</b> ppm</span>
                  <span><b id="demo-acc">100%</b> prec.</span>
                  <button type="button" class="text-button" data-auth-action="reset-demo">↻ Otra frase</button>
                </div>
              </div>
              <div class="typing-zone demo-typing-zone" id="demo-zone">
                <p class="target demo-target" id="demo-target" aria-label="Frase de prueba interactiva"></p>
                <label class="sr-only" for="demo-input">Escribe la frase de prueba</label>
                <textarea id="demo-input" class="hidden-live-input" rows="1" autocomplete="off" autocapitalize="off" spellcheck="false"></textarea>
              </div>
              <p class="microcopy" id="demo-status">Haz clic aquí y escribe esta frase en 10 segundos</p>
            </div>

            <div class="auth-features">
              <span>✓ 18 clases progresivas con tildes y signos</span>
              <span>✓ Test libre + modo código</span>
              <span>✓ Duelos 1v1 por código o enlace</span>
            </div>
          </div>
          <small>Directo con tu teclado. Sin anuncios ni trackers.</small>
        </section>

        <section class="auth-panel">
          ${inviteCode.length === 6
            ? html`<div class="invite-pill">Invitación activa a la sala <strong>${inviteCode}</strong> — entra para unirte automáticamente.</div>`
            : ''}
          ${renderRecoveryBanner()}
          <div class="auth-tabs" role="tablist">
            <button type="button" class="auth-tab ${isReg ? 'active' : ''}" data-auth="register" role="tab" aria-selected="${String(isReg)}">Crear cuenta</button>
            <button type="button" class="auth-tab ${isLogin ? 'active' : ''}" data-auth="login" role="tab" aria-selected="${String(isLogin)}">Iniciar sesión</button>
            <button type="button" class="auth-tab ${isRecover ? 'active' : ''}" data-auth="recover" role="tab" aria-selected="${String(isRecover)}">Recuperar</button>
          </div>
          <h2>${isReg ? 'Crea tu cuenta.' : isLogin ? 'Qué bueno verte de vuelta.' : 'Restablece tu contraseña.'}</h2>
          <p class="auth-panel-sub">${
            isReg
              ? hasLocalWork
                ? 'Al registrarte sincronizaremos tu progreso local automáticamente.'
                : 'Guarda tu progreso, calibra tu teclado y compite en duelos 1v1.'
              : isLogin
                ? 'Ingresa tu usuario y contraseña para continuar.'
                : 'Usa el código de recuperación de 16 caracteres que guardaste al registrarte.'
          }</p>

          ${isRecover
            ? html`<form id="recover-form" novalidate>
                <label for="rec-username">Nombre de usuario</label>
                <input id="rec-username" name="username" autocomplete="username" minlength="3" maxlength="24" required placeholder="ej: ana_teclas">
                <label for="rec-code">Código de recuperación</label>
                <input id="rec-code" name="recoveryCode" autocomplete="off" required placeholder="XXXX-XXXX-XXXX-XXXX">
                <label for="rec-password">Nueva contraseña</label>
                <div class="password-field">
                  <input id="rec-password" name="newPassword" type="password" autocomplete="new-password" minlength="${PASSWORD_MIN_LENGTH}" maxlength="${PASSWORD_MAX_LENGTH}" required placeholder="Mínimo ${PASSWORD_MIN_LENGTH} caracteres">
                  <button type="button" class="password-toggle" id="toggle-pass" aria-label="Ver contraseña">Ver</button>
                </div>
                <p id="auth-error" class="form-error" role="alert"></p>
                <button class="button dark btn-xl" type="submit">Actualizar contraseña ↗</button>
              </form>`
            : html`<form id="gate-form" novalidate>
                <label for="username">Nombre de usuario</label>
                <input id="username" name="username" autocomplete="username" minlength="3" maxlength="24" required placeholder="ej: ana_teclas">
                <small>Entre 3 y 24 caracteres: letras sin tildes, números o guion bajo (_).</small>
                <label for="password">Contraseña</label>
                <div class="password-field">
                  <input id="password" name="password" type="password" autocomplete="${isReg ? 'new-password' : 'current-password'}" minlength="${PASSWORD_MIN_LENGTH}" maxlength="${PASSWORD_MAX_LENGTH}" required placeholder="Mínimo ${PASSWORD_MIN_LENGTH} caracteres">
                  <button type="button" class="password-toggle" id="toggle-pass" aria-label="Ver contraseña">Ver</button>
                </div>
                <p id="auth-error" class="form-error" role="alert"></p>
                <button class="button dark btn-xl" type="submit">${isReg ? 'Crear cuenta y entrar' : 'Iniciar sesión'} ↗</button>
              </form>`}

          <div class="auth-divider"><span>o entra directo sin registro</span></div>
          <button type="button" class="button btn-guest" data-action="enter-guest">Probar sin cuenta (modo invitado) →</button>
          <p class="microcopy auth-foot">En modo invitado puedes hacer las 18 clases y el test de velocidad guardando tu avance en este navegador.</p>
        </section>
      </div>`
    );

    bindDemo();
    bindForms();
  }

  function bindForms() {
    $('#toggle-pass')?.addEventListener('click', () => {
      const inp = $('#password') || $('#rec-password');
      const btn = $('#toggle-pass');
      if (!inp || !btn) return;
      const showing = inp.type === 'text';
      inp.type = showing ? 'password' : 'text';
      btn.textContent = showing ? 'Ver' : 'Ocultar';
      btn.setAttribute('aria-label', btn.textContent + ' contraseña');
      inp.focus();
    });

    $('#gate-form')?.addEventListener('submit', async e => {
      e.preventDefault();
      const errEl = $('#auth-error');
      const enteredName = ($('#username')?.value || '').trim();
      const enteredPass = $('#password')?.value || '';
      errEl.textContent = '';

      if (!USERNAME_PATTERN.test(enteredName)) {
        errEl.textContent = USERNAME_POLICY_ERROR;
        return;
      }
      if (enteredPass.length < PASSWORD_MIN_LENGTH || enteredPass.length > PASSWORD_MAX_LENGTH) {
        errEl.textContent = PASSWORD_POLICY_ERROR;
        return;
      }

      const btn = e.target.querySelector('[type=submit]');
      btn.disabled = true;
      const isReg = authMode === 'register';
      try {
        const res = await api(isReg ? 'register' : 'login', { username: enteredName, password: enteredPass });
        let migrated = 0;
        if (isReg) {
          migrated = await migrateGuestProgress();
        }
        if (isReg && res.recoveryCode) {
          issuedRecoveryCode = res.recoveryCode;
          recoveryModalReason = 'Guarda este código en un lugar seguro: te permitirá restablecer tu contraseña si la olvidas.';
        }
        await onAuthenticated({
          registered: isReg,
          migrated,
          recoveryCode: res.recoveryCode || null
        });
      } catch (err) {
        errEl.textContent = err.message;
        btn.disabled = false;
      }
    });

    $('#recover-form')?.addEventListener('submit', async e => {
      e.preventDefault();
      const errEl = $('#auth-error');
      const username = ($('#rec-username')?.value || '').trim();
      const recoveryCode = ($('#rec-code')?.value || '').trim();
      const newPassword = $('#rec-password')?.value || '';
      errEl.textContent = '';

      if (!USERNAME_PATTERN.test(username)) {
        errEl.textContent = USERNAME_POLICY_ERROR;
        return;
      }
      if (recoveryCode.replace(/[^a-zA-Z2-9]/g, '').length !== 16) {
        errEl.textContent = 'El código de recuperación debe tener 16 caracteres (ej: XXXX-XXXX-XXXX-XXXX).';
        return;
      }
      if (newPassword.length < PASSWORD_MIN_LENGTH || newPassword.length > PASSWORD_MAX_LENGTH) {
        errEl.textContent = PASSWORD_POLICY_ERROR;
        return;
      }

      const btn = e.target.querySelector('[type=submit]');
      btn.disabled = true;
      try {
        const res = await api('account/recover', { username, recoveryCode, newPassword });
        issuedRecoveryCode = res.recoveryCode || null;
        recoveryModalReason = 'Contraseña actualizada. Este es tu NUEVO código de recuperación (el anterior quedó invalidado).';
        authMode = 'login';
        render();
        notify('Contraseña actualizada. Inicia sesión con tu nueva clave.', 'ok');
      } catch (err) {
        errEl.textContent = err.message;
        btn.disabled = false;
      }
    });
  }

  async function handleAction(b) {
    if (b.dataset.auth) {
      authMode = b.dataset.auth;
      render();
      return true;
    }
    switch (b.dataset.authAction) {
      case 'reset-demo':
        resetDemo(true);
        updateDemoDom();
        $('#demo-input')?.focus({ preventScroll: true });
        return true;
      case 'copy-recovery':
        if (issuedRecoveryCode) {
          try {
            await navigator.clipboard.writeText(issuedRecoveryCode);
            notify('Código de recuperación copiado.', 'ok');
          } catch {
            notify('Selecciona y copia el código manualmente.', 'warn');
          }
        }
        return true;
      case 'ack-recovery':
        issuedRecoveryCode = null;
        recoveryModalReason = '';
        render();
        return true;
      case 'toggle-theme':
        await onToggleTheme();
        render();
        return true;
      case 'toggle-motion':
        await onToggleMotion();
        render();
        return true;
      default:
        break;
    }
    if (b.dataset.action === 'enter-guest') {
      onEnterGuest();
      return true;
    }
    return false;
  }

  return {
    setMode(mode) {
      authMode = mode || 'register';
    },
    setPendingRecoveryCode(code) {
      issuedRecoveryCode = code;
      recoveryModalReason = code ? 'Guarda este código en un lugar seguro para poder recuperar tu cuenta si olvidas tu contraseña.' : '';
    },
    getPendingRecoveryCode: () => issuedRecoveryCode,
    clearPendingRecoveryCode() {
      issuedRecoveryCode = null;
      recoveryModalReason = '';
    },
    render,
    handleAction
  };
}
