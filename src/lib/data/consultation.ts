/**
 * Contenido de la consulta.
 * RF-04 preguntas del paciente (texto, voz o señas) · RF-13 el profesional las marca como respondidas
 * RF-07 transcripción descargable · RF-14 borrador IA firmado · RF-05 el paciente ve solo lo firmado.
 */
import type { OrganizedQuestionItem, SummarizeMedicalIndicationsOutput } from '../ai-harness/types';
import { collection, uid } from './db';
import { notify } from './notifications';

export type QuestionMode = 'texto' | 'voz' | 'señas';

export interface Question {
  id: string;
  appointmentId: string;
  text: string;
  mode: QuestionMode;
  createdAt: string;
  priority?: OrganizedQuestionItem['priority'];
  category?: OrganizedQuestionItem['category'];
  answered: boolean;
}

export interface TranscriptLine {
  at: string;
  speaker: string;
  text: string;
}

export interface Transcript {
  id: string; // = appointmentId
  lines: TranscriptLine[];
}

export interface ConsultSummary {
  id: string; // = appointmentId
  patientId: string;
  status: 'BORRADOR' | 'FIRMADO';
  data: SummarizeMedicalIndicationsOutput;
  provider: string;
  signedBy?: string;
  signedAt?: string;
}

export const questions = collection<Question>('questions', () => []);
export const transcripts = collection<Transcript>('transcripts', () => []);
export const summaries = collection<ConsultSummary>('summaries', () => []);

// ---------- Preguntas ----------
export const questionsOf = (appointmentId: string) =>
  questions.where((q) => q.appointmentId === appointmentId).sort((a, b) => a.createdAt.localeCompare(b.createdAt));

export function addQuestion(appointmentId: string, text: string, mode: QuestionMode): Question {
  return questions.insert({ id: uid('q'), appointmentId, text, mode, createdAt: new Date().toISOString(), answered: false });
}

export const setAnswered = (id: string, answered: boolean) => questions.update(id, { answered });

// ---------- Transcripción ----------
export function appendTranscript(appointmentId: string, speaker: string, text: string): void {
  const line = { at: new Date().toISOString(), speaker, text };
  if (transcripts.get(appointmentId)) transcripts.update(appointmentId, (t) => ({ lines: [...t.lines, line] }));
  else transcripts.insert({ id: appointmentId, lines: [line] });
}

export function transcriptText(appointmentId: string): string {
  const t = transcripts.get(appointmentId);
  if (!t) return '';
  return t.lines
    .map((l) => `[${new Date(l.at).toLocaleTimeString('es-EC', { hour: '2-digit', minute: '2-digit' })}] ${l.speaker}: ${l.text}`)
    .join('\n');
}

// ---------- Resumen ----------
export function saveDraft(appointmentId: string, patientId: string, data: SummarizeMedicalIndicationsOutput, provider: string): void {
  const draft: ConsultSummary = { id: appointmentId, patientId, status: 'BORRADOR', data, provider };
  if (summaries.get(appointmentId)) summaries.update(appointmentId, draft);
  else summaries.insert(draft);
}

export function signSummary(appointmentId: string, signer: string, data: SummarizeMedicalIndicationsOutput): void {
  const s = summaries.update(appointmentId, { status: 'FIRMADO', data, signedBy: signer, signedAt: new Date().toISOString() });
  if (s) notify('paciente', s.patientId, 'Tu médico firmó el resumen de indicaciones. Ya puedes consultarlo.');
}

/** RF-05: el paciente solo recibe resúmenes firmados. */
export const signedSummariesOf = (patientId: string) =>
  summaries.where((s) => s.patientId === patientId && s.status === 'FIRMADO').sort((a, b) => (b.signedAt ?? '').localeCompare(a.signedAt ?? ''));
