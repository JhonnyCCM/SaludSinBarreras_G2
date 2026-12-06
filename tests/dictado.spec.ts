import { test, expect } from '@playwright/test';
import { seedLegacyFixture } from './fixtures/legacy';

test('el dictado comparte subtítulos provisionales y guarda solo la frase final', async ({ page, context }) => {
  await context.routeWebSocket('**/v1/tiempo-real?*', (socket) => socket.close());
  await context.addInitScript(() => {
    class RecognitionMock {
      lang = '';
      interimResults = false;
      continuous = false;
      onresult: ((event: unknown) => void) | null = null;
      onend: (() => void) | null = null;
      start() { (window as any).recognitionMock = this; }
      stop() { this.onend?.(); }
    }
    (window as any).SpeechRecognition = RecognitionMock;
  });
  await page.clock.setFixedTime(new Date('2026-12-01T15:00:00Z'));
  await seedLegacyFixture(page);
  await page.goto('/login');
  await page.locator('#login-user').fill('MSP-130982');
  await page.locator('#login-pass').fill('salud2026');
  await page.locator('#login-form button[type="submit"]').click();
  await expect(page).toHaveURL(/\/profesional$/);
  await page.goto('/profesional/consulta');
  await page.locator('#btn-enter-room').click();
  await expect(page.locator('#room-mode-badge')).toContainText('Modo local');

  const other = await context.newPage();
  await other.clock.setFixedTime(new Date('2026-12-01T15:00:00Z'));
  await other.goto('/profesional/consulta');
  await other.locator('#btn-enter-room').click();
  await expect(other.locator('#room-mode-badge')).toContainText('Modo local');
  await expect(other.locator('#signs-panel')).toBeVisible();
  await expect(other.locator('#sign-source')).toContainText('Dictar');
  await expect(other.locator('#btn-replay-signs')).toBeDisabled();

  await page.locator('#btn-dictate').click();
  await page.evaluate(() => (window as any).recognitionMock.onresult({ resultIndex: 0, results: [Object.assign([{ transcript: 'Tengo dolor' }], { isFinal: false })] }));
  await expect(other.locator('#subtitle-text')).toContainText('Tengo dolor…');
  await expect(other.locator('#transcript-list')).not.toContainText('Tengo dolor');
  await expect(other.locator('#sign-source')).toContainText('(provisional): Tengo dolor');
  await expect(other.locator('#sign-strip')).toContainText('DOLOR');
  await expect(other.locator('#sign-avatar')).toHaveAttribute('data-pose', 'dolor');
  await expect(other.locator('#avatar-status')).toContainText('Movimiento ilustrativo: DOLOR');
  await expect(other.locator('#btn-replay-signs')).toBeDisabled();

  await page.evaluate(() => (window as any).recognitionMock.onresult({ resultIndex: 0, results: [Object.assign([{ transcript: 'Tengo dolor de cabeza' }], { isFinal: true })] }));
  await expect(other.locator('#subtitle-text')).toContainText('Tengo dolor de cabeza');
  await expect(other.locator('#transcript-list')).toContainText('Tengo dolor de cabeza');
  await expect(other.locator('#sign-strip')).toContainText('DOLOR');
  await expect(other.locator('#sign-source')).toContainText('Tengo dolor de cabeza');
  await expect(other.locator('#btn-replay-signs')).toBeEnabled();
  await other.locator('#btn-replay-signs').click();
  await expect(other.locator('#sign-strip li.active').first()).toBeVisible();
  await page.locator('#speak-input').fill('hola');
  await page.locator('#speak-form button[type="submit"]').click();
  await expect(other.locator('#sign-avatar')).toHaveAttribute('data-pose', 'hola');
  await page.locator('#speak-input').fill('termómetro');
  await page.locator('#speak-form button[type="submit"]').click();
  await expect(other.locator('#sign-avatar')).toHaveAttribute('data-pose', 'reposo');
  await expect(other.locator('#avatar-status')).toContainText('Sin movimiento de demostración');
  await page.locator('#speak-input').fill('Chávez llama a Ñusta y corre');
  await page.locator('#speak-form button[type="submit"]').click();
  await expect(other.locator('#spelling-sequence')).toHaveText('CH · A · V · E · Z · LL · A · M · A · A · Ñ · U · S · T · A · Y · C · O · RR · E');
  await expect(other.locator('#spelling-title').locator('..')).toContainText('aún necesitan validación');
  await expect(other.locator('#avatar-letter-hand')).toHaveAttribute('data-letter', 'CH');
  await page.locator('[data-room-action="mic"]').click();
  await expect(page.locator('#btn-dictate')).toHaveAttribute('aria-pressed', 'false');
});
