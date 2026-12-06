/** Retira de la demo los cuatro pacientes antiguos y guarda un respaldo local de sus datos. */
export function retireLegacyExamples(): void {
  if (typeof window === 'undefined') return;
  const marker = 'ssb_v2_ejemplos_antiguos_retirados_v1';
  const backupKey = 'ssb_archivo_ejemplos_antiguos_v1';
  try {
    if (localStorage.getItem(marker)) return;
    const legacy: Record<string, string> = {
      'pac-001': '1314567890', 'pac-002': '1308745123',
      'pac-003': '1309988776', 'pac-004': '1311122233',
    };
    const readArray = (key: string): Record<string, unknown>[] => {
      const value = localStorage.getItem(key);
      if (!value) return [];
      const parsed: unknown = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    };
    const patients = readArray('ssb_patients_v1');
    // Si alguien reutilizó un ID para otra persona, se conserva esa ficha y sus datos.
    const legacyIds = new Set(Object.entries(legacy).filter(([id, cedula]) => {
      const existing = patients.find((patient) => patient.id === id);
      return !existing || existing.cedula === cedula;
    }).map(([id]) => id));
    const oldNames = patients.filter((p) => legacyIds.has(String(p.id))).map((p) => String(p.fullName ?? '')).filter(Boolean);
    const appointments = readArray('ssb_v2_appointments');
    const oldAppointments = new Set(appointments.filter((a) => legacyIds.has(String(a.patientId))).map((a) => String(a.id)));
    // También retirar transcripciones o preguntas huérfanas de citas de ejemplo ya borradas.
    for (const id of ['apt-000', 'apt-001', 'apt-002', 'apt-003', 'apt-004', 'apt-005']) {
      if (!appointments.some((a) => a.id === id)) oldAppointments.add(id);
    }
    const prescriptions = readArray('ssb_v2_prescriptions');
    const oldPrescriptions = new Set(prescriptions.filter((p) => legacyIds.has(String(p.patientId)) || oldAppointments.has(String(p.appointmentId))).map((p) => String(p.id)));
    const keys = [
      'ssb_patients_v1', 'ssb_v2_appointments', 'ssb_v2_questions', 'ssb_v2_transcripts',
      'ssb_v2_summaries', 'ssb_v2_clinical_records', 'ssb_v2_access_logs', 'ssb_v2_grants',
      'ssb_v2_incidents', 'ssb_v2_service_closures', 'ssb_v2_prescriptions', 'ssb_v2_reminders',
      'ssb_v2_interpreter_requests', 'ssb_v2_notifications',
    ];
    const removed: Record<string, Record<string, unknown>[]> = {};
    const remaining: Record<string, Record<string, unknown>[]> = {};
    for (const key of keys) {
      if (!localStorage.getItem(key)) continue;
      const items = readArray(key);
      const matches = (item: Record<string, unknown>) =>
        (key === 'ssb_patients_v1' && legacyIds.has(String(item.id))) ||
        legacyIds.has(String(item.patientId)) || legacyIds.has(String(item.userId)) ||
        oldAppointments.has(String(item.appointmentId)) ||
        (['ssb_v2_transcripts', 'ssb_v2_summaries', 'ssb_v2_service_closures'].includes(key) && oldAppointments.has(String(item.id))) ||
        oldPrescriptions.has(String(item.prescriptionId)) ||
        (key === 'ssb_v2_notifications' && typeof item.message === 'string' && oldNames.some((name) => (item.message as string).includes(name)));
      const archived = items.filter(matches);
      if (archived.length) { removed[key] = archived; remaining[key] = items.filter((item) => !matches(item)); }
    }
    // Se guarda el respaldo antes de modificar colecciones, para no perder datos guardados.
    if (Object.keys(removed).length) {
      const previous = localStorage.getItem(backupKey);
      const archive = previous ? JSON.parse(previous) as Array<unknown> : [];
      localStorage.setItem(backupKey, JSON.stringify([...archive, { fecha: new Date().toISOString(), datos: removed }]));
      for (const [key, items] of Object.entries(remaining)) localStorage.setItem(key, JSON.stringify(items));
    }
    const sessionRaw = localStorage.getItem('ssb_session_v1');
    if (sessionRaw && legacyIds.has(String((JSON.parse(sessionRaw) as { userId?: string }).userId))) localStorage.removeItem('ssb_session_v1');
    localStorage.setItem(marker, '1');
  } catch {
    // Si el navegador no permite respaldar, se conservan los datos existentes.
  }
}
