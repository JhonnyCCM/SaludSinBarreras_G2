import { expect, test } from '@playwright/test';

test.use({ launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] } });

test('paciente y profesional reciben audio y video en la misma sala', async ({ page, context }) => {
  await context.grantPermissions(['camera', 'microphone']);
  await context.routeWebSocket('**/v1/tiempo-real?*', (socket) => socket.close());
  await page.clock.setFixedTime(new Date('2026-12-06T14:34:00Z'));
  await page.goto('/login');
  await page.locator('#login-user').fill('9900000001');
  await page.locator('#login-pass').fill('salud2026');
  await page.locator('#login-form button[type="submit"]').click();
  await page.goto('/paciente/sala?cita=apt-demo-nino-1');
  await page.locator('#btn-test-devices').click();
  await expect(page.locator('#chk-camera')).toContainText('funcionando');
  await page.locator('#btn-enter-room').click();
  await expect(page.locator('#room-mode-badge')).toContainText('Modo local');

  const doctor = await context.newPage();
  await doctor.clock.setFixedTime(new Date('2026-12-06T14:34:00Z'));
  await doctor.goto('/login');
  await doctor.locator('#login-user').fill('MSP-130982');
  await doctor.locator('#login-pass').fill('salud2026');
  await doctor.locator('#login-form button[type="submit"]').click();
  await doctor.goto('/profesional/consulta?cita=apt-demo-nino-1');
  await doctor.locator('#btn-test-devices').click();
  await expect(doctor.locator('#chk-camera')).toContainText('funcionando');
  await doctor.locator('#btn-enter-room').click();
  await expect(doctor.locator('#room-mode-badge')).toContainText('Modo local');

  const doctorVideo = page.locator('[data-tile="profesional"] video');
  const patientVideo = doctor.locator('[data-tile="paciente"] video');
  await expect(doctorVideo).toBeVisible({ timeout: 20000 });
  await expect(patientVideo).toBeVisible({ timeout: 20000 });
  await expect.poll(() => doctorVideo.evaluate((v: HTMLVideoElement) => v.readyState), { timeout: 20000 }).toBeGreaterThanOrEqual(2);
  await expect.poll(() => patientVideo.evaluate((v: HTMLVideoElement) => v.readyState), { timeout: 20000 }).toBeGreaterThanOrEqual(2);
  expect(await doctorVideo.evaluate((v: HTMLVideoElement) => (v.srcObject as MediaStream).getAudioTracks().length)).toBe(1);
  expect(await patientVideo.evaluate((v: HTMLVideoElement) => (v.srcObject as MediaStream).getAudioTracks().length)).toBe(1);
});
