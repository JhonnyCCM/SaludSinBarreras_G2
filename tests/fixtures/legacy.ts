import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';

// Datos aislados para ejercitar flujos históricos; nunca se entregan a la aplicación.
const snapshot = JSON.parse(readFileSync(new URL('./legacy.json', import.meta.url), 'utf8').replace(/^\uFEFF/, '')) as Record<string, string>;

export async function seedLegacyFixture(page: Page): Promise<void> {
  await page.addInitScript((entries) => {
    if (sessionStorage.getItem('ssb_test_fixture_loaded')) return;
    sessionStorage.setItem('ssb_test_fixture_loaded', '1');
    const base = Date.UTC(2026, 11, 1);
    const today = new Date();
    const current = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
    for (const [key, value] of Object.entries(entries)) {
      const shifted = value.replace(/\b(2026-\d{2}-\d{2}|2027-\d{2}-\d{2})\b/g, (match) => {
        const [year, month, day] = match.split('-').map(Number);
        const date = new Date(Date.UTC(year, month - 1, day) + current - base);
        return date.toISOString().slice(0, 10);
      });
      localStorage.setItem(key, shifted);
    }
    localStorage.setItem('ssb_v2_ejemplos_antiguos_retirados_v1', '1');
  }, snapshot);
}
