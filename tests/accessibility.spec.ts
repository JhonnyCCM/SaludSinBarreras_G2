import { test, expect } from '@playwright/test';
import { seedLegacyFixture } from './fixtures/legacy';

test.beforeEach(async ({ page }) => { await seedLegacyFixture(page); });

test('inicio de sesión aplica apoyos del paciente y cambio de rol los restablece', async ({ page }) => {
  await page.goto('/login');
  await page.locator('#login-user').fill('1308745123');
  await page.locator('#login-pass').fill('salud2026');
  await page.locator('#login-form button[type="submit"]').click();
  await expect(page).toHaveURL(/\/paciente$/);
  await expect(page.locator('html')).toHaveAttribute('data-contrast', 'high');
  await page.locator('#logout-btn').click();
  await page.goto('/login');
  await page.locator('#login-user').fill('MSP-130982');
  await page.locator('#login-pass').fill('salud2026');
  await page.locator('#login-form button[type="submit"]').click();
  await expect(page).toHaveURL(/\/profesional$/);
  await expect(page.locator('html')).toHaveAttribute('data-contrast', 'standard');
});

test('reserva de cita con revisión y aparición en el panel', async ({ page }) => {
  await page.goto('/login');
  await page.locator('#login-user').fill('1314567890');
  await page.locator('#login-pass').fill('salud2026');
  await page.locator('#login-form button[type="submit"]').click();
  await page.goto('/paciente/reservar');
  await page.locator('[name="book-date"]').last().check();
  await page.locator('[name="book-slot"]').first().check();
  await page.locator('#book-reason').fill('Consulta de prueba del recorrido accesible');
  await page.locator('#book-form button[type="submit"]').click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.locator('[data-review="ok"]').click();
  await expect(page.locator('#book-done')).toBeVisible();
  await expect(page.locator('#book-done-msg')).toContainText('Cita reservada');
});

test('borrador IA revisado y firmado por profesional', async ({ page }) => {
  await page.goto('/login');
  await page.locator('#login-user').fill('MSP-130982');
  await page.locator('#login-pass').fill('salud2026');
  await page.locator('#login-form button[type="submit"]').click();
  await page.goto('/profesional/resumen?cita=apt-000');
  await page.locator('#sum-notes').fill('Beber agua. Descansar. Control en siete días. Consultar si presenta fiebre persistente.');
  await page.locator('#gen-form button[type="submit"]').click();
  await expect(page.locator('#review')).toBeVisible({ timeout: 15000 });
  await page.locator('#ed-summary').fill('Beber agua y descansar. Acudir al control indicado.');
  await page.locator('#ed-warn').fill('Consultar si presenta fiebre persistente.');
  await page.locator('#ed-next').fill('Control en siete días.');
  await page.locator('#ed-signer').fill('Dra. Valeria Viteri MSP-130982');
  await page.locator('#ed-checked').check();
  await page.locator('#sign-form button[type="submit"]').click();
  await page.locator('[data-review="ok"]').click();
  await expect(page.locator('#signed-msg')).toContainText('Resumen firmado');
});

test('registro completo, validación de porcentaje y persistencia de ficha', async ({ page }) => {
  await page.goto('/paciente/registro');
  await expect(page.locator('#btn-submit')).toBeHidden();
  await expect(page.locator('#btn-prev')).toBeHidden();
  await expect(page.locator('#btn-next')).toBeVisible();
  await page.locator('#reg-name').fill('Paciente Prueba');
  await page.locator('#reg-cedula').fill('1398765432');
  await page.locator('#reg-birth').fill('1995-05-15');
  await page.locator('#reg-phone').fill('0991234567');
  await page.locator('#reg-password').fill('miClave2026');
  await page.locator('#reg-password-confirm').fill('otraClave');
  await page.locator('#btn-next').click();
  await expect(page.locator('#reg-errors')).toContainText('no coinciden');
  await page.locator('#reg-password-confirm').fill('miClave2026');
  await page.locator('#btn-next').click();
  await expect(page.locator('#btn-submit')).toBeHidden();
  await page.locator('#dis-auditiva').check();
  await page.locator('#specific-auditiva').selectOption('Hipoacusia');
  await page.locator('#percentage-auditiva').fill('101');
  await page.locator('#btn-next').click();
  await expect(page.locator('#reg-errors')).toContainText('entre 0 y 100');
  await page.locator('#percentage-auditiva').fill('45');
  await page.locator('#btn-next').click();
  await expect(page.locator('#btn-submit')).toBeHidden();
  await page.locator('#btn-next').click();
  await expect(page.locator('#btn-submit')).toBeVisible();
  await expect(page.locator('#btn-next')).toBeHidden();
  await expect(page.locator('#reg-review')).toContainText('Hipoacusia · 45 %');
  await page.locator('#reg-consent').check();
  await page.locator('#btn-submit').click();
  await expect(page.locator('#reg-done')).toBeVisible({ timeout: 15000 });
  await expect(page.locator('.main-nav a[href="/login"]')).toBeHidden();
  await expect(page.locator('.main-nav a[href="/paciente/registro"]')).toBeHidden();
  await expect(page.locator('#login-link')).toBeHidden();
  await expect(page.locator('#nav-role-home')).toBeVisible();
  await page.goto('/');
  await expect(page.locator('#hero-guest-actions')).toBeHidden();
  await expect(page.locator('#hero-session-actions')).toBeVisible();
  await expect(page.locator('.main-nav a[href="/login"]')).toBeHidden();
  await expect(page.locator('.main-nav a[href="/paciente/registro"]')).toBeHidden();
  await page.locator('#logout-btn').click();
  await expect(page.locator('#hero-guest-actions')).toBeVisible();
  await page.goto('/login');
  await page.locator('#login-user').fill('1398765432');
  await page.locator('#login-pass').fill('salud2026');
  await page.locator('#login-form button[type="submit"]').click();
  await expect(page.locator('#login-errors')).toContainText('no coincide');
  await page.locator('#login-pass').fill('miClave2026');
  await page.locator('#login-form button[type="submit"]').click();
  await expect(page).toHaveURL(/\/paciente$/);
  await page.goto('/paciente/perfil');
  await expect(page.locator('#percentage-auditiva')).toHaveValue('45');
  await page.locator('#percentage-auditiva').fill('');
  await page.locator('#profile-habla').check();
  await page.getByRole('button', { name: 'Guardar ficha y aplicar mis apoyos' }).click();
  await expect(page.locator('#profile-status')).toContainText('Ficha guardada');
  await page.reload();
  await expect(page.locator('#percentage-auditiva')).toHaveValue('');
  await expect(page.locator('#profile-habla')).toBeChecked();
  await expect(page.locator('#care-guide-tasks')).toContainText('Comunicarme por texto o señas');
  await page.screenshot({ path: 'test-results/ficha.png', fullPage: true });
});

test('perfiles combinables, teclado y persistencia del menú', async ({ page }) => {
  await page.goto('/');
  await page.locator('#a11y-toggle-btn').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#a11y-panel')).toBeVisible();
  await page.locator('[data-support-profile="visual"]').click();
  await page.locator('[data-support-profile="motriz"]').click();
  await page.locator('[data-support-profile="habla"]').click();
  await expect(page.locator('html')).toHaveAttribute('data-contrast', 'high');
  await expect(page.locator('html')).toHaveAttribute('data-large-targets', 'true');
  await page.keyboard.press('Escape');
  await expect(page.locator('#a11y-panel')).toBeHidden();
  await expect(page.locator('#a11y-toggle-btn')).toBeFocused();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-contrast', 'high');
});

for (const role of ['paciente', 'profesional', 'interprete']) {
  test(`recorrido de pantallas para ${role} sin errores JavaScript`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const userId = role === 'paciente' ? 'pac-001' : role === 'profesional' ? 'prof-001' : 'int-001';
    await page.addInitScript(({role, userId}) => localStorage.setItem('ssb_session_v1', JSON.stringify({role, userId, name: 'Prueba', startedAt: new Date().toISOString()})), {role, userId});
    const paths = role === 'paciente' ? ['', '/perfil', '/reservar', '/preguntas', '/sala', '/indicaciones', '/recordatorios', '/privacidad'] : role === 'profesional' ? ['', '/horario', '/consulta', '/resumen', '/receta', '/historia', '/seguimiento'] : ['', '/acreditacion', '/sesion'];
    for (const path of paths) {
      const response = await page.goto(`/${role}${path}`);
      expect(response?.status()).toBe(200);
      await expect(page.locator('main h1').first()).toBeVisible();
      await expect(page.locator('#care-guide')).toBeVisible();
    }
    expect(errors).toEqual([]);
  });
}

test('ficha antigua, porcentaje desconocido y presentación móvil sin desbordes', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => localStorage.setItem('ssb_session_v1', JSON.stringify({role:'paciente', userId:'pac-003', name:'Rosa', startedAt:new Date().toISOString()})));
  await page.goto('/paciente/perfil');
  await expect(page.locator('#profile-motriz')).toBeChecked();
  await expect(page.locator('#percentage-motriz')).toHaveValue('');
  await expect(page.locator('#care-guide-help')).toHaveAttribute('open', '');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: 'test-results/movil.png', fullPage: true });
});
