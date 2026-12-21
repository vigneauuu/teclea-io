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
import { $, html, raw, renderHtml } from './dom.js';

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

const POPULAR_PRESETS = [
  {
    id: 'latam-iso',
    layout: 'latam',
    geometry: 'iso',
    title: 'Español Latinoamericano · ISO',
    subtitle: 'Tecla Ñ, @ en la Q, tilde junto a P y Enter alto de 2 filas'
  },
  {
    id: 'latam-ansi',
    layout: 'latam',
    geometry: 'ansi',
    title: 'Español Latinoamericano · ANSI',
    subtitle: 'Con tecla Ñ, @ en la Q y tecla Enter horizontal de 1 fila'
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

export function createKeyboardUI({ getPrefs, setPrefs, savePrefs, cleanCustomMap, notify, rerender, onDone }) {
  let handsSvgDoc = null;
  let handsRequest;
  let calibrating = false;
  let activeLayer = 'base';
  let brand = 'ASUS';

  const layout = () => layouts.find(x => x.id === getPrefs().layout) || layouts[0];
  const geometry = () => {
    const g = getPrefs().geometry;
    return ['ansi', 'iso'].includes(g) ? g : layout().shape;
  };

  function fetchHandsSvg() {
    // Precarga y pulsaciones comparten una sola petición por página.
    return handsRequest ??= loadHandsSvg();
  }

  async function loadHandsSvg() {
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

  function miniKeyboard(l, shapeOverride) {
    const shape = shapeOverride || l.shape;
    const rows = physicalRows({ ...l, shape }).slice(1, 4);
    return html`<div class="mini-keyboard ${shape}" aria-hidden="true">${rows.map(
      row => html`<div>${row.map(c => {
        const cls = `${c.startsWith('Key') ? '' : 'mini-utility'} ${['KeyF', 'KeyJ'].includes(c) ? 'mini-anchor' : ''}`;
        const glyph =
          c === 'ISOEnterTop' || c === 'Enter'
            ? '↵'
            : c === 'ShiftLeft' || c === 'ShiftRight'
              ? '⇧'
              : c === 'CapsLock'
                ? '⇪'
                : c === 'Tab'
                  ? '⇥'
                  : label(c, l);
        return html`<i class="${cls}">${glyph}</i>`;
      })}</div>`
    )}</div>`;
  }

  function keyboard(showLayer = activeLayer, withOverlay = false) {
    const currentLayout = layout();
    const currentGeo = geometry();
    const custom = getPrefs().custom;
    const rows = physicalRows({ ...currentLayout, shape: currentGeo });
    return html`<div class="keyboard-scroll"><div class="keyboard-stage ${withOverlay ? 'with-hands' : ''}"><div class="keyboard ${currentGeo}" aria-label="Teclado visual: ${currentLayout.name} (${showLayer})">${rows.map(
      row => html`<div class="key-row">${row.map(c => {
        const txt = c === 'ISOEnterTop' ? '↵' : label(c, currentLayout, custom, showLayer);
        const dead = isDeadKey(c, currentLayout);
        const codeAttr = c === 'ISOEnterTop' ? 'Enter' : c;
        const cls = [
          'key',
          `finger-${finger(c)}`,
          c === 'Space' ? 'space' : '',
          !c.startsWith('Key') && !c.startsWith('Digit') ? 'utility' : '',
          c === 'ISOEnterTop' ? 'iso-enter-top' : '',
          ['KeyF', 'KeyJ'].includes(c) ? 'anchor' : '',
          dead ? 'dead-key' : ''
        ]
          .filter(Boolean)
          .join(' ');
        return html`<div aria-hidden="true" data-code="${codeAttr}" class="${cls}" title="${dead ? 'Tecla muerta (acento/diacrítico)' : ''}">${txt}</div>`;
      })}</div>`
    )}</div>${withOverlay ? html`<div id="hands-wrapper" class="hands-overlay" aria-hidden="true"></div>` : ''}</div></div>`;
  }

  function updateHandsOverlay(stroke) {
    const container = document.getElementById('hands-wrapper');
    const board = document.querySelector('.keyboard-stage .keyboard');
    if (!container || !board) return;
    if (!getPrefs().showHands) {
      renderHtml(container, '');
      return;
    }
    let svg = container.querySelector('#hand-both');
    if (!svg) {
      if (!handsSvgDoc) {
        fetchHandsSvg().then(hands => {
          if (hands && container.isConnected) updateHandsOverlay(stroke);
        });
        return;
      }
      renderHtml(container, '');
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
    const currentLayout = layout();
    const custom = getPrefs().custom;
    const stroke = resolveExpectedStroke(nextChar, currentLayout, custom, isComposing);
    const targetLayer = stroke.shift ? 'shift' : stroke.altgr ? 'altgr' : 'base';
    document.querySelectorAll('.keyboard-stage .key[data-code]').forEach(el => {
      const c = el.dataset.code;
      if (c && c !== 'Enter') el.textContent = label(c, currentLayout, custom, targetLayer);
    });
    if (stroke.code) document.querySelector(`.keyboard-stage [data-code="${stroke.code}"]`)?.classList.add('next');
    if (stroke.shiftKey) document.querySelector(`.keyboard-stage [data-code="${stroke.shiftKey}"]`)?.classList.add('mod-next');
    if (withHands) requestAnimationFrame(() => updateHandsOverlay(stroke));
    return stroke;
  }

  function modelHint() {
    const m = catalogModels.find(x => x.brand === brand);
    if (!m) {
      return html`<div class="model-note">
        <b>¿No sabes el modelo exacto? No hace falta.</b>
        <p>Compara la tecla Enter (alta ISO vs horizontal ANSI) y fíjate si tienes la Ñ. Si algún símbolo difiere, usa «Corregir una tecla» abajo.</p>
      </div>`;
    }
    return html`<div class="model-note">
      <b>Ficha orientativa · ${m.family}</b>
      <p><b>Formato:</b> ${m.form} · <b>Estado:</b> ${m.verification}</p>
      <p>${m.notes}</p>
      <div class="model-chips">
        <span>Geometrías: ${m.geometries.map(g => g.toUpperCase()).join(' / ')}</span>
        <span>Mapas: ${m.layouts.map(id => layouts.find(l => l.id === id)?.name || id).join(', ')}</span>
      </div>
    </div>`;
  }

  function layoutCard(l) {
    const isSel = layout().id === l.id;
    return html`<button type="button" class="layout-card ${isSel ? 'selected' : ''}" data-layout="${l.id}" aria-pressed="${String(isSel)}">
      ${miniKeyboard(l)}
      <b>${l.name}</b>
      <small>${l.tag}</small>
      <span class="selection-mark">${isSel ? '✓' : '○'}</span>
    </button>`;
  }

  function renderSection() {
    const prefs = getPrefs();
    return html`<section class="card catalog" id="settings-keyboard">
      <div class="section-top">
        <div>
          <span class="eyebrow">MI TECLADO · AJUSTE OPCIONAL</span>
          <h2>Distribución y forma física</h2>
        </div>
        <span class="tag">${layout().name} · ${geometry().toUpperCase()}</span>
      </div>
      <p class="microcopy">Detectamos un teclado por defecto según tu idioma para que practiques al instante. Si alguna tecla difiere de tu teclado físico, cámbiala aquí.</p>
      <div class="preset-grid">
        ${POPULAR_PRESETS.map(p => {
          const l = layouts.find(x => x.id === p.layout) || layouts[0];
          const isSel = prefs.layout === p.layout && geometry() === p.geometry;
          return html`<button type="button" class="layout-card preset-card ${isSel ? 'selected' : ''}" data-preset-layout="${p.layout}" data-preset-geo="${p.geometry}" aria-pressed="${String(isSel)}">
            ${miniKeyboard(l, p.geometry)}
            <b>${p.title}</b>
            <small>${p.subtitle}</small>
            <span class="selection-mark">${isSel ? '✓ Seleccionado' : 'Elegir'}</span>
          </button>`;
        })}
      </div>
      <details id="more-layouts">
        <summary>Más distribuciones (Dvorak, Colemak, Francés, Alemán, Portugués…) y guía por marca <span>↓</span></summary>
        <div class="catalog-details">
          <label for="brand">Referencia rápida por marca</label>
          <select id="brand">${brands.map(x => html`<option value="${x}" ${raw(x === brand ? 'selected' : '')}>${x}</option>`)}</select>
          <div id="model-hint">${modelHint()}</div>
          <label for="layout-search">Buscar distribución</label>
          <input id="layout-search" type="search" placeholder="ej: España, US, Colemak, Dvorak…">
          <div class="layout-grid" id="all-layouts">${layouts.map(l => layoutCard(l))}</div>
        </div>
      </details>
    </section>
    <section class="card calibration">
      <div class="section-top">
        <div>
          <span class="eyebrow">PRUEBA EN VIVO Y CALIBRACIÓN</span>
          <h2>Comprueba tus teclas</h2>
        </div>
        <div class="layer-tabs" role="group" aria-label="Capa del teclado">
          ${[
            ['base', 'Normal'],
            ['shift', '⇧ Shift'],
            ['altgr', 'AltGr / ⌥']
          ].map(
            ([id, name]) =>
              html`<button type="button" class="button ${activeLayer === id ? 'dark' : ''}" data-layer="${id}">${name}</button>`
          )}
        </div>
      </div>
      <div class="geometry-row">
        <div class="geometry-picker">
          <label for="geometry">Forma de la tecla Enter:</label>
          <select id="geometry">
            <option value="iso" ${raw(geometry() === 'iso' ? 'selected' : '')}>ISO · Enter alto + tecla &lt; &gt; a la izquierda</option>
            <option value="ansi" ${raw(geometry() === 'ansi' ? 'selected' : '')}>ANSI · Enter horizontal de una fila</option>
          </select>
        </div>
        <span id="key-tester-badge" class="key-tester-badge">Pulsa cualquier tecla para probarla</span>
      </div>
      ${keyboard(activeLayer, false)}
      <div class="calibration-actions">
        <button type="button" class="button" data-action="calibrate">${calibrating ? 'Terminar calibración (Esc)' : 'Corregir una tecla'}</button>
        <button type="button" class="button" data-action="detect">Detectar del navegador</button>
        <button type="button" class="text-button" data-action="clear-custom">Restablecer símbolos</button>
        <button type="button" class="button dark" data-action="confirm-keyboard">Volver a practicar ↗</button>
      </div>
      <p class="microcopy" id="calibration-status" aria-live="polite">${
        calibrating
          ? `Calibración activa (${activeLayer}): pulsa en tu teclado físico la tecla que quieres reasignar. Pulsa Escape al terminar.`
          : 'Todas las teclas se iluminan al pulsarlas. Si algún símbolo no coincide con tu teclado real, usa «Corregir una tecla».'
      }</p>
    </section>`;
  }

  function mount() {
    $('#brand')?.addEventListener('change', e => {
      brand = e.target.value;
      renderHtml('#model-hint', modelHint());
    });
    $('#geometry')?.addEventListener('change', async e => {
      setPrefs({ geometry: e.target.value });
      try {
        await savePrefs();
        rerender();
        notify('Forma física actualizada.', 'ok');
      } catch (err) {
        notify(err.message, 'error');
      }
    });
    $('#layout-search')?.addEventListener('input', e => {
      const q = e.target.value.toLowerCase();
      const filtered = layouts.filter(l => (l.name + ' ' + l.tag).toLowerCase().includes(q));
      renderHtml('#all-layouts', html`${filtered.map(layoutCard)}`);
    });
  }

  async function handleAction(b) {
    if (b.dataset.presetLayout) {
      setPrefs({ layout: b.dataset.presetLayout, geometry: b.dataset.presetGeo, keyboardChosen: true, tutorialDone: true });
      calibrating = false;
      await savePrefs();
      rerender();
      notify('Teclado actualizado.', 'ok');
      return true;
    }
    if (b.dataset.layout) {
      const chosen = layouts.find(x => x.id === b.dataset.layout) || layouts[0];
      setPrefs({ layout: chosen.id, geometry: chosen.shape, keyboardChosen: true, tutorialDone: true });
      calibrating = false;
      await savePrefs();
      rerender();
      notify('Distribución cambiada. Prueba las teclas abajo.', 'ok');
      return true;
    }
    if (b.dataset.layer) {
      activeLayer = b.dataset.layer;
      rerender();
      return true;
    }
    switch (b.dataset.action) {
      case 'confirm-keyboard':
        setPrefs({ keyboardChosen: true, tutorialDone: true });
        calibrating = false;
        await savePrefs();
        if (onDone) onDone();
        return true;
      case 'calibrate':
        if (calibrating) await savePrefs();
        calibrating = !calibrating;
        rerender();
        return true;
      case 'clear-custom':
        setPrefs({ custom: {} });
        await savePrefs();
        rerender();
        notify('Símbolos personalizados restablecidos.', 'ok');
        return true;
      case 'detect':
        if (!navigator.keyboard?.getLayoutMap) {
          notify('Tu navegador no expone el mapa automático. Usa «Corregir una tecla».', 'warn');
          return true;
        }
        try {
          const map = await navigator.keyboard.getLayoutMap();
          const current = cleanCustomMap(getPrefs().custom);
          const merged = {
            ...current,
            ...Object.fromEntries([...map].filter(([c, v]) => codes.flat().includes(c) && v.length <= 8))
          };
          setPrefs({ custom: merged });
          await savePrefs();
          rerender();
          notify('Mapa leído desde el navegador.', 'ok');
        } catch {
          notify('No se pudo leer el mapa automático. Usa «Corregir una tecla».', 'warn');
        }
        return true;
      default:
        return false;
    }
  }

  async function handleKey(e) {
    const tester = $('#key-tester-badge');
    if (tester && e.code) {
      const fIdx = finger(e.code);
      const disp = e.key === ' ' ? 'Espacio' : e.key;
      tester.textContent = `Tecla: ${e.code} → "${disp}" (${fingerNames[fIdx] || 'Tecla auxiliar'})`;
    }
    if (!calibrating) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      calibrating = false;
      try {
        await savePrefs();
        rerender();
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
      setPrefs({ custom: { ...cleanCustomMap(getPrefs().custom), [k]: e.key } });
      document.querySelectorAll(`[data-code="${e.code}"]`).forEach(x => {
        x.textContent = e.key;
      });
      const st = $('#calibration-status');
      if (st) st.textContent = `Registrada (${activeLayer}): ${e.code} → ${e.key === ' ' ? 'espacio' : e.key}. Pulsa Escape para guardar.`;
    }
  }

  return {
    layout,
    geometry,
    fetchHandsSvg,
    keyboard,
    miniKeyboard,
    updateHandsOverlay,
    syncKeyboardVisuals,
    renderSection,
    mount,
    handleAction,
    handleKey,
    stopCalibrating: async () => {
      if (calibrating) {
        calibrating = false;
        await savePrefs();
      }
    }
  };
}
