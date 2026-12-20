import { PASSWORD_MIN_LENGTH, PASSWORD_MAX_LENGTH, PASSWORD_POLICY_ERROR, countCompletedLessons } from './metrics.js';
import { $, html } from './dom.js';

function formatDate(ts) {
  try {
    return new Date(ts).toLocaleDateString('es-CL', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
  } catch {
    return '—';
  }
}

export function createProgressAndSettings({
  getSession,
  getLessons,
  getProgress,
  getPrefs,
  setPrefs,
  savePrefs,
  api,
  kb,
  notify,
  rerender,
  onAccountDeleted,
  onClearGuest,
  onEnterTyping
}) {
  let latestRecoveryCode = null;

  function renderProgressPage() {
    const session = getSession();
    const lessons = getLessons();
    const p = getProgress();
    const prefs = getPrefs();
    const bestCourse = Math.max(0, ...p.map(x => x.wpm || 0));
    const fs = prefs.freeStats || { bestWpm: 0, testsCompleted: 0, history: [] };
    const corpusLabels = { es: 'Español', accent: 'Tildes y signos', code: 'Código' };

    return html`<div class="learn-container">
      <div class="page-heading compact-heading">
        <div>
          <p class="eyebrow">MARCAS PERSONALES · HISTORIAL</p>
          <h1>Tu progreso<span class="dot">.</span></h1>
          <p class="microcopy">Todas las velocidades mostradas son marcas personales medidas en tu navegador (no ranking global).</p>
        </div>
        <div class="heading-actions">
          <button type="button" class="button" data-view="settings">⚙ Ajustes y Mi teclado</button>
          <button type="button" class="button dark" data-action="enter-typing">Seguir aprendiendo ↗</button>
        </div>
      </div>

      <div class="stat-grid stat-grid-4">
        <div class="card"><span>Clases superadas</span><strong>${countCompletedLessons(p)}<small> / ${lessons.length}</small></strong></div>
        <div class="card"><span>Mejor ritmo (curso)</span><strong>${bestCourse}<small> ppm</small></strong></div>
        <div class="card"><span>Mejor marca personal</span><strong>${fs.bestWpm || 0}<small> ppm</small></strong></div>
        <div class="card"><span>Tests completados</span><strong>${fs.testsCompleted || 0}</strong></div>
      </div>

      <section class="card progress-list">
        <div class="section-top">
          <h2>Historial del curso</h2>
          ${(() => {
            const totalAttempts = p.reduce((a, x) => a + (x.attempts || 1), 0);
            return html`<span class="tag">${totalAttempts} ${totalAttempts === 1 ? 'INTENTO' : 'INTENTOS'}</span>`;
          })()}
        </div>
        ${p.length
          ? html`<div class="table-scroll"><table><thead><tr><th>Clase</th><th>Mejor precisión</th><th>Mejor ritmo</th><th>Estado</th></tr></thead><tbody>${p.map(
              x =>
                html`<tr>
                  <td>${lessons[x.lesson]?.title || 'Clase ' + (x.lesson + 1)}</td>
                  <td>${x.accuracy}%</td>
                  <td>${x.wpm} ppm</td>
                  <td>${x.passed ? html`<span class="pill-ok">✓ Completada</span>` : html`<span class="pill-pending">En práctica</span>`}</td>
                </tr>`
            )}</tbody></table></div>`
          : html`<div class="empty"><h3>Aún no has completado tu primera clase.</h3><p>El curso arranca en la fila guía (ASDF · JKLÑ) y se adapta a tu teclado.</p><button type="button" class="button dark" data-action="enter-typing">Empezar primera clase ↗</button></div>`}
      </section>

      <section class="card progress-list">
        <div class="section-top">
          <h2>Últimos tests de velocidad</h2>
          <button type="button" class="text-button" data-view="speed">Hacer nuevo test ↗</button>
        </div>
        ${fs.history && fs.history.length
          ? html`<div class="table-scroll"><table><thead><tr><th>Modo</th><th>Texto</th><th>Velocidad</th><th>Precisión</th><th>Fecha</th></tr></thead><tbody>${fs.history.map(
              h =>
                html`<tr>
                  <td><b>${h.mode}</b></td>
                  <td>${corpusLabels[h.corpus] || h.corpus}</td>
                  <td>${h.wpm} ppm</td>
                  <td>${h.accuracy}%</td>
                  <td>${formatDate(h.at)}</td>
                </tr>`
            )}</tbody></table></div>`
          : html`<div class="empty"><h3>Todavía no tienes marcas en el test de velocidad.</h3><p>Haz una prueba de 15 o 30 segundos para registrar tu primera marca personal.</p><button type="button" class="button dark" data-view="speed">Abrir test de velocidad ↗</button></div>`}
      </section>

      ${!session.user
        ? html`<section class="card progress-list">
            <div class="section-top">
              <h2>Modo invitado</h2>
              <span class="tag">GUARDADO LOCAL</span>
            </div>
            <p class="microcopy">Si creas una cuenta ahora, migraremos tus clases completadas y marcas personales a la nube para acceder desde cualquier equipo y jugar duelos 1v1.</p>
            <div class="calibration-actions">
              <button type="button" class="button dark" data-action="open-auth-register">Crear cuenta y sincronizar ↗</button>
              <button type="button" class="button" data-action="open-auth-login">Ya tengo cuenta</button>
              <button type="button" class="text-button" data-action="clear-guest">Reiniciar progreso local</button>
            </div>
          </section>`
        : ''}
    </div>`;
  }

  function renderSettingsPage() {
    const session = getSession();
    const prefs = getPrefs();

    return html`<div class="learn-container">
      <div class="page-heading compact-heading">
        <div>
          <p class="eyebrow">PREFERENCIAS · MI TECLADO · CUENTA</p>
          <h1>Ajustes<span class="dot">.</span></h1>
        </div>
        <button type="button" class="button dark" data-action="enter-typing">Volver a practicar ↗</button>
      </div>

      <section class="card settings-prefs">
        <div class="section-top">
          <h2>Apariencia y accesibilidad</h2>
          <span class="tag">PERSISTENTE</span>
        </div>
        <div class="settings-grid">
          <div class="setting-row">
            <div>
              <b>Tema visual</b>
              <p class="microcopy">Elige entre crema claro o modo oscuro con contraste AA.</p>
            </div>
            <button type="button" class="button" data-action="toggle-theme">${prefs.theme === 'dark' ? '☾ Oscuro (cambiar a claro)' : '☀ Claro (cambiar a oscuro)'}</button>
          </div>
          <div class="setting-row">
            <div>
              <b>Menos movimiento</b>
              <p class="microcopy">Desactiva transiciones y animaciones de acierto/error.</p>
            </div>
            <button type="button" class="button ${prefs.reducedMotion ? 'dark' : ''}" data-action="toggle-motion" aria-pressed="${String(prefs.reducedMotion)}">${prefs.reducedMotion ? '✓ Activado' : 'Desactivado'}</button>
          </div>
          <div class="setting-row">
            <div>
              <b>Manos guía sobre el teclado</b>
              <p class="microcopy">Muestra u oculta la silueta vectorial de dedos en práctica.</p>
            </div>
            <button type="button" class="button ${prefs.showHands ? 'dark' : ''}" data-action="toggle-hands" aria-pressed="${String(prefs.showHands)}">${prefs.showHands ? '✓ Visibles' : 'Ocultas'}</button>
          </div>
          <div class="setting-row">
            <div>
              <b>Sonido al teclear</b>
              <p class="microcopy">Síntesis ligera local sin archivos externos.</p>
            </div>
            <div class="pill-group" role="group" aria-label="Estilo de sonido">
              ${[
                ['soft', 'Suave'],
                ['mech', 'Mecánico'],
                ['off', 'Silencio']
              ].map(
                ([id, label]) =>
                  html`<button type="button" class="pill-btn ${prefs.soundStyle === id ? 'active' : ''}" data-sound-style="${id}">${label}</button>`
              )}
            </div>
          </div>
        </div>
      </section>

      ${kb.renderSection()}

      ${session.user
        ? html`<section class="card progress-list" id="settings-account">
            <div class="section-top">
              <h2>Seguridad y cuenta</h2>
              <span class="tag">${session.user.username}</span>
            </div>

            ${latestRecoveryCode
              ? html`<div class="recovery-banner" role="alert">
                  <div class="recovery-banner-head">
                    <strong>Tu nuevo código de recuperación</strong>
                    <span class="tag">GUÁRDALO AHORA</span>
                  </div>
                  <p>No podremos volver a mostrarlo. Guárdalo en un lugar seguro para restablecer tu contraseña si la olvidas.</p>
                  <code class="recovery-code-box">${latestRecoveryCode}</code>
                  <div class="recovery-banner-actions">
                    <button type="button" class="button" data-settings-action="copy-recovery">Copiar código</button>
                    <button type="button" class="text-button" data-settings-action="dismiss-recovery">Ocultar</button>
                  </div>
                </div>`
              : ''}

            <div class="account-forms-grid">
              <form id="change-password-form" class="subcard" novalidate>
                <h3>Cambiar contraseña</h3>
                <label for="cur-pass">Contraseña actual</label>
                <input id="cur-pass" type="password" autocomplete="current-password" minlength="${PASSWORD_MIN_LENGTH}" maxlength="${PASSWORD_MAX_LENGTH}" required>
                <label for="new-pass">Nueva contraseña</label>
                <input id="new-pass" type="password" autocomplete="new-password" minlength="${PASSWORD_MIN_LENGTH}" maxlength="${PASSWORD_MAX_LENGTH}" required placeholder="Mínimo ${PASSWORD_MIN_LENGTH} caracteres">
                <p id="pwd-error" class="form-error" role="alert"></p>
                <button type="submit" class="button dark">Guardar nueva contraseña</button>
              </form>

              <form id="rotate-recovery-form" class="subcard" novalidate>
                <h3>Código de recuperación</h3>
                <p class="microcopy">${session.hasRecoveryCode ? 'Tienes un código activo. Si lo perdiste, genera uno nuevo aquí (invalidará el anterior).' : 'Genera un código de respaldo para poder recuperar tu cuenta.'}</p>
                <label for="rec-confirm-pass">Tu contraseña actual</label>
                <input id="rec-confirm-pass" type="password" autocomplete="current-password" minlength="${PASSWORD_MIN_LENGTH}" maxlength="${PASSWORD_MAX_LENGTH}" required>
                <p id="rec-rotate-error" class="form-error" role="alert"></p>
                <button type="submit" class="button">Generar nuevo código</button>
              </form>
            </div>

            <div class="calibration-actions account-danger-row">
              <button type="button" class="button" data-action="export-account">Exportar mis datos (JSON)</button>
              <button type="button" class="button button-danger" data-action="open-delete-dialog">Eliminar mi cuenta</button>
            </div>
          </section>
          <dialog id="delete-dialog" class="modal-dialog" aria-labelledby="delete-title">
            <button type="button" class="dialog-close" data-action="close-delete-dialog" aria-label="Cerrar">×</button>
            <h2 id="delete-title">Eliminar cuenta</h2>
            <p>Esta acción borra permanentemente tu usuario <b>${session.user.username}</b>, tus intentos, código de recuperación y preferencias. No se puede deshacer.</p>
            <form id="delete-form">
              <label for="delete-confirm">Escribe tu nombre de usuario para confirmar</label>
              <input id="delete-confirm" name="confirm" autocomplete="off" placeholder="${session.user.username}" required>
              <label for="delete-password">Tu contraseña actual</label>
              <input id="delete-password" name="password" type="password" autocomplete="current-password" minlength="${PASSWORD_MIN_LENGTH}" maxlength="${PASSWORD_MAX_LENGTH}" required>
              <p id="delete-error" class="form-error" role="alert"></p>
              <div class="modal-actions">
                <button type="button" class="button" data-action="close-delete-dialog">Cancelar</button>
                <button type="submit" class="button button-danger-solid">Eliminar definitivamente</button>
              </div>
            </form>
          </dialog>`
        : html`<section class="card progress-list">
            <div class="section-top">
              <h2>Cuenta en la nube</h2>
              <span class="tag">MODO INVITADO</span>
            </div>
            <p class="microcopy">Crea una cuenta para guardar tu progreso, teclado calibrado y marcas personales en la nube y jugar duelos 1v1.</p>
            <div class="calibration-actions">
              <button type="button" class="button dark" data-action="open-auth-register">Crear cuenta gratis ↗</button>
              <button type="button" class="button" data-action="open-auth-login">Iniciar sesión</button>
            </div>
          </section>`}
    </div>`;
  }

  function mountSettings() {
    kb.mount();

    $('#change-password-form')?.addEventListener('submit', async e => {
      e.preventDefault();
      const errEl = $('#pwd-error');
      const cur = $('#cur-pass')?.value || '';
      const next = $('#new-pass')?.value || '';
      errEl.textContent = '';
      if (next.length < PASSWORD_MIN_LENGTH || next.length > PASSWORD_MAX_LENGTH) {
        errEl.textContent = PASSWORD_POLICY_ERROR;
        return;
      }
      try {
        await api('account/password', { currentPassword: cur, newPassword: next });
        e.target.reset();
        notify('Contraseña actualizada. Las demás sesiones fueron cerradas.', 'ok');
      } catch (err) {
        errEl.textContent = err.message;
      }
    });

    $('#rotate-recovery-form')?.addEventListener('submit', async e => {
      e.preventDefault();
      const errEl = $('#rec-rotate-error');
      const pass = $('#rec-confirm-pass')?.value || '';
      errEl.textContent = '';
      if (pass.length < PASSWORD_MIN_LENGTH) {
        errEl.textContent = PASSWORD_POLICY_ERROR;
        return;
      }
      try {
        const res = await api('account/recovery-code', { password: pass });
        latestRecoveryCode = res.recoveryCode;
        rerender();
        notify('Nuevo código de recuperación generado.', 'ok');
      } catch (err) {
        errEl.textContent = err.message;
      }
    });

    $('#delete-form')?.addEventListener('submit', async e => {
      e.preventDefault();
      const errEl = $('#delete-error');
      const val = ($('#delete-confirm')?.value || '').trim().toLowerCase();
      const pass = $('#delete-password')?.value || '';
      if (errEl) errEl.textContent = '';
      if (pass.length < PASSWORD_MIN_LENGTH) {
        if (errEl) errEl.textContent = PASSWORD_POLICY_ERROR;
        return;
      }
      try {
        await api('account/delete', { confirm: val, password: pass });
        latestRecoveryCode = null;
        await onAccountDeleted();
      } catch (err) {
        if (errEl) errEl.textContent = err.message;
      }
    });
  }

  async function handleAction(b) {
    if (b.dataset.soundStyle) {
      const style = b.dataset.soundStyle;
      setPrefs({ soundStyle: style, sound: style !== 'off' });
      await savePrefs();
      rerender();
      return true;
    }
    if (b.dataset.settingsAction === 'copy-recovery' && latestRecoveryCode) {
      try {
        await navigator.clipboard.writeText(latestRecoveryCode);
        notify('Código copiado al portapapeles.', 'ok');
      } catch {
        notify('Copia el código manualmente.', 'warn');
      }
      return true;
    }
    if (b.dataset.settingsAction === 'dismiss-recovery') {
      latestRecoveryCode = null;
      rerender();
      return true;
    }
    switch (b.dataset.action) {
      case 'export-account': {
        const data = await api('account/export', {});
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `teclea-${getSession().user.username}.json`;
        a.click();
        URL.revokeObjectURL(url);
        notify('Datos exportados en formato JSON.', 'ok');
        return true;
      }
      case 'open-delete-dialog':
        $('#delete-dialog')?.showModal();
        $('#delete-confirm')?.focus();
        return true;
      case 'close-delete-dialog':
        $('#delete-dialog')?.close();
        return true;
      case 'clear-guest':
        await onClearGuest();
        return true;
      case 'enter-typing':
        onEnterTyping();
        return true;
      default:
        return false;
    }
  }

  return {
    renderProgressPage,
    renderSettingsPage,
    mountSettings,
    handleAction,
    setRecoveryCode: code => {
      latestRecoveryCode = code;
    }
  };
}
