import { expect, test } from '@playwright/test';

test('los paneles no muestran los pacientes ni citas de ejemplo anteriores', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-06T14:34:00Z'));
  await page.goto('/login');
  await page.locator('#login-user').fill('MSP-130982');
  await page.locator('#login-pass').fill('salud2026');
  await page.locator('#login-form button[type="submit"]').click();
  await expect(page.locator('#agenda')).toContainText('Mateo Pérez');
  for (const name of ['María Fernanda López', 'Carlos Alberto Mendoza', 'Rosa Elena Zambrano', 'Andrés Javier Vera']) {
    await expect(page.locator('#agenda')).not.toContainText(name);
  }
  const patients = await page.evaluate(() => JSON.parse(localStorage.getItem('ssb_patients_v1')!));
  expect(patients.map((p: any) => p.fullName)).toEqual(['Mateo Pérez', 'Sofía Torres', 'Daniel Ruiz']);
});

test('los datos antiguos guardados se respaldan y los datos nuevos permanecen', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('ssb_v2_demo_pediatria_2026', '1');
    localStorage.setItem('ssb_patients_v1', JSON.stringify([
      { id: 'pac-001', cedula: '1314567890', fullName: 'María Fernanda López', disabilities: ['auditiva'] },
      { id: 'pac-propio', cedula: '1234567890', fullName: 'Paciente creado', disabilities: [] },
    ]));
    localStorage.setItem('ssb_v2_appointments', JSON.stringify([
      { id: 'apt-001', patientId: 'pac-001', reason: 'Ejemplo antiguo' },
      { id: 'mi-cita', patientId: 'pac-propio', reason: 'Cita guardada' },
    ]));
    localStorage.setItem('ssb_v2_questions', JSON.stringify([
      { id: 'q-antigua', appointmentId: 'apt-001', text: 'Pregunta antigua' },
      { id: 'q-propia', appointmentId: 'mi-cita', text: 'Pregunta guardada' },
    ]));
  });
  await page.goto('/login');
  const state = await page.evaluate(() => ({
    patients: JSON.parse(localStorage.getItem('ssb_patients_v1')!),
    appointments: JSON.parse(localStorage.getItem('ssb_v2_appointments')!),
    questions: JSON.parse(localStorage.getItem('ssb_v2_questions')!),
    backup: JSON.parse(localStorage.getItem('ssb_archivo_ejemplos_antiguos_v1')!),
  }));
  expect(state.patients.some((p: any) => p.id === 'pac-001')).toBe(false);
  expect(state.patients.find((p: any) => p.id === 'pac-propio').fullName).toBe('Paciente creado');
  expect(state.appointments.find((a: any) => a.id === 'mi-cita').reason).toBe('Cita guardada');
  expect(state.questions.map((q: any) => q.id)).toEqual(['q-propia']);
  expect(state.backup[0].datos.ssb_patients_v1[0].id).toBe('pac-001');
  expect(state.backup[0].datos.ssb_v2_questions[0].id).toBe('q-antigua');
});

test('retira las preguntas de una cita antigua aunque ya no esté en la agenda', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('ssb_v2_questions', JSON.stringify([
      { id: 'q-antigua', appointmentId: 'apt-001', text: 'Ejemplo anterior' },
      { id: 'q-propia', appointmentId: 'cita-actual', text: 'Pregunta guardada' },
    ]));
  });
  await page.goto('/login');
  const state = await page.evaluate(() => ({
    questions: JSON.parse(localStorage.getItem('ssb_v2_questions')!),
    backup: JSON.parse(localStorage.getItem('ssb_archivo_ejemplos_antiguos_v1')!),
  }));
  expect(state.questions.map((q: any) => q.id)).toEqual(['q-propia']);
  expect(state.backup[0].datos.ssb_v2_questions[0].id).toBe('q-antigua');
});
