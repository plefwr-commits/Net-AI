// Stage 56: streak freezes in Spanish (protectores de racha). Same keys as ../freezeCopy.ts.

import type { freezeCopy } from '../freezeCopy.ts';
import type { Widen } from '../types.ts';

export const freezeCopyEs: Widen<typeof freezeCopy> = {
  // ---------- Next to the flame
  crystalsLabel: (held: number, max: number) => `${held} de ${max} protectores de racha`,
  openHint: 'Abre los protectores de racha',

  // ---------- The sheet
  title: 'Protectores de racha',
  eyebrow: 'Tu racha, cubierta',
  held: (held: number, max: number) => (held === 0 ? 'Sin protectores por ahora' : `Tienes ${held} de ${max}`),
  next: (days: number) => (days === 1 ? 'Con 1 día más seguido ganas tu próximo protector' : `Con ${days} días más seguidos ganas tu próximo protector`),
  full: (max: number) => `Tienes los ${max}. Tu racha está cubierta.`,
  meterLabel: (done: number, every: number) => `${done} de ${every} días hacia tu próximo protector`,
  howTitle: 'Cómo funcionan',
  howUse: 'Un día tranquilo sin comidas registradas usa un protector. Tu racha sigue.',
  howEarn: (every: number) => `Cada ${every} días seguidos ganas uno.`,
  howKeep: (max: number) => `Guarda hasta ${max}. Nunca caducan y nunca se venden.`,
  howTwo: 'Dos días tranquilos seguidos terminan una racha, así que un protector solo se usa cuando la salva.',
  savedCount: (n: number) => (n === 1 ? 'Un protector ya salvó tu racha una vez' : `Los protectores ya salvaron tu racha ${n} veces`),
  logButton: 'Registrar una comida',
  close: 'Cerrar',

  // ---------- A freeze earned
  earnedTitle: '¡Protector ganado!',
  earnedBody: (streak: number, held: number, max: number) => `${streak} días seguidos. Tienes ${held} de ${max}, así que un día tranquilo no romperá tu racha.`,

  // ---------- A freeze that saved the streak
  stageLabel: 'La escarcha envuelve tu llama y luego se rompe',
  savedEyebrow: 'Protector usado',
  savedTitle: (days: number) => `¡Tu racha de ${days} días está a salvo!`,
  savedYesterday: 'Ayer',
  savedBodyYesterday: 'Un protector cubrió ayer. Registra una comida hoy para seguir.',
  savedBodyDay: (weekday: string) => `Un protector cubrió el ${weekday}. Registra una comida hoy para seguir.`,
  savedBodyLogged: 'Un protector cubrió tu día tranquilo, y hoy ya cuenta.',
  savedHeld: (held: number) => (held === 1 ? '1 protector más listo para la próxima' : `${held} protectores más listos para la próxima`),
  savedNone: (every: number) => `Sin protectores por ahora. Con ${every} días seguidos ganas el próximo.`,
  keepGoing: '¡A seguir!',
  nice: '¡Genial!',
  later: 'Más tarde',
};
