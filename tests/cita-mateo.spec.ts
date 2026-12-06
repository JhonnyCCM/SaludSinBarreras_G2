import { expect, test } from '@playwright/test';

test('Mateo y la doctora de medicina general pueden abrir la misma cita', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-06T14:34:00Z'));
  await page.goto('/login');
  await page.locator('#login-user').fill('9900000001');
  await page.locator('#login-pass').fill('salud2026');
  await page.locator('#login-form button[type="submit"]').click();
  await expect(page.locator('#next-apt')).toContainText('Valeria Viteri');
  await expect(page.locator('#next-apt')).toContainText('09:40');
  await expect(page.locator('#next-apt a[href^="/paciente/sala?cita=apt-demo-nino-1"]')).toBeVisible();

  await page.goto('/login');
  await page.locator('#login-user').fill('MSP-130982');
  await page.locator('#login-pass').fill('salud2026');
  await page.locator('#login-form button[type="submit"]').click();
  await expect(page.locator('#agenda [data-apt="apt-demo-nino-1"]')).toContainText('Mateo Pérez');
  await expect(page.locator('#agenda [data-apt="apt-demo-nino-1"] a[href*="apt-demo-nino-1"]')).toBeVisible();
});

test('se actualiza la cita anterior de Mateo sin borrar citas guardadas', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-06T14:34:00Z'));
  await page.addInitScript(() => {
    localStorage.setItem('ssb_v2_demo_pediatria_2026', '1');
    localStorage.setItem('ssb_v2_appointments', JSON.stringify([
      { id: 'apt-demo-nino-1', patientId: 'pac-demo-nino-1', professionalId: 'prof-003', specialty: 'Pediatría', date: '2026-12-05', time: '10:00', durationMin: 40, type: 'interprete', status: 'CONFIRMADA', reason: 'Consulta pediátrica de ejemplo', createdAt: '2026-12-05T12:00:00Z' },
      { id: 'cita-guardada', patientId: 'paciente-propio', professionalId: 'prof-001', specialty: 'Medicina General', date: '2026-12-07', time: '11:00', durationMin: 20, type: 'general', status: 'CONFIRMADA', reason: 'Mi cita', createdAt: '2026-12-05T12:00:00Z' },
    ]));
  });
  await page.goto('/login');
  const appointments = await page.evaluate(() => JSON.parse(localStorage.getItem('ssb_v2_appointments')!));
  expect(appointments.find((a: any) => a.id === 'apt-demo-nino-1')).toMatchObject({ professionalId: 'prof-001', date: '2026-12-06', time: '09:40' });
  expect(appointments.find((a: any) => a.id === 'cita-guardada').reason).toBe('Mi cita');
});

test('explica cuando la dirección no permite usar cámara y micrófono', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(window, 'isSecureContext', { value: false }));
  await page.goto('/login');
  await page.locator('#login-user').fill('9900000001');
  await page.locator('#login-pass').fill('salud2026');
  await page.locator('#login-form button[type="submit"]').click();
  await page.goto('/paciente/sala?cita=apt-demo-nino-1');
  await page.locator('#btn-test-devices').click();
  await expect(page.locator('#chk-camera')).toContainText('HTTPS');
  await expect(page.locator('#chk-mic')).toContainText('HTTPS');
});
