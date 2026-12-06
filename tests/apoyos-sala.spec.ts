import { expect, test } from '@playwright/test';
import { seedLegacyFixture } from './fixtures/legacy';

test('la sala adapta los apoyos a la ficha y permite cambiarlos', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-01T15:00:00Z'));
  await seedLegacyFixture(page);
  await page.goto('/login');
  await page.locator('#login-user').fill('MSP-130982');
  await page.locator('#login-pass').fill('salud2026');
  await page.locator('#login-form button[type="submit"]').click();
  await expect(page).toHaveURL(/\/profesional$/);

  await page.goto('/profesional/consulta?cita=apt-001');
  await page.locator('#btn-enter-room').click();
  await expect(page.locator('#subtitle-bar')).toBeVisible();
  await expect(page.locator('#transcript-panel')).toBeVisible();
  await expect(page.locator('#signs-panel')).toBeVisible();
  await page.locator('[data-room-action="signs"]').click();
  await expect(page.locator('#signs-panel')).toBeHidden();
  await page.locator('[data-room-action="transcript"]').click();
  await expect(page.locator('#transcript-panel')).toBeHidden();

  await page.goto('/profesional/consulta?cita=apt-002');
  await page.locator('#btn-enter-room').click();
  await expect(page.locator('#signs-panel')).toBeHidden();
  await expect(page.locator('#transcript-panel')).toBeHidden();
  await page.locator('[data-room-action="signs"]').click();
  await expect(page.locator('#signs-panel')).toBeVisible();
});
