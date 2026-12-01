import type { DisabilityCategory } from './ai-harness/types';

export interface DisabilityDetail {
  category: DisabilityCategory;
  specific: string;
  percentage: number | null;
}

export const SPECIFIC_DISABILITIES: Record<DisabilityCategory, string[]> = {
  visual: ['Baja visión', 'Ceguera', 'Otra condición visual'],
  auditiva: ['Hipoacusia', 'Sordera', 'Otra condición auditiva'],
  motriz: ['Movilidad reducida', 'Dificultad de motricidad fina', 'Otra condición física'],
  cognitiva: ['Dificultad de memoria', 'Dificultad de comprensión', 'Otra condición cognitiva'],
  habla: ['Dificultad del habla', 'Comunicación no verbal', 'Otra condición de comunicación'],
};

export function percentageError(value: string): string | null {
  if (value.trim() === '') return null;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 && n <= 100
    ? null : 'Escribe un porcentaje entre 0 y 100, o déjalo vacío si no lo conoces.';
}

export function describeDisability(detail: DisabilityDetail): string {
  return `${detail.specific || 'Sin especificar'} · ${detail.percentage === null ? 'Porcentaje no informado' : `${detail.percentage} %`}`;
}
