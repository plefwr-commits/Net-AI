// Stage 53: Chef mode on the Lock Screen, in Spanish. Same keys as
// ../cookAlongCopy.ts.

import type { cookAlongCopy } from '../cookAlongCopy.ts';
import type { Widen } from '../types.ts';

const grams = (n: number) => `${Math.round(n)}g`;

export const cookAlongCopyEs: Widen<typeof cookAlongCopy> = {
  title: 'Modo chef',
  stepOf: (n: number, total: number) => `Paso ${n} de ${total}`,
  stepShort: (n: number, total: number) => `${n}/${total}`,
  lastStep: '¡Último paso!',
  protein: (g: number) => `+${grams(g)} de proteína`,
  proteinShort: (g: number) => `+${grams(g)}`,
  timer: 'Temporizador',
  paused: 'En pausa',
  timeUp: '¡Se acabó el tiempo!',
  doneAt: (clock: string) => `El temporizador termina a las ${clock}`,
  pausedAt: (time: string) => `Temporizador en pausa en ${time}`,
  timeUpLine: '¡Se acabó el tiempo! Échale un ojo.',
  plated: '¡Servido!',
  platedLine: (g: number) => `Regístralo para sumar +${grams(g)} de proteína`,
  liveIos: 'En vivo en tu pantalla bloqueada',
  liveAndroid: 'En vivo en tus notificaciones',
  liveHint: 'Bloquea el teléfono. Tu paso y tu temporizador siguen ahí.',
};
