import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('apoyo de señas en sala amplia glosas, expresiones, pausa, velocidad y selección manual', async ({ page, context }) => {
  await context.routeWebSocket('**/v1/tiempo-real?*', (socket) => socket.close());
  await page.clock.setFixedTime(new Date('2026-12-06T14:34:00Z'));

  await page.goto('/login');
  await page.locator('#login-user').fill('MSP-130982');
  await page.locator('#login-pass').fill('salud2026');
  await page.locator('#login-form button[type="submit"]').click();
  await expect(page).toHaveURL(/\/profesional$/);

  await page.goto('/profesional/consulta?cita=apt-demo-nino-1');
  await page.locator('#btn-enter-room').click();
  await expect(page.locator('#room-mode-badge')).toContainText('Modo local');
  await expect(page.locator('#signs-panel')).toBeVisible();

  await page.locator('#speak-input').fill('Buenos días, tome la pastilla y descanse.');
  await page.locator('#speak-form button[type="submit"]').click();

  await expect(page.locator('#sign-strip')).toContainText('BUENOS-DÍAS');
  await expect(page.locator('#sign-strip')).toContainText('PASTILLA');
  await expect(page.locator('#sign-strip')).toContainText('DESCANSAR');
  await expect(page.locator('#sign-avatar')).toHaveAttribute('data-pose', 'hola');

  const pauseBtn = page.locator('#btn-pause-signs');
  await expect(pauseBtn).toBeEnabled();
  await pauseBtn.click();
  await expect(pauseBtn).toHaveAttribute('aria-pressed', 'true');
  await expect(pauseBtn).toContainText('Continuar');
  await pauseBtn.click();
  await expect(pauseBtn).toHaveAttribute('aria-pressed', 'false');

  await page.locator('#sign-speed').selectOption('0.7');
  await expect(page.locator('#sign-speed')).toHaveValue('0.7');

  await page.locator('#sign-strip [data-gloss-index="2"]').click();
  await expect(page.locator('#sign-strip li[data-i="2"]')).toHaveClass(/active/);
  await expect(page.locator('#sign-current')).toContainText('PASTILLA');
  await expect(page.locator('#sign-avatar')).toHaveAttribute('data-pose', 'tomar');

  await page.locator('#speak-input').fill('¿Entiende las indicaciones?');
  await page.locator('#speak-form button[type="submit"]').click();
  await expect(page.locator('#sign-avatar')).toHaveAttribute('data-expression', 'cerrada');
  await expect(page.locator('#sign-avatar')).toHaveAttribute('data-pose', 'entender');

  await page.locator('#speak-input').fill('Si tiene dificultad para respirar, acuda a urgencias de inmediato.');
  await page.locator('#speak-form button[type="submit"]').click();
  await expect(page.locator('#sign-strip')).toContainText('RESPIRAR DIFÍCIL');
  await expect(page.locator('#sign-strip')).toContainText('URGENCIA');
  await expect(page.locator('#sign-avatar')).toHaveAttribute('data-expression', 'alerta');

  await page.locator('#a11y-toggle-btn').click();
  await page.locator('[data-contrast-mode="high"]').click();
  await page.locator('#a11y-close-btn').click();
  const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
  expect(axe.violations).toEqual([]);
});

test('auditoría WCAG AAA de formularios, aria-required y controles F6', async ({ page, context }) => {
  await context.addInitScript(() => {
    class RecognitionMock {
      lang = '';
      onresult: ((e: unknown) => void) | null = null;
      onerror: ((e: unknown) => void) | null = null;
      onend: (() => void) | null = null;
      start() { (window as any).__mockRec = this; }
      stop() { this.onend?.(); }
    }
    (window as any).SpeechRecognition = RecognitionMock;
  });

  // 1. Rutas públicas: / y /login
  for (const path of ['/', '/login']) {
    await page.goto(path);
    const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa', 'wcag2aaa']).analyze();
    expect(axe.violations, `Violaciones en ${path}`).toEqual([]);
    expect(axe.incomplete.filter((i) => i.nodes.some((n) => n.target.includes('.alba-fab-icon')))).toEqual([]);
  }

  // 2. FORM-01 (/paciente/registro): aria-required + Limpiar formulario + AAA
  await page.goto('/paciente/registro');
  for (const id of ['reg-name', 'reg-cedula', 'reg-birth', 'reg-phone', 'reg-connectivity', 'reg-password', 'reg-password-confirm', 'reg-consent']) {
    await expect(page.locator(`#${id}`)).toHaveAttribute('aria-required', 'true');
  }
  await expect(page.locator('#reg-connectivity')).toHaveAttribute('aria-describedby', 'reg-connectivity-hint');
  await page.locator('#reg-name').fill('Texto Temporal');
  await page.locator('#btn-clear-reg').click();
  await expect(page.locator('#reg-name')).toHaveValue('');
  const axeReg = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa', 'wcag2aaa']).analyze();
  expect(axeReg.violations).toEqual([]);

  // 3. Sesión de Mateo (paciente con apoyos auditivos) para FORM-02 y FORM-03
  await page.clock.setFixedTime(new Date('2026-12-06T14:34:00Z'));
  await page.goto('/login');
  await page.locator('#login-user').fill('9900000001');
  await page.locator('#login-pass').fill('salud2026');
  await page.locator('#login-form button[type="submit"]').click();
  await expect(page).toHaveURL(/\/paciente$/);

  await page.goto('/paciente/reservar');
  for (const sel of ['#book-prof', '#book-dates', '#book-slots', '#book-reason']) {
    await expect(page.locator(sel)).toHaveAttribute('aria-required', 'true');
  }
  await page.locator('#book-reason').fill('Molestia temporal');
  await page.locator('#book-clear').click();
  await expect(page.locator('#book-reason')).toHaveValue('');
  const axeBook = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa', 'wcag2aaa']).analyze();
  expect(axeBook.violations).toEqual([]);

  await page.goto('/paciente/preguntas');
  await expect(page.locator('#q-apt')).toHaveAttribute('aria-required', 'true');
  await expect(page.locator('#q-form [role="radiogroup"]')).toHaveAttribute('aria-required', 'true');
  await expect(page.locator('#q-text')).toHaveAttribute('aria-required', 'true');

  // Toggle de dictado por voz
  await page.locator('#q-mode-voz').check();
  await page.locator('#q-dictate').click();
  await expect(page.locator('#q-dictate')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#q-dictate-status')).toContainText('Escuchando');
  await page.evaluate(() => (window as any).__mockRec.onresult({ results: [[{ transcript: 'pregunta dictada de prueba' }]] }));
  await expect(page.locator('#q-text')).toHaveValue('pregunta dictada de prueba');
  await page.locator('#q-dictate').click();
  await expect(page.locator('#q-dictate')).toHaveAttribute('aria-pressed', 'false');

  // Guardar y eliminar conservando foco
  await page.locator('#q-form button[type="submit"]').click();
  await expect(page.locator('#q-list')).toContainText('pregunta dictada de prueba');
  await page.locator('#q-list [data-del]').first().click();
  await expect(page.locator('#t-list')).toBeFocused();

  // Modo señas activo: track de subtítulos + 0 violaciones AAA + 0 incomplete video-caption
  await page.locator('#q-mode-senas').check();
  await expect(page.locator('#q-sign-video track[kind="captions"]')).toBeAttached();
  const axeQ = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa', 'wcag2aaa']).analyze();
  expect(axeQ.violations).toEqual([]);
  expect(axeQ.incomplete.filter((i) => i.id === 'video-caption')).toEqual([]);
});
