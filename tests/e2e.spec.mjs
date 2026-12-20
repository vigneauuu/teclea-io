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
    await page.goto('/?sala=ABC234');
    await expect(page.locator('.mobile-hero-card h1')).toContainText('Para practicar necesitas un computador con teclado');
    await expect(page.locator('.mobile-invite-code')).toHaveText('ABC234');
    await expect(page.locator('.mobile-touch-kb')).toBeVisible();

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow).toBe(false);
  } finally {
    await mobileCtx.close();
  }
});
