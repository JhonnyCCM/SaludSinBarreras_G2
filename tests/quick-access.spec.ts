import { test, expect } from '@playwright/test';

test('acceso preparado por teclado y tarjetas legibles en móvil', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const button = page.locator('[data-quick-account="pac-001"]');
  await button.scrollIntoViewIfNeeded();
  await expect(button).toBeVisible();
  expect(await page.locator('#quick-access-accounts').evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  await page.screenshot({ path: 'test-results/acceso-directo-movil.png' });
  await button.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/paciente$/);
});

const profiles = [
  { id: 'pac-001', name: 'María', attr: 'data-show-transcript', value: 'true' },
  { id: 'pac-002', name: 'Carlos', attr: 'data-contrast', value: 'high' },
  { id: 'pac-003', name: 'Rosa', attr: 'data-easy-read', value: 'true' },
  { id: 'pac-004', name: 'Andrés', attr: 'data-focus', value: 'standard' },
];
for (const route of ['/', '/login']) {
  for (const profile of profiles) {
    test(`un paso desde ${route}: ${profile.name} entra con sus apoyos`, async ({ page }) => {
      await page.goto(route);
      const button = page.locator(`[data-quick-account="${profile.id}"]`);
      await expect(button.locator('..')).toContainText('Apoyos preparados');
      await button.click();
      await expect(page).toHaveURL(/\/paciente$/);
      await expect(page.locator('#greeting')).toContainText(profile.name);
      await expect(page.locator('html')).toHaveAttribute(profile.attr, profile.value);
      if (profile.id === 'pac-003') await expect(page.locator('html')).toHaveAttribute('data-large-targets', 'true');
      if (profile.id === 'pac-004') await expect(page.locator('#care-guide-tasks')).toContainText('Comunicarme por texto o señas');
      expect(await page.evaluate(() => JSON.parse(localStorage.getItem('ssb_session_v1')!).userId)).toBe(profile.id);
    });
  }
}

test('perfil del habla se incorpora sin perder ni duplicar las fichas existentes', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('[data-quick-account="pac-004"]')).toBeVisible();
  await page.evaluate(() => {
    const patients = JSON.parse(localStorage.getItem('ssb_patients_v1')!);
    patients.find((p: { id: string }) => p.id === 'pac-001').disabilityDetails = 'Preferencia guardada antes de la actualización';
    localStorage.setItem('ssb_patients_v1', JSON.stringify(patients.filter((p: { id: string }) => p.id !== 'pac-004')));
  });
  await page.reload();
  await expect(page.locator('[data-quick-account="pac-004"]')).toBeVisible();
  await page.reload();
  await expect(page.locator('[data-quick-account="pac-004"]')).toHaveCount(1);
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('ssb_patients_v1')!));
  expect(stored.find((p: { id: string }) => p.id === 'pac-001').disabilityDetails).toBe('Preferencia guardada antes de la actualización');
  expect(stored.filter((p: { id: string }) => p.id === 'pac-004')).toHaveLength(1);
});

for (const next of ['/profesional/resumen', '//example.org', '/paciente/recordatorios']) {
  test(`acceso directo continúa una tarea solo si pertenece al rol: ${next}`, async ({ page }) => {
    await page.goto(`/login?next=${encodeURIComponent(next)}`);
    await page.locator('[data-quick-account="pac-001"]').click();
    await expect(page).toHaveURL(next === '/paciente/recordatorios' ? /\/paciente\/recordatorios$/ : /\/paciente$/);
  });
}

test('un paso también para profesional e intérprete y limpieza de ajustes entre perfiles', async ({ page }) => {
  await page.goto('/');
  await page.locator('[data-quick-account="pac-002"]').click();
  await expect(page).toHaveURL(/\/paciente$/);
  await page.goto('/');
  await page.locator('[data-quick-account="prof-001"]').click();
  await expect(page).toHaveURL(/\/profesional$/);
  await expect(page.locator('html')).toHaveAttribute('data-contrast', 'standard');
  await page.goto('/');
  await page.locator('[data-quick-account="int-001"]').click();
  await expect(page).toHaveURL(/\/interprete$/);
});
