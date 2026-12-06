import { availableSlots, appointments, childrenDemoAppointments } from './appointments';
import { isoDate } from './db';
import { pediatrician, professionals, workDays } from './professionals';
import { getPatients } from '../store';
import { retireLegacyExamples } from './retire-legacy';

/** Incorpora los nuevos ejemplos una sola vez sin restablecer datos del navegador. */
export function ensureDemoData(): void {
  if (typeof window === 'undefined') return;
  retireLegacyExamples();
  const key = 'ssb_v2_demo_pediatria_2026';
  if (localStorage.getItem(key)) {
    ensureMateoAppointment();
    return;
  }

  const general = professionals.get('prof-001');
  if (general?.registry === 'MSP-130982' && general.specialty === 'Medicina Familiar') {
    professionals.update(general.id, { specialty: 'Medicina General' });
  }
  const psychology = professionals.get('prof-002');
  if (psychology?.registry === 'MSP-118455' && psychology.specialty === 'Neurología y Rehabilitación') {
    professionals.update(psychology.id, { specialty: 'Psicología' });
  }
  if (!professionals.get(pediatrician.id) && !professionals.all().some((p) => p.registry === pediatrician.registry)) {
    professionals.insert(pediatrician);
  }
  if (professionals.get(pediatrician.id)?.registry === pediatrician.registry && !workDays.where((d) => d.professionalId === pediatrician.id).length) {
    for (let day = 0; day <= 3; day++) {
      const id = `wd-p${day}`;
      if (!workDays.get(id)) workDays.insert({ id, professionalId: pediatrician.id, date: isoDate(day), start: '08:00', end: '13:00' });
    }
  }

  const patients = getPatients();
  for (const apt of childrenDemoAppointments()) {
    const child = patients.find((p) => p.id === apt.patientId);
    const expectedUser = `990000000${apt.id.slice(-1)}`;
    const doctor = professionals.get(apt.professionalId);
    if (appointments.get(apt.id) || child?.cedula !== expectedUser || doctor?.specialty !== apt.specialty) continue;
    const dates = [...new Set(workDays.where((d) => d.professionalId === apt.professionalId && d.date >= isoDate(0)).map((d) => d.date))].sort();
    for (const date of dates) {
      const slots = availableSlots(apt.professionalId, date, apt.type);
      if (!slots.length) continue;
      appointments.insert({ ...apt, date, time: slots.includes(apt.time) ? apt.time : slots[0] });
      break;
    }
  }
  localStorage.setItem(key, '1');
  ensureMateoAppointment();
}

/** Actualiza la cita de ejemplo de Mateo sin borrar las demás citas del navegador. */
function ensureMateoAppointment(): void {
  const key = 'ssb_v2_demo_mateo_general_20261206';
  if (localStorage.getItem(key)) return;
  localStorage.setItem(key, '1');
  const previous = appointments.get('apt-demo-nino-1');
  const child = getPatients().find((p) => p.id === 'pac-demo-nino-1' && p.cedula === '9900000001');
  const doctor = professionals.get('prof-001');
  if (!child || doctor?.registry !== 'MSP-130982') return;
  const example = childrenDemoAppointments()[0];
  if (!previous) {
    appointments.insert(example);
  } else if (previous.patientId === child.id && previous.professionalId === 'prof-003' && previous.reason === 'Consulta pediátrica de ejemplo' && previous.status === 'CONFIRMADA') {
    appointments.update(previous.id, { professionalId: example.professionalId, specialty: example.specialty, date: example.date, time: example.time, durationMin: example.durationMin, type: example.type, reason: example.reason });
  }
}
