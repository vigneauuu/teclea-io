import { finger, fingerNames } from './keyboards.js';
import { $, html, renderHtml } from './dom.js';

const TOUCH_ROWS = [
  ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
  ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', 'ñ'],
  ['z', 'x', 'c', 'v', 'b', 'n', 'm', ' ']
];

function fingerFor(ch) {
  const code = ch === ' ' ? 'Space' : ch === 'ñ' ? 'Semicolon' : `Key${ch.toUpperCase()}`;
  return finger(code);
}

// En la barra espaciadora se puede usar cualquiera de los dos pulgares.
function hand(right) {
  return html`<svg class="mobile-hand" viewBox="0 0 66 72" aria-hidden="true">
    <g transform="${right ? 'translate(66 0) scale(-1 1)' : ''}">
      <path d="M3 33h44v18l-6 17H14L3 51Z" />
      ${[18, 8, 3, 10].map((y, i) =>
        html`<rect data-digit="${right ? 8 - i : i}" x="${3 + 11 * i}" y="${y}" width="10" height="${42 - y}" rx="5" />`
      )}
      <path data-digit="4" d="M37 53l16-19c6-7 14-1 9 7L45 63Z" />
    </g>
  </svg>`;
}

export function isTouchDeviceWithoutDesktop() {
  if (sessionStorage.getItem('teclea-desktop-override') === '1') return false;
  const coarseNoHover = matchMedia('(pointer: coarse) and (hover: none)').matches;
  const narrowTouch = (navigator.maxTouchPoints > 0 || matchMedia('(pointer: coarse)').matches) && window.innerWidth <= 820;
  return coarseNoHover || narrowTouch;
}

export function createMobileNotice({ getPrefs, getInviteCode, notify, tone, onToggleTheme, onContinueAnyway }) {
  let selected = 'f';

  function updateDemo() {
    const id = fingerFor(selected);
    $('#mobile-demo-key').textContent = selected === ' ' ? 'Espacio' : selected.toUpperCase();
    $('#mobile-demo-tip').textContent = id === 4 ? 'Cualquiera de los pulgares' : fingerNames[id];
    document.querySelectorAll('.mobile-hand [data-digit]').forEach(digit => {
      digit.classList.toggle('active', Number(digit.dataset.digit) === id);
    });
    document.querySelectorAll('.mobile-touch-key').forEach(btn => {
      btn.setAttribute('aria-pressed', String(btn.dataset.touchKey === selected));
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
          <span class="logo logo-sm"><span aria-hidden="true">t<span class="logo-dot">.</span></span>teclea<span class="logo-suffix">.io</span></span>
          <button type="button" class="mini-link theme-btn" data-mobile-action="toggle-theme" title="Cambiar tema"><span aria-hidden="true">${prefs.theme === 'dark' ? '☀' : '☾'}</span>${prefs.theme === 'dark' ? 'Claro' : 'Oscuro'}</button>
        </header>

        <main class="mobile-main">
          <section class="card mobile-hero-card">
            <span class="eyebrow">ESCUELA DE MECANOGRAFÍA</span>
            <h1>Para practicar necesitas un teclado físico<span class="dot">.</span></h1>
            ${hasInvite
              ? html`<div class="mobile-invite-card" aria-label="Invitación a duelo">
                  <span>Sala de duelo</span>
                  <strong class="mobile-invite-code">${inviteCode}</strong>
                  <button type="button" class="text-button" data-mobile-action="copy-code">Copiar código</button>
                </div>`
              : ''}
            <div class="mobile-actions">
              <button type="button" class="button dark btn-xl" data-mobile-action="copy-link">Copiar enlace para abrir en PC</button>
              <button type="button" class="text-button" data-mobile-action="continue-anyway">Tengo un teclado físico conectado →</button>
            </div>
          </section>

          <section class="card mobile-demo-card" aria-labelledby="mobile-guide">
            <h2 id="mobile-guide">Explora qué dedo usa cada tecla</h2>
            <div class="mobile-demo-screen">
              ${hand(false)}
              <div role="status" aria-atomic="true">
                <strong id="mobile-demo-key"></strong>
                <span id="mobile-demo-tip"></span>
              </div>
              ${hand(true)}
            </div>
            <div class="mobile-touch-kb" role="group" aria-label="Teclado táctil de demostración">
              ${TOUCH_ROWS.map(row => html`<div class="mobile-touch-row">${row.map(ch => {
                const label = ch === ' ' ? 'Espacio' : ch.toUpperCase();
                return html`<button type="button" class="mobile-touch-key finger-${fingerFor(ch)} ${ch === ' ' ? 'is-space' : ''}" data-touch-key="${ch}" aria-label="${label}">${label}</button>`;
              })}</div>`)}
            </div>
            <a class="mobile-class" href="https://github.com/vigneauuu/teclea-io/blob/main/docs/practice-demo.gif" target="_blank" rel="noopener noreferrer">Ver cómo se ve la clase</a>
          </section>
        </main>
      </div>`
    );

    updateDemo();
  }

  async function handleAction(b) {
    if (b.dataset.touchKey !== undefined) {
      selected = b.dataset.touchKey;
      tone(false);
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
      case 'toggle-theme':
        await onToggleTheme();
        render();
        $('[data-mobile-action="toggle-theme"]').focus({ preventScroll: true });
        return true;
      case 'continue-anyway':
        sessionStorage.setItem('teclea-desktop-override', '1');
        await onContinueAnyway();
        return true;
      default:
        return false;
    }
  }

  return { render, handleAction };
}
