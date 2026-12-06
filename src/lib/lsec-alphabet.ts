/** Separa texto en las unidades del alfabeto manual de referencia; no genera señas. */
export function spellingTokens(text: string): string[] {
  const clean = text.toLocaleUpperCase('es')
    .replace(/[ÁÀÂÄ]/g, 'A').replace(/[ÉÈÊË]/g, 'E')
    .replace(/[ÍÌÎÏ]/g, 'I').replace(/[ÓÒÔÖ]/g, 'O')
    .replace(/[ÚÙÛÜ]/g, 'U');
  return clean.match(/CH|LL|RR|[A-ZÑ]/g) ?? [];
}

// Bosquejos gráficos originales para el prototipo; requieren validación por la comunidad sorda.
// Orden de dedos: índice, medio, anular y meñique. Las letras móviles se marcan por separado.
type Finger = 'up' | 'fold' | 'hook';
type HandPose = { fingers: [Finger, Finger, Finger, Finger]; thumb: 'out' | 'fold' | 'ring'; angle?: number; shape?: 'c' | 'o'; motion?: 'arc' | 'side' | 'zigzag'; spread?: boolean; crossed?: boolean };
const f = 'fold' as const, u = 'up' as const, h = 'hook' as const;
export const HAND_POSES: Record<string, HandPose> = {
  A: { fingers: [f,f,f,f], thumb: 'out' }, B: { fingers: [u,u,u,u], thumb: 'fold' },
  C: { fingers: [h,h,h,h], thumb: 'out', shape: 'c' }, CH: { fingers: [u,u,f,f], thumb: 'out', angle: 75, spread: true },
  D: { fingers: [u,f,f,f], thumb: 'ring' }, E: { fingers: [h,h,h,h], thumb: 'fold' },
  F: { fingers: [f,u,u,u], thumb: 'ring', spread: true }, G: { fingers: [u,f,f,f], thumb: 'out', angle: 90 },
  H: { fingers: [u,u,f,f], thumb: 'fold', angle: 90 }, I: { fingers: [f,f,f,u], thumb: 'fold' },
  J: { fingers: [f,f,f,u], thumb: 'fold', motion: 'arc' }, K: { fingers: [u,u,f,f], thumb: 'out', spread: true },
  L: { fingers: [u,f,f,f], thumb: 'out' }, LL: { fingers: [u,f,f,f], thumb: 'out', motion: 'side' },
  M: { fingers: [h,h,h,f], thumb: 'fold', angle: 180 }, N: { fingers: [h,h,f,f], thumb: 'fold', angle: 180 },
  Ñ: { fingers: [h,h,f,f], thumb: 'fold', angle: 180, motion: 'side' }, O: { fingers: [h,h,h,h], thumb: 'ring', shape: 'o' },
  P: { fingers: [u,u,f,f], thumb: 'out', angle: 180, spread: true }, Q: { fingers: [u,f,f,f], thumb: 'out', angle: 180 },
  R: { fingers: [u,u,f,f], thumb: 'fold', crossed: true }, RR: { fingers: [u,u,f,f], thumb: 'fold', crossed: true, motion: 'side' },
  S: { fingers: [f,f,f,f], thumb: 'fold' }, T: { fingers: [u,f,f,u], thumb: 'fold' },
  U: { fingers: [u,u,f,f], thumb: 'fold' }, V: { fingers: [u,u,f,f], thumb: 'fold', spread: true },
  W: { fingers: [u,u,u,f], thumb: 'fold', spread: true }, X: { fingers: [h,f,f,f], thumb: 'fold' },
  Y: { fingers: [f,f,f,u], thumb: 'out' }, Z: { fingers: [u,f,f,f], thumb: 'fold', motion: 'zigzag' },
};

/** SVG esquemático, no validado como representación lingüística. */
export function experimentalHandSvg(letter: string): string | null {
  const pose = HAND_POSES[letter];
  if (!pose) return null;
  const digit = (x: number, state: Finger, index: number) => {
    const shift = pose.spread ? (index - 1.5) * 3 : 0;
    if (state === 'up') return `<rect x="${x + shift}" y="${index === 1 ? 9 : 16}" width="12" height="63" rx="6"/>`;
    if (state === 'hook') return `<path d="M${x} 71 V48 Q${x} 37 ${x + 7} 38 Q${x + 14} 39 ${x + 13} 49 L${x + 12} 59"/>`;
    return `<rect x="${x}" y="56" width="13" height="22" rx="6"/>`;
  };
  const digits = pose.fingers.map((state, index) => digit(39 + index * 12, state, index)).join('');
  const thumb = pose.thumb === 'out' ? '<path d="M42 91 Q31 89 21 70 Q17 63 12 66 Q7 69 13 79 L32 108"/>'
    : pose.thumb === 'ring' ? '<path d="M38 97 Q42 78 57 64 Q64 59 69 65 Q73 70 67 75 L55 90"/><circle cx="62" cy="68" r="7" fill="#e4f5f5"/>'
    : '<path d="M37 95 Q53 83 69 84 Q77 85 75 91 Q73 96 66 96 L50 99"/>';
  const special = pose.shape === 'c' ? '<path d="M78 45 Q51 25 35 48 Q24 65 30 92 Q35 114 61 119 Q72 119 76 111 Q77 104 69 102 Q53 102 49 90 Q45 72 54 62 Q60 56 73 62 Q81 64 83 57 Q85 50 78 45Z"/>'
    : pose.shape === 'o' ? '<path fill-rule="evenodd" d="M60 29 Q88 29 94 66 L91 111 Q89 128 76 130 L49 130 Q34 126 31 108 L28 68 Q32 31 60 29Z M61 53 Q48 53 47 69 Q47 83 61 84 Q75 83 75 69 Q74 53 61 53Z"/>'
    : `${digits}<path d="M37 72 Q36 64 44 63 L82 63 Q90 64 91 73 L89 110 Q88 122 80 128 L46 128 Q36 120 35 107Z"/>${thumb}${pose.crossed ? '<path d="M48 19 L63 62 M63 18 L49 62" fill="none" stroke="#9c604a" stroke-width="3"/>' : ''}`;
  return `<g transform="rotate(${pose.angle ?? 0} 60 75)" fill="#edb798" stroke="#985e4b" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">${special}</g>`;
}
