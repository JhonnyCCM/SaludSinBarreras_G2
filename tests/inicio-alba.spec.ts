import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('inicio explica las especialidades y permite llegar a la guía', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Nuestras especialidades' })).toBeVisible();
  for (const name of ['Medicina general', 'Psicología', 'Pediatría']) await expect(page.getByRole('heading', { name })).toBeVisible();
  await page.screenshot({ path: 'test-results/inicio-desktop.png', fullPage: true });
  await page.locator('header').getByRole('link', { name: /Alba, guía de atención/ }).click();
  await expect(page.locator('#care-guide')).toBeFocused();
  await page.locator('#care-guide-help summary').click();
  await expect(page.locator('#care-guide-steps')).toContainText('especialidades');
  const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
  expect(result.violations).toEqual([]);
});

test('Alba adapta los pasos y no muestra una discapacidad inexistente', async ({ page }) => {
  await page.goto('/login');
  await page.locator('#login-user').fill('9900000002');
  await page.locator('#login-pass').fill('salud2026');
  await page.locator('#login-form button[type="submit"]').click();
  await expect(page).toHaveURL(/\/paciente$/);
  await expect(page.locator('#care-guide-intro')).toContainText('ayudarte');
  await expect(page.locator('#care-guide-intro')).not.toContainText('para: .');
  await page.goto('/paciente/reservar');
  await page.locator('#care-guide-help summary').click();
  await expect(page.locator('#care-guide-steps')).toContainText('tipo de consulta se adapta');
});

test('inicio se adapta al móvil con texto ampliado y contraste alto', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.locator('#a11y-toggle-btn').click();
  await page.locator('[data-font-set="2"]').click();
  await page.locator('[data-contrast-mode="high"]').click();
  await page.locator('#a11y-close-btn').click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  for (const selector of ['.home-hero-aside', '.home-guide-callout', '#care-guide-help']) {
    const fits = await page.locator(selector).evaluate((el) => {
      const bounds = el.getBoundingClientRect();
      const parent = el.parentElement!.getBoundingClientRect();
      return bounds.left >= parent.left && bounds.right <= parent.right + 1 && el.scrollWidth <= el.clientWidth + 1;
    });
    expect(fits).toBe(true);
  }
  await expect(page.getByRole('heading', { name: 'Nuestras especialidades' })).toBeVisible();
  const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
  expect(result.violations).toEqual([]);
  await page.screenshot({ path: 'test-results/inicio-movil.png', fullPage: true });
});
