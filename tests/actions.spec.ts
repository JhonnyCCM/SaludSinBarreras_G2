import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { readFile } from 'node:fs/promises';

async function login(page: Page, role = 'profesional', user = 'MSP-130982') {
  await page.goto('/login');
  await page.locator(`#role-${role}`).check();
  await page.locator('#login-user').fill(user);
  await page.locator('#login-pass').fill('salud2026');
  await page.locator('#login-form button[type="submit"]').click();
  await expect(page).toHaveURL(new RegExp(`/${role}$`));
  await page.waitForLoadState('load');
  await expect(page.locator('#session-chip')).toBeVisible();
  if (role === 'profesional') await expect(page.locator('#agenda [data-apt]').first()).toBeVisible();
}
async function data(page: Page, name: string) {
  return page.evaluate((name) => JSON.parse(localStorage.getItem(`ssb_v2_${name}`) || '[]'), name);
}
async function audit(page: Page) {
  const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
  expect(result.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.map((n) => n.target) }))).toEqual([]);
}
test.beforeEach(async ({ page }) => { await page.clock.setFixedTime(new Date('2026-12-01T15:00:00Z')); });

test('confirmar, reprogramar y cancelar una cita conservando avisos y foco', async ({ page }) => {
  await login(page);
  await page.locator('[data-act="confirm"][data-id="apt-003"]').click();
  expect((await data(page, 'appointments')).find((a: any) => a.id === 'apt-003').status).toBe('CONFIRMADA');
  await page.locator('[data-act="reprogram"][data-id="apt-003"]').click();
  await audit(page);
  await page.locator('#rp-date').selectOption({ index: 1 });
  const date = await page.locator('#rp-date').inputValue();
  const time = await page.locator('#rp-time').inputValue();
  await page.locator('#reprogram-form button[type="submit"]').click();
  await expect(page.locator('#dlg-reprogram')).not.toBeVisible();
  expect((await data(page, 'appointments')).find((a: any) => a.id === 'apt-003')).toMatchObject({ date, time, status: 'CONFIRMADA' });
  await expect(page.locator('#day-pick')).toBeFocused();
  await page.locator('#day-pick').fill(date);
  await page.locator('#day-pick').dispatchEvent('change');
  await page.locator('[data-act="cancel"][data-id="apt-003"]').click();
  await page.keyboard.press('Escape');
  expect((await data(page, 'appointments')).find((a: any) => a.id === 'apt-003').status).toBe('CONFIRMADA');
  await page.locator('[data-act="cancel"][data-id="apt-003"]').click();
  await page.locator('[data-review="ok"]').click();
  expect((await data(page, 'appointments')).find((a: any) => a.id === 'apt-003').status).toBe('CANCELADA');
  await expect(page.locator('#day-pick')).toBeFocused();
  expect((await data(page, 'notifications')).filter((n: any) => n.userId === 'pac-003').length).toBeGreaterThan(0);
});

for (const accept of [true, false]) {
  test(`solicitud de intérprete: ${accept ? 'aceptar' : 'rechazar con motivo y validación'}`, async ({ page }) => {
    await login(page);
    await page.locator('#day-next').click();
    await page.locator('[data-act="interp"][data-id="apt-004"]').click();
    await audit(page);
    await page.locator('#interp-send').click();
    const request = (await data(page, 'interpreter_requests')).find((r: any) => r.appointmentId === 'apt-004');
    await login(page, 'interprete', request.interpreterId === 'int-001' ? 'CONADIS-LSEC-0418' : 'CONADIS-LSEC-0792');
    if (accept) {
      await page.locator(`[data-accept="${request.id}"]`).click();
      await expect(page.locator('#t-acc')).toBeFocused();
      await page.locator('[data-prep="apt-004"]').click();
      await expect(page.locator('#prep')).toBeFocused();
    } else {
      await page.locator(`[data-reject="${request.id}"]`).click();
      await page.locator('#reject-form button[type="submit"]').click();
      await expect(page.locator('#reject-reason')).toHaveAttribute('aria-invalid', 'true');
      await page.locator('#reject-cancel').click();
      await page.locator(`[data-reject="${request.id}"]`).click();
      await expect(page.locator('#reject-reason')).not.toHaveAttribute('aria-invalid', 'true');
      await page.locator('#reject-reason').selectOption({ index: 1 });
      await page.locator('#reject-form button[type="submit"]').click();
      await expect(page.locator('#t-pend')).toBeFocused();
    }
    expect((await data(page, 'interpreter_requests')).find((r: any) => r.id === request.id).status).toBe(accept ? 'ACEPTADA' : 'RECHAZADA');
  });
}

test('receta valida filas, dosis y hora; genera recordatorios y registra una sola toma', async ({ page }) => {
  await login(page);
  await page.goto('/profesional/receta?cita=apt-000');
  await expect(page.locator('[data-remove]').first()).toBeVisible();
  while (await page.locator('[data-remove]').count()) await page.locator('[data-remove]').first().click();
  await page.locator('#rx-form button[type="submit"]').click();
  await expect(page.locator('#rx-errors')).toContainText('al menos un medicamento');
  await page.locator('#rx-add').click();
  await page.locator('[id$="-med"]').fill('Medicamento de prueba');
  await page.locator('[id$="-dose"]').fill('1 tableta');
  await page.locator('input[id$="-days"]').fill('1.5');
  await page.locator('input[id$="-first"]').fill('');
  await page.locator('#rx-form button[type="submit"]').click();
  await expect(page.locator('#rx-errors')).toContainText('entero');
  await expect(page.locator('#rx-errors')).toContainText('hora');
  await audit(page);
  await page.locator('input[id$="-days"]').fill('1');
  await page.locator('input[id$="-first"]').fill('15:00');
  await page.locator('#rx-form button[type="submit"]').click();
  await page.locator('[data-review="ok"]').click();
  await expect(page.locator('#rx-done')).toBeVisible();
  const reminders = (await data(page, 'reminders')).filter((r: any) => r.title.includes('Medicamento de prueba'));
  expect(reminders.length).toBeGreaterThan(0);
  await login(page, 'paciente', '1308745123');
  await page.goto('/paciente/recordatorios');
  const id = reminders[0].id;
  await page.locator(`[data-dose="${id}"]`).click();
  await expect(page.locator('#r-stats')).toBeFocused();
  await expect(page.locator(`[data-dose="${id}"]`)).toHaveCount(0);
  await page.reload();
  expect((await data(page, 'reminders')).find((r: any) => r.id === id).status).toBe('TOMADA');
});

test('crear, retirar y recuperar permiso sin perder el foco; descargar transcripción', async ({ page }) => {
  await login(page, 'paciente', '1308745123');
  await page.goto('/paciente/privacidad');
  await page.locator('#g-name').fill('Persona de prueba');
  await page.locator('#g-relation').fill('Familiar');
  await page.locator('#grant-form button[type="submit"]').click();
  await page.locator('[data-review="ok"]').click();
  const checkbox = page.locator('#grant-list li').filter({ hasText: 'Persona de prueba' }).getByRole('checkbox');
  await checkbox.uncheck();
  await expect(checkbox).toBeFocused();
  await page.reload();
  await expect(checkbox).not.toBeChecked();
  await checkbox.check();
  await expect(checkbox).toBeFocused();
  const download = page.waitForEvent('download');
  await page.locator('[data-kind="txt"]').first().click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/transcripcion-.*\.txt/);
  expect(await readFile((await file.path())!, 'utf8')).toContain('TRANSCRIPCIÓN DE CONSULTA');
  await expect(page.locator('#log-list')).toContainText('Descargó la transcripción');
  await audit(page);
});

test('una cita cancelada deja de ofrecer solicitudes pendientes al intérprete', async ({ page }) => {
  await login(page, 'profesional', 'MSP-130982');
  await page.locator('#day-next').click();
  await page.locator('[data-act="interp"][data-id="apt-004"]').click();
  await page.locator('#interp-send').click();
  await page.locator('[data-act="cancel"][data-id="apt-004"]').click();
  await page.locator('[data-review="ok"]').click();
  const request = (await data(page, 'interpreter_requests')).find((r: any) => r.appointmentId === 'apt-004');
  await login(page, 'interprete', request.interpreterId === 'int-001' ? 'CONADIS-LSEC-0418' : 'CONADIS-LSEC-0792');
  await expect(page.locator('#int-status')).toContainText('Acreditación');
  await expect(page.locator(`[data-accept="${request.id}"]`)).toHaveCount(0);
});

test('leer avisos conserva el foco y las tareas de la guía no lo pierden al actualizarse', async ({ page }) => {
  await login(page);
  await page.locator('[data-act="confirm"][data-id="apt-003"]').click();
  await login(page, 'paciente', '1309988776');
  await page.locator('[data-mark-read]').click();
  await expect(page.locator('#inbox h2')).toBeFocused();
  const link = page.locator('#care-guide-tasks a').first();
  await link.focus();
  const href = await link.getAttribute('href');
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('ssb:data-changed')));
  await expect(page.locator('#care-guide-tasks a').first()).toHaveAttribute('href', href!);
  await expect(page.locator('#care-guide-tasks a').first()).toBeFocused();
});

for (const role of ['publico', 'paciente', 'profesional', 'interprete']) {
  test(`auditoría WCAG automática: ${role}`, async ({ page }) => {
    if (role !== 'publico') await login(page, role, role === 'paciente' ? '1314567890' : role === 'interprete' ? 'CONADIS-LSEC-0418' : 'MSP-130982');
    const paths = role === 'publico' ? ['/', '/login', '/paciente/registro', '/ayuda', '/trazabilidad', '/ia-harness'] : role === 'paciente' ? ['/paciente', '/paciente/perfil', '/paciente/reservar', '/paciente/preguntas', '/paciente/sala', '/paciente/indicaciones', '/paciente/recordatorios', '/paciente/privacidad'] : role === 'profesional' ? ['/profesional', '/profesional/horario', '/profesional/consulta', '/profesional/resumen', '/profesional/receta', '/profesional/historia', '/profesional/seguimiento'] : ['/interprete', '/interprete/acreditacion', '/interprete/sesion'];
    for (const path of paths) { await page.goto(path); await audit(page); }
    await page.locator('#a11y-toggle-btn').click();
    await audit(page);
  });
}

test('menú ampliado a 200 % en móvil con alto contraste y tabla desplazable por teclado', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/ayuda');
  await page.locator('#a11y-toggle-btn').click();
  await page.locator('[data-font-set="2"]').click();
  await page.locator('[data-contrast-mode="high"]').click();
  await audit(page);
  await expect(page.locator('#a11y-panel')).toBeVisible();
  expect(await page.locator('#a11y-panel').evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  await page.screenshot({ path: 'test-results/menu-movil-200.png' });
  await page.keyboard.press('Escape');
  await page.locator('.table-scroll').focus();
  await expect(page.locator('.table-scroll')).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => page.locator('.table-scroll').evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
  await page.screenshot({ path: 'test-results/ayuda-movil-200.png' });
});
