import { expect, test } from '@playwright/test';
import { seedLegacyFixture } from './fixtures/legacy';

test('el prototipo muestra un dibujo para cada unidad del alfabeto de referencia', async ({ page, context }) => {
  await context.routeWebSocket('**/v1/tiempo-real?*', socket => socket.close());
  await page.clock.setFixedTime(new Date('2026-12-01T15:00:00Z'));
  await seedLegacyFixture(page);
  await page.goto('/login');
  await page.locator('#login-user').fill('MSP-130982');
  await page.locator('#login-pass').fill('salud2026');
  await page.locator('#login-form button[type="submit"]').click();
  await page.goto('/profesional/consulta?cita=apt-001');
  await page.locator('#btn-enter-room').click();
  await expect(page.locator('#room-mode-badge')).toContainText('Modo local');
  const alphabet = ['A','B','C','CH','D','E','F','G','H','I','J','K','L','LL','M','N','Ñ','O','P','Q','R','RR','S','T','U','V','W','X','Y','Z'];
  for (const letter of alphabet) {
    await page.evaluate((text) => window.dispatchEvent(new CustomEvent('ssb:room-say', { detail: text })), letter);
    await expect(page.locator('#avatar-letter-hand')).toHaveAttribute('data-letter', letter);
    await expect(page.locator('#avatar-letter-hand path').first()).toBeAttached();
    await expect(page.locator('#avatar-letter-status')).toContainText('sin validar');
  }
  await expect(page.locator('#avatar-letter-hand')).toHaveAttribute('data-motion', 'zigzag');
});
