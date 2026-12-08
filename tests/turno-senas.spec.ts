import { expect, test, type BrowserContext, type Page } from '@playwright/test';

test.use({ launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] } });

async function entrar(context: BrowserContext, usuario: string, sala: string): Promise<Page> {
  const page = await context.newPage();
  await page.clock.setFixedTime(new Date('2026-12-06T14:34:00Z'));
  await page.goto('/login');
  await page.locator('#login-user').fill(usuario);
  await page.locator('#login-pass').fill('salud2026');
  await page.locator('#login-form button[type="submit"]').click();
  await page.goto(sala);
  await page.locator('#btn-enter-room').click();
  await expect(page.locator('#room-mode-badge')).toContainText('Modo local');
  return page;
}

test('el paciente toma el turno de señas y la sala pausa el dictado', async ({ context }) => {
  await context.grantPermissions(['camera', 'microphone']);
  await context.routeWebSocket('**/v1/tiempo-real?*', (socket) => socket.close());
  const paciente = await entrar(context, '9900000001', '/paciente/sala?cita=apt-demo-nino-1');
  const doctora = await entrar(context, 'MSP-130982', '/profesional/consulta?cita=apt-demo-nino-1');

  await paciente.locator('#btn-sign-turn').click();
  await expect(paciente.locator('#btn-sign-turn')).toHaveAttribute('aria-pressed', 'true');
  await expect(paciente.locator('#btn-sign-turn')).toContainText('Terminé de señar');
  await expect(doctora.locator('#signing-banner')).toBeVisible();
  await expect(doctora.locator('#signing-banner')).toContainText('Mateo Pérez está respondiendo en lengua de señas');
  await expect(doctora.locator('[data-tile="paciente"]')).toHaveClass(/signing/);
  await expect(doctora.locator('#btn-dictate')).toBeDisabled();
  await expect(doctora.locator('#btn-sign-turn')).toBeDisabled();

  await paciente.locator('#btn-sign-turn').click();
  await expect(doctora.locator('#signing-banner')).toBeHidden();
  await expect(doctora.locator('[data-tile="paciente"]')).not.toHaveClass(/signing/);
  await expect(doctora.locator('#btn-sign-turn')).toBeEnabled();
  await expect(paciente.locator('#btn-sign-turn')).toContainText('Responder en señas');
});
