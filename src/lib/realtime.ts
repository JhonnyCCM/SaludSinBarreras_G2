/**
 * Cliente del canal en tiempo real de la videoconsulta.
 * Modo "agente": WebSocket al agente Rust (backend/agente-ia), que genera glosas LSEc y segmentos de lector.
 * Modo "local": si el agente no está encendido, BroadcastChannel entre pestañas + glosador local reducido.
 */
import { agentBaseUrl } from './ai-harness/providers';

export interface Glosa {
  glosa: string;
  tipo: 'lexica' | 'dactilologia' | 'numero';
  original: string;
  pictograma: string | null;
  duracionMs: number;
}

export interface Oracion {
  glosas: Glosa[];
  pregunta: 'abierta' | 'cerrada' | null;
  expresionFacial: string | null;
}

export interface Traduccion {
  oraciones: Oracion[];
  textoGlosado: string;
  cobertura: number;
  duracionTotalMs: number;
  aviso: string;
}

export interface SegmentoLector {
  texto: string;
  prioridad: 'cortes' | 'urgente';
  hablante: string | null;
  pausaMs: number;
}

/** Señalización WebRTC. El audio y el video viajan entre navegadores, no dentro del mensaje. */
export interface VideoSignal {
  tipo: 'video-signal';
  desde: string;
  destino?: string;
  rol: string;
  nombre: string;
  accion: 'hola' | 'respuesta' | 'oferta' | 'aceptar' | 'candidato' | 'salir';
  descripcion?: RTCSessionDescriptionInit;
  candidato?: RTCIceCandidateInit;
}

export type RoomEvent =
  | VideoSignal
  | { tipo: 'parcial'; hablante: string; texto: string }
  | { tipo: 'transcripcion'; hablante: string; texto: string; ts: string; senas: Traduccion; lector: SegmentoLector[] }
  | { tipo: 'turno'; quien: string; accion: 'pedir' | 'ceder' | 'conceder' | 'senas'; ts: string }
  | { tipo: 'presencia'; rol: string; nombre: string; estado: string; apoyos: string[] }
  | { tipo: 'error'; mensaje: string };

export type OutgoingMessage =
  | VideoSignal
  | { tipo: 'parcial'; hablante: string; texto: string }
  | { tipo: 'transcripcion'; hablante: string; texto: string }
  | { tipo: 'turno'; quien: string; accion: 'pedir' | 'ceder' | 'conceder' | 'senas' }
  | { tipo: 'presencia'; rol: string; nombre: string; estado: string; apoyos?: string[] };

export interface RoomConnection {
  mode: 'agente' | 'local';
  send(msg: OutgoingMessage): void;
  close(): void;
}

// ---------------- Glosador local (respaldo reducido del glosador Rust) ----------------

const FRASES: Array<[string, [string, string | null]]> = [
  ['dificultad para respirar', ['RESPIRAR DIFÍCIL', 'alerta']],
  ['despues del desayuno', ['DESPUÉS DESAYUNO', 'comer']],
  ['antes del desayuno', ['ANTES DESAYUNO', 'comer']],
  ['dolor de estomago', ['DOLOR-ESTÓMAGO', 'dolor']],
  ['dolor de garganta', ['DOLOR-GARGANTA', 'dolor']],
  ['presion arterial', ['PRESIÓN-SANGRE', 'corazon']],
  ['despues de comer', ['DESPUÉS COMER', 'comer']],
  ['todos los dias', ['CADA-DÍA', 'calendario']],
  ['dolor de cabeza', ['DOLOR-CABEZA', 'dolor']],
  ['antes de comer', ['ANTES COMER', 'comer']],
  ['dolor de pecho', ['DOLOR-PECHO', 'alerta']],
  ['lengua de senas', ['LENGUA-SEÑAS', 'manos']],
  ['muchas gracias', ['GRACIAS', null]],
  ['falta de aire', ['RESPIRAR DIFÍCIL', 'alerta']],
  ['por la manana', ['MAÑANA', 'sol']],
  ['en la manana', ['MAÑANA', 'sol']],
  ['buenas tardes', ['BUENAS-TARDES', null]],
  ['cada manana', ['CADA-MAÑANA', 'sol']],
  ['por la noche', ['NOCHE', 'luna']],
  ['por la tarde', ['TARDE', null]],
  ['de inmediato', ['AHORA-MISMO', 'alerta']],
  ['en la noche', ['NOCHE', 'luna']],
  ['buenos dias', ['BUENOS-DÍAS', null]],
  ['cada dia', ['CADA-DÍA', 'calendario']],
  ['otra vez', ['OTRA-VEZ', null]],
  ['de nuevo', ['OTRA-VEZ', null]],
  ['por que', ['POR-QUÉ', null]],
];

const LEX: Record<string, [string, string | null]> = {
  hola: ['HOLA', null], gracias: ['GRACIAS', null], adios: ['ADIÓS', null], chao: ['ADIÓS', null],
  no: ['NO', null], inmediato: ['AHORA-MISMO', 'alerta'], inmediatamente: ['AHORA-MISMO', 'alerta'], enseguida: ['AHORA-MISMO', 'alerta'],
  bien: ['BIEN', null], mal: ['MAL', null], ayuda: ['AYUDAR', null], ayudar: ['AYUDAR', null], ayudo: ['AYUDAR', null],
  esperar: ['ESPERAR', 'reloj'], espere: ['ESPERAR', 'reloj'], espero: ['ESPERAR', 'reloj'],
  doctor: ['MÉDICO', 'medico'], doctora: ['MÉDICO', 'medico'], medico: ['MÉDICO', 'medico'], medica: ['MÉDICO', 'medico'], dr: ['MÉDICO', 'medico'], dra: ['MÉDICO', 'medico'],
  enfermera: ['ENFERMERA', 'medico'], enfermero: ['ENFERMERA', 'medico'], interprete: ['INTÉRPRETE', 'manos'],
  dolor: ['DOLOR', 'dolor'], duele: ['DOLOR', 'dolor'], doler: ['DOLOR', 'dolor'], molestia: ['DOLOR', 'dolor'], molesta: ['DOLOR', 'dolor'],
  fiebre: ['FIEBRE', 'termometro'], temperatura: ['FIEBRE', 'termometro'], cabeza: ['CABEZA', null],
  garganta: ['GARGANTA', null], tos: ['TOS', null], gripe: ['GRIPE', null], resfriado: ['GRIPE', null],
  estomago: ['ESTÓMAGO', null], barriga: ['ESTÓMAGO', null], pecho: ['PECHO', null], espalda: ['ESPALDA', null],
  mareo: ['MAREO', null], mareos: ['MAREO', null], mareado: ['MAREO', null], mareada: ['MAREO', null], cansado: ['CANSADO', null], cansada: ['CANSADO', null],
  presion: ['PRESIÓN', 'corazon'], corazon: ['CORAZÓN', 'corazon'], respirar: ['RESPIRAR', 'alerta'],
  pastilla: ['PASTILLA', 'pastilla'], pastillas: ['PASTILLA', 'pastilla'], tableta: ['PASTILLA', 'pastilla'], tabletas: ['PASTILLA', 'pastilla'],
  jarabe: ['JARABE', 'jarabe'], gotas: ['GOTAS', 'gotas'], inhalador: ['INHALADOR', 'inhalador'],
  medicina: ['MEDICINA', 'pastilla'], medicamento: ['MEDICINA', 'pastilla'], medicamentos: ['MEDICINA', 'pastilla'],
  receta: ['RECETA', 'receta'], dosis: ['DOSIS', 'pastilla'],
  tomar: ['TOMAR', 'pastilla'], tome: ['TOMAR', 'pastilla'], toma: ['TOMAR', 'pastilla'], tomo: ['TOMAR', 'pastilla'],
  aplicar: ['APLICAR', 'gotas'], aplique: ['APLICAR', 'gotas'],
  comer: ['COMER', 'comer'], coma: ['COMER', 'comer'], comida: ['COMER', 'comer'],
  desayuno: ['DESAYUNO', 'comer'], almuerzo: ['ALMUERZO', 'comer'], cena: ['CENA', 'comer'],
  agua: ['AGUA', 'agua'], liquidos: ['AGUA', 'agua'], beber: ['BEBER', 'agua'], beba: ['BEBER', 'agua'],
  dormir: ['DORMIR', 'luna'], duerma: ['DORMIR', 'luna'], descansar: ['DESCANSAR', 'cama'], descanse: ['DESCANSAR', 'cama'], reposo: ['DESCANSAR', 'cama'],
  hoy: ['HOY', 'calendario'], manana: ['MAÑANA', 'sol'], ayer: ['AYER', 'calendario'], ahora: ['AHORA', null],
  noche: ['NOCHE', 'luna'], tarde: ['TARDE', null], dia: ['DÍA', 'calendario'], dias: ['DÍA', 'calendario'],
  semana: ['SEMANA', 'calendario'], semanas: ['SEMANA', 'calendario'], mes: ['MES', 'calendario'], meses: ['MES', 'calendario'],
  hora: ['HORA', 'reloj'], horas: ['HORA', 'reloj'], minuto: ['MINUTO', 'reloj'], minutos: ['MINUTO', 'reloj'], cada: ['CADA', 'reloj'],
  despues: ['DESPUÉS', null], luego: ['DESPUÉS', null], antes: ['ANTES', null],
  cita: ['CITA', 'calendario'], control: ['CONTROL', 'calendario'], consulta: ['CONSULTA', 'medico'],
  hospital: ['HOSPITAL', 'hospital'], clinica: ['HOSPITAL', 'hospital'],
  urgencia: ['URGENCIA', 'alerta'], urgencias: ['URGENCIA', 'alerta'], emergencia: ['URGENCIA', 'alerta'],
  que: ['QUÉ', null], como: ['CÓMO', null], cuando: ['CUÁNDO', null], donde: ['DÓNDE', null], cuanto: ['CUÁNTO', null], quien: ['QUIÉN', null],
  mucho: ['MUCHO', null], mucha: ['MUCHO', null], muchos: ['MUCHO', null], poco: ['POCO', null], poca: ['POCO', null], fuerte: ['FUERTE', null],
  entender: ['ENTENDER', null], entiende: ['ENTENDER', null], entiendo: ['ENTENDER', null], comprendo: ['ENTENDER', null], comprende: ['ENTENDER', null],
  repetir: ['REPETIR', null], repita: ['REPETIR', null], recordar: ['RECORDAR', null], recuerde: ['RECORDAR', null],
  sentir: ['SENTIR', null], siente: ['SENTIR', null], siento: ['SENTIR', null],
  empezar: ['EMPEZAR', null], empezo: ['EMPEZAR', null], empieza: ['EMPEZAR', null], comenzo: ['EMPEZAR', null],
  tener: ['TENER', null], tengo: ['TENER', null], tiene: ['TENER', null], tienen: ['TENER', null],
  poder: ['PODER', null], puedo: ['PODER', null], puede: ['PODER', null], podemos: ['PODER', null],
  necesitar: ['NECESITAR', null], necesito: ['NECESITAR', null], necesita: ['NECESITAR', null],
  ir: ['IR', null], acuda: ['IR', null], acudir: ['IR', null], vaya: ['IR', null],
  volver: ['VOLVER', null], vuelva: ['VOLVER', null], saber: ['SABER', null], sabe: ['SABER', null],
  usted: ['TÚ', null], tu: ['TÚ', null], ustedes: ['TÚ', null], yo: ['YO', null],
  uno: ['1', null], una: ['1', null], dos: ['2', null], tres: ['3', null], cuatro: ['4', null], cinco: ['5', null],
};
const SKIP = new Set('el la los las un una unos unas de del a al en por para con se lo le les me te nos mi mis su sus y e o u pero muy es son esta estan estoy hay va ya'.split(' '));
const TIME = new Set(['HOY', 'MAÑANA', 'AYER', 'AHORA', 'NOCHE', 'TARDE', 'CADA-DÍA', 'CADA-MAÑANA', 'BUENOS-DÍAS', 'BUENAS-TARDES']);
const WH = new Set(['QUÉ', 'CÓMO', 'CUÁNDO', 'DÓNDE', 'CUÁNTO', 'QUIÉN', 'POR-QUÉ']);

const norm = (w: string) => w.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

export function glosarLocal(texto: string): Traduccion {
  const oraciones: Oracion[] = [];
  for (const frase of texto.split(/(?<=[.?!;])/)) {
    const pregunta = /[?¿]/.test(frase);
    const words = frase.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
    const norms = words.map(norm);
    const glosas: Glosa[] = [];
    let i = 0;
    while (i < norms.length) {
      let matchedPhrase = false;
      for (const [phrase, entry] of FRASES) {
        const len = phrase.split(' ').length;
        if (i + len <= norms.length && norms.slice(i, i + len).join(' ') === phrase) {
          glosas.push({ glosa: entry[0], tipo: 'lexica', original: words.slice(i, i + len).join(' '), pictograma: entry[1], duracionMs: 750 });
          i += len;
          matchedPhrase = true;
          break;
        }
      }
      if (matchedPhrase) continue;
      const w = words[i];
      const n = norms[i];
      if (n === 'si') glosas.push({ glosa: w.toLowerCase() === 'sí' ? 'SÍ' : 'SI-CONDICIÓN', tipo: 'lexica', original: w, pictograma: null, duracionMs: 750 });
      else if (/^\d+$/.test(n)) glosas.push({ glosa: n, tipo: 'numero', original: w, pictograma: null, duracionMs: 600 });
      else if (LEX[n]) glosas.push({ glosa: LEX[n][0], tipo: /^\d+$/.test(LEX[n][0]) ? 'numero' : 'lexica', original: w, pictograma: LEX[n][1], duracionMs: 750 });
      else if (!SKIP.has(n) && n.length > 1) {
        const letras = w.toUpperCase().replace(/[^\p{L}]/gu, '').split('');
        glosas.push({ glosa: letras.join('-'), tipo: 'dactilologia', original: w, pictograma: null, duracionMs: 320 * letras.length });
      }
      i += 1;
    }
    if (!glosas.length) continue;
    const time = glosas.filter((g) => TIME.has(g.glosa));
    const wh = pregunta ? glosas.filter((g) => WH.has(g.glosa)) : [];
    const rest = glosas.filter((g) => !TIME.has(g.glosa) && !wh.includes(g));
    const negIndex = rest.findIndex((g) => g.glosa === 'NO');
    const finalNeg: Glosa[] = negIndex >= 0 && rest.length > 1 ? rest.splice(negIndex, 1) : [];
    oraciones.push({
      glosas: [...time, ...rest, ...finalNeg, ...wh],
      pregunta: pregunta ? (wh.length ? 'abierta' : 'cerrada') : null,
      expresionFacial: pregunta ? (wh.length ? 'Cejas fruncidas durante la pregunta.' : 'Cejas levantadas (pregunta de sí o no).') : null,
    });
  }
  const all = oraciones.flatMap((o) => o.glosas);
  return {
    oraciones,
    textoGlosado: oraciones.map((o) => o.glosas.map((g) => g.glosa).join(' ') + (o.pregunta ? '?' : '')).join(' // '),
    cobertura: all.length ? Math.round((all.filter((g) => g.tipo !== 'dactilologia').length / all.length) * 100) / 100 : 0,
    duracionTotalMs: all.reduce((s, g) => s + g.duracionMs, 0) + 400 * oraciones.length,
    aviso: 'Glosas de respaldo generadas en el navegador (agente Rust apagado). No reemplazan al intérprete acreditado.',
  };
}

function lectorLocal(texto: string, hablante: string): SegmentoLector[] {
  const expanded = texto
    .replace(/\bDra\./gi, 'doctora')
    .replace(/\bDr\./gi, 'doctor')
    .replace(/(\d)\s*mg\b/gi, '$1 miligramos')
    .replace(/(\d)\s*ml\b/gi, '$1 mililitros');
  return expanded
    .split(/(?<=[.?!;])\s+/)
    .filter((s) => s.trim())
    .map((s, i, arr) => ({
      texto: i === 0 ? `${hablante}: ${s}` : s,
      prioridad: /urgencia|emergencia|alarma|de inmediato/i.test(s) ? 'urgente' : 'cortes',
      hablante,
      pausaMs: i + 1 === arr.length ? 0 : 300,
    }));
}

function localEvent(msg: OutgoingMessage): RoomEvent {
  const ts = new Date().toISOString();
  if (msg.tipo === 'video-signal') return msg;
  if (msg.tipo === 'parcial') return msg;
  if (msg.tipo === 'transcripcion') {
    return { ...msg, ts, senas: glosarLocal(msg.texto), lector: lectorLocal(msg.texto, msg.hablante) };
  }
  if (msg.tipo === 'turno') return { ...msg, ts };
  return { ...msg, apoyos: msg.apoyos ?? [] };
}

// El agente instalado ya retransmite presencia arbitraria. Reservamos un canal interno
// para señalización, conservando compatibilidad sin interrumpir el agente en ejecución.
const SIGNAL_ROLE = '__ssb_video_v1__';
function toWireMessage(msg: OutgoingMessage): object {
  return msg.tipo === 'video-signal'
    ? { tipo: 'presencia', rol: SIGNAL_ROLE, nombre: JSON.stringify(msg), estado: 'senal', apoyos: [] }
    : msg;
}

function fromWireMessage(raw: unknown): RoomEvent | null {
  if (!raw || typeof raw !== 'object') return null;
  const event = raw as Record<string, unknown>;
  if (event.tipo === 'presencia' && event.rol === SIGNAL_ROLE) {
    try {
      if (typeof event.nombre !== 'string' || event.nombre.length > 100_000) return null;
      const signal = JSON.parse(event.nombre) as VideoSignal;
      if (signal.tipo !== 'video-signal' || typeof signal.desde !== 'string' || typeof signal.rol !== 'string' || typeof signal.nombre !== 'string' || !['hola', 'respuesta', 'oferta', 'aceptar', 'candidato', 'salir'].includes(signal.accion)) return null;
      return signal;
    } catch { return null; }
  }
  return raw as RoomEvent;
}

// ---------------- Conexión ----------------

function connectLocal(roomId: string, onEvent: (e: RoomEvent) => void): RoomConnection {
  const channel = new BroadcastChannel(`ssb-sala-${roomId}`);
  channel.onmessage = (e) => onEvent(e.data as RoomEvent);
  return {
    mode: 'local',
    send(msg) {
      const ev = localEvent(msg);
      channel.postMessage(ev);
      onEvent(ev); // BroadcastChannel no entrega el mensaje a la misma pestaña
    },
    close: () => channel.close(),
  };
}

/** Conecta a la sala: intenta el agente Rust durante 1,5 s y, si no responde, usa el modo local. */
export function connectRoom(roomId: string, onEvent: (e: RoomEvent) => void): Promise<RoomConnection> {
  return new Promise((resolve) => {
    let settled = false;
    const fallback = () => {
      if (settled) return;
      settled = true;
      resolve(connectLocal(roomId, onEvent));
    };
    try {
      const url = `${agentBaseUrl().replace(/^http/, 'ws')}/v1/tiempo-real?sala=${encodeURIComponent(roomId)}`;
      const ws = new WebSocket(url);
      const timer = window.setTimeout(() => {
        ws.close();
        fallback();
      }, 1500);
      ws.onopen = () => {
        window.clearTimeout(timer);
        if (settled) return ws.close();
        settled = true;
        ws.onmessage = (e) => {
          try { const event = fromWireMessage(JSON.parse(e.data)); if (event) onEvent(event); } catch { /* Mensaje inválido. */ }
        };
        resolve({ mode: 'agente', send: (msg) => { if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(toWireMessage(msg))); }, close: () => ws.close() });
      };
      ws.onerror = () => {
        window.clearTimeout(timer);
        fallback();
      };
    } catch {
      fallback();
    }
  });
}
