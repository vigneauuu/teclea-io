import { test, expect } from '@playwright/test';

async function registerUser(page, username, password) {
  await page.goto('/');
  await expect(page.locator('#gate-form')).toBeVisible();
  await page.locator('[data-auth="register"]').click();
  await page.locator('#username').fill(username);
  await page.locator('#password').fill(password);
  await page.locator('#gate-form button[type="submit"]').click();
  await expect(page.locator('.home-hero-card')).toBeVisible();
}

async function typeIntoInput(page, selector, text, delayMs = 20) {
  await page.locator(selector).focus();
  for (const ch of text) {
    await page.keyboard.insertText(ch);
    if (delayMs > 0) await page.waitForTimeout(delayMs);
  }
}

test('flujo completo: fuentes locales, registro, tema oscuro y completar clase 1', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');

  // Verifica que las tipografías autoalojadas (woff2) se cargan desde el mismo origen
  const loadedFonts = await page.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family);
  });
  expect(loadedFonts.some(f => f.includes('Inter'))).toBeTruthy();

  // Validación cliente de contraseña corta (< 8 caracteres)
  await page.locator('[data-auth="register"]').click();
  await page.locator('#username').fill('ana_e2e');
  await page.locator('#password').fill('1234');
  await page.locator('#gate-form button[type="submit"]').click();
  await expect(page.locator('#auth-error')).toContainText('8');

  // Registro válido y aparición del código de recuperación
  await page.locator('#password').fill('ClaveSegura2026!');
  await page.locator('#gate-form button[type="submit"]').click();
  await expect(page.locator('.home-hero-card')).toBeVisible();
  await expect(page.locator('.recovery-code-box')).toHaveText(/^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
  await page.locator('[data-home-recovery="dismiss"]').click();
  await expect(page.locator('.recovery-code-box')).toHaveCount(0);

  // Botón de tema oscuro con etiqueta visible y cambio real de atributo data-theme
  const themeBtn = page.locator('.theme-btn');
  await expect(themeBtn).toContainText('Oscuro');
  await themeBtn.click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(themeBtn).toContainText('Claro');
  await themeBtn.click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

  // Franja inferior de Inicio con acceso a test rápido de 15 s
  await expect(page.locator('.home-recent-strip')).toBeVisible();
  await expect(page.locator('[data-action="quick-speed-15s"]')).toBeVisible();

  // Entrar a Clase 1 y completarla escribiendo el texto real
  await page.locator('[data-action="enter-typing"]').click();
  await expect(page.locator('#target')).toBeVisible();
  const lessonText = (await page.locator('#target').textContent()) || '';
  expect(lessonText.length).toBeGreaterThan(10);

  await typeIntoInput(page, '#typing-input', lessonText, 12);

  await expect(page.locator('#result')).toBeVisible();
  await expect(page.locator('#result')).toContainText('¡Clase aprobada!');
  await expect(page.locator('#result .speed-chart-svg')).toBeVisible();
  await expect(page.locator('#result [data-action="next"]')).toBeVisible();

  // Volver a Inicio: debe mostrar avance a clase 2 y "Tu última sesión"
  await page.locator('a.logo').click();
  await expect(page.locator('.home-hero-card h1')).toContainText('Continuar clase 2');
  await expect(page.locator('.home-course-progress')).toContainText('1 de 18 clases');
  await expect(page.locator('.home-recent-strip')).toContainText('TU ÚLTIMA SESIÓN');
});

test('duelo 1v1 sincronizado entre dos navegadores independientes', async ({ browser }) => {
  const ctxA = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const ctxB = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const pageA = await ctxA.newPage();
  const pageB = await ctxB.newPage();

  try {
    await registerUser(pageA, 'duelo_alfa', 'ClaveSegura2026!');
    await registerUser(pageB, 'duelo_beta', 'ClaveSegura2026!');

    // Jugador A crea la sala
    await pageA.locator('.mini-nav [data-view="online"]').click();
    await pageA.locator('[data-online="create"]').click();
    const roomCode = (await pageA.locator('.room-code-box strong').innerText()).trim();
    expect(roomCode).toMatch(/^[A-Z2-9]{6}$/);

    // Jugador B se une con el código
    await pageB.locator('.mini-nav [data-view="online"]').click();
    await pageB.locator('#room-code').fill(roomCode);
    await pageB.locator('#join-form button[type="submit"]').click();

    await expect(pageA.locator('#racers .racer')).toHaveCount(2);
    await expect(pageA.locator('#race-zone.is-locked')).toHaveCSS('opacity', '1');
    await expect(pageB.locator('#racers .racer')).toHaveCount(2);

    // Ambos marcan "Estoy listo"
    await pageA.locator('#ready').click();
    await pageB.locator('#ready').click();

    // Espera fin de la cuenta regresiva sincronizada por el servidor
    await expect(pageA.locator('#race-zone')).not.toHaveClass(/is-locked/, { timeout: 15_000 });
    await expect(pageB.locator('#race-zone')).not.toHaveClass(/is-locked/, { timeout: 15_000 });

    const duelText = (await pageA.locator('#race-text').textContent()) || '';
    expect(duelText.length).toBeGreaterThan(20);

    // Jugador B escribe un tramo inicial y Jugador A completa toda la carrera
    await typeIntoInput(pageB, '#race-input', duelText.slice(0, 12), 42);
    await typeIntoInput(pageA, '#race-input', duelText, 42);

    // Ambos navegadores deben reflejar el resultado oficial del servidor
    await expect(pageA.locator('#race-result')).toBeVisible({ timeout: 15_000 });
    await expect(pageA.locator('#race-result')).toContainText('¡Victoria!');
    await expect(pageB.locator('#race-result')).toBeVisible({ timeout: 15_000 });
    await expect(pageB.locator('#race-result')).toContainText('Buena carrera.');
  } finally {
    await ctxA.close();
    await ctxB.close();
  }
});

test('móvil táctil con enlace de duelo (?sala=ABC234) muestra aviso amable sin desborde', async ({ browser }) => {
  const mobileCtx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true
  });
  const page = await mobileCtx.newPage();

  try {
    const handsRequests = [];
    page.on('request', req => {
      if (new URL(req.url()).pathname === '/hands.svg') handsRequests.push(req.url());
    });
    await page.goto('/?sala=ABC234');
    await expect(page.locator('.mobile-hero-card h1')).toContainText('Para practicar necesitas un teclado físico');
    await expect(page.locator('.mobile-invite-code')).toHaveText('ABC234');
    const demo = page.getByRole('region', { name: 'Explora qué dedo usa cada tecla' });
    await expect(demo).toBeVisible();
    await expect(page.locator('.mobile-invite-card ~ .mobile-actions')).toBeVisible();
    expect(await page.locator('.mobile-invite-code').evaluate(el =>
      el.getBoundingClientRect().bottom < document.querySelector('#mobile-guide').getBoundingClientRect().top
    )).toBe(true);
    await expect(page.locator('.cursor, #mobile-demo-target, #demo-input, textarea')).toHaveCount(0);
    await expect(page.getByText('teclea a tu ritmo')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Copiar enlace para abrir en PC' })).toBeVisible();
    await expect(demo.getByRole('button')).toHaveCount(28);
    for (const [key, digit, name] of [['E', '2', 'Medio izquierdo'], ['Ñ', '8', 'Meñique derecho'], ['Espacio', '4', 'Cualquiera de los pulgares']]) {
      const button = demo.getByRole('button', { name: key, exact: true });
      await button.tap();
      await expect(button).toHaveAttribute('aria-pressed', 'true');
      await expect(demo.locator('#mobile-demo-tip')).toHaveText(name);
      await expect(demo.locator(`[data-digit="${digit}"].active`)).toHaveCount(digit === '4' ? 2 : 1);
    }
    expect(await demo.getByRole('button').evaluateAll(keys =>
      keys.every(k => k.offsetWidth >= 44 && k.offsetHeight >= 44)
    )).toBe(true);

    const theme = page.locator('[data-mobile-action="toggle-theme"]');
    await expect(theme).toHaveAccessibleName('Oscuro');
    await theme.tap();
    await expect(theme).toHaveAccessibleName('Claro');
    await expect(theme).toBeFocused();
    await expect(page.locator('.mobile-invite-code')).toHaveText('ABC234');
    await expect(demo.locator('[data-touch-key=" "]')).toHaveAttribute('aria-pressed', 'true');
    expect(handsRequests).toHaveLength(0);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow).toBe(false);
    await page.getByRole('button', { name: /Tengo un teclado físico conectado/ }).tap();
    await expect(page.locator('.mobile-shell')).toHaveCount(0);
    await expect(page.locator('#demo-target .cursor')).toHaveCount(1);
    await expect.poll(() => handsRequests.length).toBe(1);
  } finally {
    await mobileCtx.close();
  }
});

test('con sesión iniciada, el teclado físico abre la sala invitada una sola vez', async ({ browser, page }) => {
  await registerUser(page, 'anfitrion_movil', 'ClaveSegura2026!');
  await page.locator('.mini-nav [data-view="online"]').click();
  await page.locator('[data-online="create"]').click();
  const code = (await page.locator('.room-code-box strong').innerText()).trim();

  const visitor = await browser.newPage();
  try {
    await registerUser(visitor, 'visita_movil', 'ClaveSegura2026!');
    const mobile = await browser.newPage({
      isMobile: true, hasTouch: true, viewport: { width: 390, height: 844 },
      storageState: await visitor.context().storageState()
    });
    try {
      await mobile.addInitScript(() => sessionStorage.setItem('teclea-room', 'OLD234'));
      const attempts = [];
      mobile.on('request', req => {
        if (req.url().endsWith('/api/duels/join')) attempts.push(req.postDataJSON().code);
      });
      await mobile.goto('/?sala=' + code);
      await expect(mobile.locator('.mobile-invite-code')).toHaveText(code);
      expect(attempts).toHaveLength(0);
      await mobile.locator('[data-mobile-action="continue-anyway"]').tap();
      await expect(mobile.locator('.room-code-box strong')).toHaveText(code);
      await expect(page.locator('#racers .racer')).toHaveCount(2);
      expect(attempts).toEqual([code]);
    } finally {
      await mobile.close();
    }
  } finally {
    await visitor.close();
  }
});

test('si falla el SVG de las manos, la práctica continúa sin repetir la descarga', async ({ page }) => {
  let requests = 0;
  await page.route('**/hands.svg', route => {
    requests++;
    return route.abort();
  });
  await page.goto('/');
  await page.locator('[data-action="enter-guest"]').click();
  await page.locator('[data-action="enter-typing"]').click();
  const first = await page.locator('#target .cursor').innerText();
  await typeIntoInput(page, '#typing-input', first);
  await expect(page.locator('#target .typed')).toHaveText(first);
  expect(requests).toBe(1);
});

test('el escritorio conserva la práctica con cursor y responde al teclado', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.mobile-shell')).toHaveCount(0);
  const target = page.locator('#demo-target');
  const first = await target.locator('.cursor').innerText();
  await page.locator('#demo-zone').click();
  await page.keyboard.type(first);
  await expect(target.locator('.typed')).toHaveText(first);
  await expect(target.locator('.cursor')).toHaveCount(1);
});

test('contraste WCAG AA en 5 elementos clave en tema claro y oscuro', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });

  async function measureContrast(selector, { pseudo = null, prop = 'color' } = {}) {
    return page.evaluate(
      ({ sel, ps, pr }) => {
        function parseRgba(str) {
          const m = str && str.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
          if (!m) return null;
          return { r: Number(m[1]), g: Number(m[2]), b: Number(m[3]), a: m[4] === undefined ? 1 : Number(m[4]) };
        }
        function composite(fg, bg) {
          const a = fg.a;
          return {
            r: Math.round(fg.r * a + bg.r * (1 - a)),
            g: Math.round(fg.g * a + bg.g * (1 - a)),
            b: Math.round(fg.b * a + bg.b * (1 - a)),
            a: 1
          };
        }
        function effectiveLayers(el) {
          const chain = [];
          let cur = el;
          while (cur && cur.nodeType === 1) {
            const st = getComputedStyle(cur);
            chain.push({
              bg: parseRgba(st.backgroundColor),
              opacity: Number(st.opacity ?? 1)
            });
            cur = cur.parentElement;
          }
          let bg = { r: 255, g: 255, b: 255, a: 1 };
          for (let i = chain.length - 1; i >= 0; i--) {
            const { bg: layerBg, opacity } = chain[i];
            if (layerBg && layerBg.a > 0) {
              bg = composite({ ...layerBg, a: layerBg.a * opacity }, bg);
            }
          }
          const totalOpacity = chain.reduce((acc, item) => acc * item.opacity, 1);
          return { bg, totalOpacity };
        }
        function lum(c) {
          const toLin = v => {
            const s = v / 255;
            return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
          };
          return 0.2126 * toLin(c.r) + 0.7152 * toLin(c.g) + 0.0722 * toLin(c.b);
        }
        const el = document.querySelector(sel);
        if (!el) throw new Error(`Elemento no encontrado: ${sel}`);
        const cs = getComputedStyle(el, ps);
        const rawFg = parseRgba(cs[pr]);
        const pseudoOpacity = ps ? Number(cs.opacity ?? 1) : 1;
        const { bg, totalOpacity } = effectiveLayers(el);
        const fgAlpha = (rawFg ? rawFg.a : 1) * totalOpacity * pseudoOpacity;
        const fg = rawFg ? composite({ ...rawFg, a: fgAlpha }, bg) : null;
        const l1 = lum(fg);
        const l2 = lum(bg);
        const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
        return { ratio, fg: cs[pr], bg: `rgb(${bg.r}, ${bg.g}, ${bg.b})` };
      },
      { sel: selector, ps: pseudo, pr: prop }
    );
  }

  for (const theme of ['light', 'dark']) {
    // 1. Portada: placeholder, borde de input y mensaje de error
    await page.goto('/');
    await expect(page.locator('#gate-form')).toBeVisible();
    const currentTheme = await page.locator('html').getAttribute('data-theme');
    if (currentTheme !== theme) {
      await page.locator('[data-auth-action="toggle-theme"]').click();
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    }

    await page.locator('[data-auth="register"]').click();
    await page.locator('#username').fill('ana_aa');
    await page.locator('#password').fill('1234');
    await page.locator('#gate-form button[type="submit"]').click();
    await expect(page.locator('#auth-error')).toContainText('8');

    const placeholderContrast = await measureContrast('#username', { pseudo: '::placeholder' });
    expect(placeholderContrast.ratio, `placeholder (${theme})`).toBeGreaterThanOrEqual(4.5);

    const errorContrast = await measureContrast('#auth-error');
    expect(errorContrast.ratio, `mensaje de error (${theme})`).toBeGreaterThanOrEqual(4.5);

    const inputBorderContrast = await measureContrast('#username', { prop: 'borderTopColor' });
    expect(inputBorderContrast.ratio, `borde input (${theme})`).toBeGreaterThanOrEqual(3.0);

    // 2. Inicio (modo invitado): subtítulo del hero y etiquetas de tarjetas
    await page.locator('[data-action="enter-guest"]').click();
    await expect(page.locator('.home-hero-sub')).toBeVisible();

    const heroSubContrast = await measureContrast('.home-hero-sub');
    expect(heroSubContrast.ratio, `subtítulo hero (${theme})`).toBeGreaterThanOrEqual(4.5);

    const cardTagContrast = await measureContrast('.hub-tag');
    expect(cardTagContrast.ratio, `etiqueta tarjeta (${theme})`).toBeGreaterThanOrEqual(4.5);

    const logoDot = await measureContrast('.logo-dot');
    expect(logoDot.ratio, `punto del logo (${theme})`).toBeGreaterThanOrEqual(4.5);
    await page.locator('.mini-link-accent').hover();
    await page.locator('.mini-link-accent').evaluate(el => Promise.all(el.getAnimations().map(a => a.finished)));
    await expect.poll(async () => (await measureContrast('.mini-link-accent')).ratio,
      { message: `crear cuenta con el puntero encima (${theme})` }).toBeGreaterThanOrEqual(4.5);

    // 3. Aprender: texto de teclas del teclado visual y nodo de clase deshabilitado
    await page.locator('[data-action="enter-typing"]').click();
    await expect(page.locator('.keyboard .key[data-code="KeyA"]')).toBeVisible();

    const keyContrast = await measureContrast('.keyboard .key[data-code="KeyA"]');
    expect(keyContrast.ratio, `texto de tecla (${theme})`).toBeGreaterThanOrEqual(4.5);

    await page.locator('#typing-input').focus();
    await expect.poll(async () => (await measureContrast('.typing-zone', { prop: 'borderTopColor' })).ratio,
      { message: `borde de foco de práctica (${theme})` }).toBeGreaterThanOrEqual(3);

    const disabledNodeContrast = await measureContrast('.level-node:disabled');
    expect(disabledNodeContrast.ratio, `nodo deshabilitado (${theme})`).toBeGreaterThanOrEqual(4.5);

    // Limpia modo invitado para la siguiente iteración de tema
    await page.evaluate(() => sessionStorage.clear());
  }
});
