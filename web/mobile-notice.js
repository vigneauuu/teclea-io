import { finger, fingerNames } from './keyboards.js';
import { $, html, raw, renderHtml } from './dom.js';
import { formatTypingHtml } from './metrics.js';

const DEMO_WORD = 'teclea a tu ritmo';
const TOUCH_ROWS = [
  ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
  ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', 'ñ'],
  ['z', 'x', 'c', 'v', 'b', 'n', 'm', ' ']
];

const CHAR_TO_CODE = {
  a: 'KeyA', b: 'KeyB', c: 'KeyC', d: 'KeyD', e: 'KeyE', f: 'KeyF', g: 'KeyG',
  h: 'KeyH', i: 'KeyI', j: 'KeyJ', k: 'KeyK', l: 'KeyL', m: 'KeyM', n: 'KeyN',
  o: 'KeyO', p: 'KeyP', q: 'KeyQ', r: 'KeyR', s: 'KeyS', t: 'KeyT', u: 'KeyU',
  v: 'KeyV', w: 'KeyW', x: 'KeyX', y: 'KeyY', z: 'KeyZ', ñ: 'Semicolon', ' ': 'Space'
};

export function isTouchDeviceWithoutDesktop() {
  if (sessionStorage.getItem('teclea-desktop-override') === '1') return false;
  const coarseNoHover = matchMedia('(pointer: coarse) and (hover: none)').matches;
  const narrowTouch = (navigator.maxTouchPoints > 0 || matchMedia('(pointer: coarse)').matches) && window.innerWidth <= 820;
  return coarseNoHover || narrowTouch;
}

export function createMobileNotice({ getPrefs, getInviteCode, notify, tone, onToggleTheme, onContinueAnyway }) {
  let demoPos = 0;
  let lastTip = 'Toca las teclas de colores para ver qué dedo corresponde a cada letra.';

  function updateDemo() {
    const target = $('#mobile-demo-target');
    const tip = $('#mobile-demo-tip');
    if (target) {
      const done = DEMO_WORD.slice(0, demoPos);
      renderHtml(target, raw(formatTypingHtml(DEMO_WORD, demoPos, [...done], Infinity, demoPos - 1)));
    }
    if (tip) tip.textContent = lastTip;
    const expectedChar = DEMO_WORD[demoPos] || '';
    document.querySelectorAll('.mobile-touch-key').forEach(btn => {
      btn.classList.toggle('next', btn.dataset.touchKey === expectedChar);
    });
  }

  function render() {
    const prefs = getPrefs();
    const inviteCode = getInviteCode();
    const hasInvite = inviteCode && inviteCode.length === 6;

    renderHtml(
      '#app',
      html`<div class="mobile-shell">
        <header class="mobile-header">
          <a class="logo logo-sm" href="#" aria-label="Teclea.io"><span>t<span class="logo-dot">.</span></span>teclea<span class="logo-suffix">.io</span></a>
          <button type="button" class="mini-link theme-btn" data-mobile-action="toggle-theme" aria-label="Cambiar tema">${prefs.theme === 'dark' ? '☀ Claro' : '☾ Oscuro'}</button>
        </header>

        <main class="mobile-main">
          ${hasInvite
            ? html`<section class="card mobile-invite-card" aria-label="Invitación a duelo">
                <span class="eyebrow">INVITACIÓN A DUELO 1V1</span>
                <div class="mobile-invite-code">${inviteCode}</div>
                <p>Te invitaron a una carrera en tiempo real. Copia el enlace o el código y ábrelo en un computador con teclado para entrar directo a la sala.</p>
                <div class="mobile-actions">
                  <button type="button" class="button dark btn-lg" data-mobile-action="copy-link">Copiar enlace de la sala</button>
                  <button type="button" class="button" data-mobile-action="copy-code">Copiar código (${inviteCode})</button>
                </div>
              </section>`
            : ''}

          <section class="card mobile-hero-card">
            <span class="eyebrow">ESCUELA DE MECANOGRAFÍA EN ESPAÑOL</span>
            <h1>Para practicar necesitas un computador con teclado<span class="dot">.</span></h1>
            <p class="mobile-lead">
              <strong>Teclea.io</strong> te enseña a escribir sin mirar el teclado con 18 clases progresivas, guía visual de dedos, test de velocidad y duelos 1v1 en vivo.
            </p>
            <div class="mobile-actions">
              <button type="button" class="button dark btn-xl" data-mobile-action="copy-link">Copiar enlace para abrir en PC</button>
            </div>
          </section>

          <section class="card mobile-demo-card" aria-label="Demo visual interactiva">
            <div class="mobile-demo-head">
              <span class="eyebrow">DEMO VISUAL CON TECLADO TÁCTIL</span>
              <button type="button" class="text-button" data-mobile-action="reset-demo">↻ Reiniciar</button>
            </div>
            <div class="mobile-demo-screen">
              <p class="target mobile-demo-target" id="mobile-demo-target"></p>
            </div>
            <p class="microcopy" id="mobile-demo-tip">${lastTip}</p>
            <div class="mobile-touch-kb" role="group" aria-label="Teclado táctil de demostración">
              ${TOUCH_ROWS.map(
                row =>
                  html`<div class="mobile-touch-row">${row.map(ch => {
                    const code = CHAR_TO_CODE[ch] || 'Space';
                    const f = finger(code);
                    const isSpace = ch === ' ';
                    return html`<button type="button" class="mobile-touch-key finger-${f} ${isSpace ? 'is-space' : ''}" data-touch-key="${ch}" aria-label="${isSpace ? 'Espacio' : ch}">${isSpace ? 'Espacio' : ch}</button>`;
                  })}</div>`
              )}
            </div>
          </section>

          <div class="mobile-footer">
            <button type="button" class="text-button" data-mobile-action="continue-anyway">Tengo un teclado físico conectado →</button>
          </div>
        </main>
      </div>`
    );

    updateDemo();
  }

  async function handleAction(b) {
    if (b.dataset.touchKey !== undefined) {
      const ch = b.dataset.touchKey;
      const code = CHAR_TO_CODE[ch] || 'Space';
      const fIdx = finger(code);
      const expected = DEMO_WORD[demoPos];
      const ok = ch === expected;
      tone(!ok);
      if (ok) {
        demoPos++;
        if (demoPos >= DEMO_WORD.length) {
          lastTip = '¡Completado! En tu computador practicarás con las 10 teclas guía y tus manos en pantalla.';
          demoPos = 0;
        } else {
          lastTip = `Bien: "${ch === ' ' ? 'Espacio' : ch}" se pulsa con ${fingerNames[fIdx]}.`;
        }
      } else {
        lastTip = `La siguiente tecla resaltada es "${expected === ' ' ? 'Espacio' : expected}" (${fingerNames[finger(CHAR_TO_CODE[expected] || 'Space')]}).`;
      }
      updateDemo();
      return true;
    }

    switch (b.dataset.mobileAction) {
      case 'copy-link':
        try {
          await navigator.clipboard.writeText(location.href);
          notify('Enlace copiado. Ábrelo en tu computador para practicar.', 'ok');
        } catch {
          notify(`Copia este enlace: ${location.href}`, 'info');
        }
        return true;
      case 'copy-code': {
        const code = getInviteCode();
        if (code) {
          try {
            await navigator.clipboard.writeText(code);
            notify(`Código ${code} copiado.`, 'ok');
          } catch {
            notify(`Código de sala: ${code}`, 'info');
          }
        }
        return true;
      }
      case 'reset-demo':
        demoPos = 0;
        lastTip = 'Toca las teclas de colores para ver qué dedo corresponde a cada letra.';
        updateDemo();
        return true;
      case 'toggle-theme':
        await onToggleTheme();
        render();
        return true;
      case 'continue-anyway':
        sessionStorage.setItem('teclea-desktop-override', '1');
        onContinueAnyway();
        return true;
      default:
        return false;
    }
  }

  return { render, handleAction };
}
