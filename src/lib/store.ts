import { runDeterministicFallback } from './ai-harness/providers';
import { supportsFor, type SupportKey } from './supports';
import { retireLegacyExamples } from './data/retire-legacy';
import type { DisabilityDetail } from './disability-profile';
import type {
  AnalyzeAccessibilityNeedsOutput,
  CommunicationPreferences,
  ConnectivityLevel,
  DisabilityCategory,
} from './ai-harness/types';

export interface RegisteredPatient {
  id: string;
  fullName: string;
  cedula: string;
  age: number;
  phone: string;
  supportContact: string;
  connectivity: ConnectivityLevel;
  disabilities: DisabilityCategory[];
  disabilityDetails: string;
  disabilityProfile?: DisabilityDetail[];
  assistiveTech: string[];
  preferences: CommunicationPreferences;
  /** Apoyos habilitados según su discapacidad (RF-01, tabla del F4) */
  supports: SupportKey[];
  email?: string;
  password?: string;
  consentAccepted: boolean;
  createdAt: string;
  aiAccessibilityBrief: AnalyzeAccessibilityNeedsOutput;
}

const PATIENTS_KEY = 'ssb_patients_v1';

function buildSeedPatients(): RegisteredPatient[] {
  const rawSeeds: Array<Omit<RegisteredPatient, 'aiAccessibilityBrief' | 'supports'>> = [];
  rawSeeds.push(
    {
      id: 'pac-demo-nino-1', fullName: 'Mateo Pérez', cedula: '9900000001', age: 8,
      phone: '0990000001', supportContact: 'Lucía Pérez (madre) - 0990000001', connectivity: 'media',
      disabilities: ['auditiva'], disabilityDetails: 'Sordera; utiliza apoyos visuales y Lengua de Señas Ecuatoriana.',
      assistiveTech: ['Subtítulos', 'Lengua de Señas Ecuatoriana'],
      preferences: { subtitles: true, lsecInterpreter: true, ttsAudio: false, easyReadPictograms: false,
        highContrast: false, fontScale: 1, remindersVisual: true, remindersVibration: true, remindersAudio: false },
      consentAccepted: true, createdAt: '2026-12-06T12:00:00.000Z',
    },
    ...[
      { id: 'pac-demo-nino-2', fullName: 'Sofía Torres', cedula: '9900000002', age: 7, contact: 'Ana Torres (madre)' },
      { id: 'pac-demo-nino-3', fullName: 'Daniel Ruiz', cedula: '9900000003', age: 10, contact: 'Luis Ruiz (padre)' },
    ].map((child) => ({
      id: child.id, fullName: child.fullName, cedula: child.cedula, age: child.age,
      phone: '0990000002', supportContact: `${child.contact} - 0990000002`, connectivity: 'media' as const,
      disabilities: [], disabilityDetails: 'Sin discapacidad registrada.', assistiveTech: [],
      preferences: { subtitles: false, lsecInterpreter: false, ttsAudio: false, easyReadPictograms: false,
        highContrast: false, fontScale: 1, remindersVisual: true, remindersVibration: false, remindersAudio: false },
      consentAccepted: true, createdAt: '2026-12-06T12:00:00.000Z',
    })),
  );
  return rawSeeds.map((seed) => ({
    ...seed,
    supports: supportsFor(seed.disabilities),
    aiAccessibilityBrief: runDeterministicFallback('ANALYZE_ACCESSIBILITY_NEEDS', {
      patientName: seed.fullName,
      age: seed.age,
      disabilities: seed.disabilities,
      disabilityDetails: seed.disabilityDetails,
      assistiveTech: seed.assistiveTech,
      communicationPreferences: seed.preferences,
      connectivity: seed.connectivity,
    }),
  }));
}

function safeRead<T>(key: string, fallbackFactory: () => T): T {
  if (typeof window === 'undefined') return fallbackFactory();
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) {
      const seed = fallbackFactory();
      window.localStorage.setItem(key, JSON.stringify(seed));
      return seed;
    }
    return JSON.parse(raw) as T;
  } catch {
    return fallbackFactory();
  }
}

function safeWrite<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    throw new Error('No se pudo guardar en este navegador. Revisa el espacio o los permisos de almacenamiento.');
  }
}

export function getPatients(): RegisteredPatient[] {
  retireLegacyExamples();
  const list = safeRead<RegisteredPatient[]>(PATIENTS_KEY, buildSeedPatients);
  // Incorporar ejemplos nuevos sin modificar ni reemplazar las fichas guardadas.
  const additions = buildSeedPatients().filter((p) =>
    p.id.startsWith('pac-demo-nino-') &&
    !list.some((existing) => existing.id === p.id || existing.cedula === p.cedula));
  if (additions.length) {
    const updated = [...list, ...additions];
    safeWrite(PATIENTS_KEY, updated);
    return updated;
  }
  return list;
}

export function getPatient(id: string): RegisteredPatient | undefined {
  const p = getPatients().find((x) => x.id === id);
  // Registros guardados antes de existir `supports` se completan con la tabla del F4.
  return p ? { ...p, supports: p.supports ?? supportsFor(p.disabilities) } : undefined;
}

export function addPatient(patient: RegisteredPatient): RegisteredPatient[] {
  const list = getPatients();
  const updated = [patient, ...list];
  safeWrite(PATIENTS_KEY, updated);
  return updated;
}

/** Conserva los registros previos; no se inventan porcentajes al migrar. */
export function updatePatientProfile(id: string, patch: Pick<RegisteredPatient, 'disabilities' | 'disabilityDetails' | 'disabilityProfile' | 'supports' | 'preferences'>): void {
  const patients = getPatients();
  if (!patients.some((p) => p.id === id)) throw new Error('Paciente no encontrado.');
  safeWrite(PATIENTS_KEY, patients.map((p) => p.id === id ? {
    ...p, ...patch,
    assistiveTech: patch.supports,
    aiAccessibilityBrief: runDeterministicFallback('ANALYZE_ACCESSIBILITY_NEEDS', {
      patientName: p.fullName, age: p.age, disabilities: patch.disabilities,
      disabilityDetails: patch.disabilityDetails, assistiveTech: patch.supports,
      communicationPreferences: patch.preferences, connectivity: p.connectivity,
    }),
  } : p));
  window.dispatchEvent(new CustomEvent('ssb:profile-changed'));
}

export function resetPatientsSeed(): RegisteredPatient[] {
  const seeds = buildSeedPatients();
  safeWrite(PATIENTS_KEY, seeds);
  return seeds;
}

export const DISABILITY_LABELS: Record<DisabilityCategory, string> = {
  auditiva: 'Auditiva (Sordera / Hipoacusia)',
  visual: 'Visual (Ceguera / Baja visión)',
  motriz: 'Motriz / Física',
  cognitiva: 'Cognitiva / Comprensión',
  habla: 'Del Habla / Comunicación verbal',
};
