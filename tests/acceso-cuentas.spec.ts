import { expect, test, type Page } from '@playwright/test';

async function login(page: Page, role: 'paciente' | 'profesional', username: string) {
  await page.goto('/login');
  await page.locator('#login-user').fill(username);
  await page.locator('#login-pass').fill('salud2026');
  await page.locator('#login-form button[type="submit"]').click();
  await expect(page).toHaveURL(new RegExp(`/${role}$`));
}

test('inicio y acceso no muestran tarjetas de acceso rápido', async ({ page }) => {
  for (const path of ['/', '/login']) {
    await page.goto(path);
    await expect(page.locator('#quick-access-accounts')).toHaveCount(0);
  }
  await expect(page.locator('#login-form')).toBeVisible();
  await expect(page.locator('[name="role"]')).toHaveCount(0);
});

test('explica formatos inválidos y contraseñas incorrectas', async ({ page }) => {
  await page.goto('/login');
  await page.locator('#login-user').fill('MSP-ABC');
  await page.locator('#login-pass').fill('salud2026');
  await page.locator('#login-form button[type="submit"]').click();
  await expect(page.locator('#login-errors')).toContainText('cédula de 10 números');
  await page.locator('#login-user').fill('msp-130982');
  await page.locator('#login-pass').fill('incorrecta');
  await page.locator('#login-form button[type="submit"]').click();
  await expect(page.locator('#login-errors')).toContainText('contraseña no coincide');
  await page.locator('#login-pass').fill('salud2026');
  await page.locator('#login-form button[type="submit"]').click();
  await expect(page).toHaveURL(/\/profesional$/);
});

test('continúa una ruta solo si pertenece al tipo de cuenta detectado', async ({ page }) => {
  await page.goto('/login?next=%2Fprofesional%2Fhorario');
  await page.locator('#login-user').fill('9900000001');
  await page.locator('#login-pass').fill('salud2026');
  await page.locator('#login-form button[type="submit"]').click();
  await expect(page).toHaveURL(/\/paciente$/);
});

for (const doctor of [
  { username: 'MSP-130982', name: 'Valeria Viteri' },
  { username: 'MSP-118455', name: 'Andrés Cedeño' },
  { username: 'MSP-142310', name: 'Camila Zamora' },
]) {
  test(`inicia sesión como ${doctor.name}`, async ({ page }) => {
    await login(page, 'profesional', doctor.username);
    await expect(page.locator('#session-chip')).toContainText(doctor.name);
  });
}

for (const child of [
  { username: '9900000001', name: 'Mateo Pérez', transcript: 'true' },
  { username: '9900000002', name: 'Sofía Torres', transcript: 'false' },
  { username: '9900000003', name: 'Daniel Ruiz', transcript: 'false' },
]) {
  test(`inicia sesión como ${child.name} con sus apoyos`, async ({ page }) => {
    await login(page, 'paciente', child.username);
    await expect(page.locator('#greeting')).toContainText(child.name.split(' ')[0]);
    await expect(page.locator('html')).toHaveAttribute('data-show-transcript', child.transcript);
    await page.goto('/paciente/sala');
    await expect(page.locator('#btn-enter-room')).toBeVisible();
  });
}

test('una instalación anterior conserva los datos y añade las nuevas cuentas sin duplicarlas', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('ssb_v2_professionals', JSON.stringify([
      { id: 'prof-001', name: 'Dra. Valeria Viteri', registry: 'MSP-130982', specialty: 'Medicina Familiar', durations: { general: 23, interprete: 35, control: 15 } },
      { id: 'prof-002', name: 'Dr. Andrés Cedeño', registry: 'MSP-118455', specialty: 'Neurología y Rehabilitación', durations: { general: 30, interprete: 45, control: 20 } },
    ]));
    localStorage.setItem('ssb_v2_appointments', JSON.stringify([{ id: 'guardada', patientId: 'paciente-propio', professionalId: 'prof-001', specialty: 'Medicina Familiar', date: '2026-12-01', time: '08:00', durationMin: 20, type: 'general', status: 'CONFIRMADA', reason: 'Conservar', createdAt: '2026-12-01' }]));
  });
  await page.goto('/login');
  const state = await page.evaluate(() => ({
    doctors: JSON.parse(localStorage.getItem('ssb_v2_professionals')!),
    appointments: JSON.parse(localStorage.getItem('ssb_v2_appointments')!),
    patients: JSON.parse(localStorage.getItem('ssb_patients_v1')!),
  }));
  expect(state.doctors.find((p: any) => p.id === 'prof-001')).toMatchObject({ specialty: 'Medicina General', durations: { general: 23 } });
  expect(state.doctors.find((p: any) => p.id === 'prof-002').specialty).toBe('Psicología');
  expect(state.doctors.filter((p: any) => p.id === 'prof-003')).toHaveLength(1);
  expect(state.appointments.find((a: any) => a.id === 'guardada').reason).toBe('Conservar');
  expect(state.patients.filter((p: any) => p.id.startsWith('pac-demo-nino-'))).toHaveLength(3);
});
