// Stage 53: the home screen widget's words in Spanish. Same keys as
// ../widgetCopy.ts, and like it, imports nothing the widget can't reach (the
// type imports below are gone once it compiles).

import type { widgetCopy } from '../widgetCopy.ts';
import type { Widen } from '../types.ts';

const grams = (n: number) => `${Math.round(n)}g`;

export const widgetCopyEs: Widen<typeof widgetCopy> = {
  name: 'Proteína de hoy',
  description: 'Tu anillo de proteína y tu racha, en tu pantalla de inicio.',
  title: 'Proteína',
  grams: (n: number) => grams(n),
  of: (targetG: number) => `de ${grams(targetG)}`,
  percent: (n: number) => `${Math.round(n)}%`,
  start: 'El primer bocado empieza el anillo',
  fresh: 'Día nuevo, anillo nuevo',
  next: (dish: string, g: number) => `Sigue +${grams(g)}: ${dish}`,
  toGo: (n: number) => `Faltan ${grams(n)}`,
  hit: '¡Objetivo logrado!',
  hitLines: ['¡Objetivo logrado! Día fuerte.', '¡Objetivo logrado! Proteína asegurada.', '¡Objetivo logrado! Eso es ganar.', '¡Objetivo logrado! Sigue así.'],
  inline: (g: number, targetG: number) => `${grams(g)} de ${grams(targetG)} de proteína`,
  inlineHit: (g: number) => `${grams(g)} de proteína, objetivo logrado`,
  streakDays: (days: number) => (days === 1 ? 'Racha de 1 día' : `Racha de ${days} días`),
  noStreak: 'Registra para encenderla',
  log: 'Registrar',
  say: 'Dilo',
  signedOut: {
    of: 'proteína',
    line: 'Abre Net AI para empezar tu anillo',
  },
  settings: {
    title: 'Widget de pantalla de inicio',
    body: 'Tu anillo de proteína y tu racha en tu pantalla de inicio. Se llena cada vez que registras.',
    preview: 'Vista previa',
    howTo: 'Agrégalo',
    iosSteps: [
      'Mantén presionado un espacio vacío de tu pantalla de inicio hasta que las apps se muevan.',
      'Toca Editar y luego Agregar widget.',
      'Busca Net AI, elige un tamaño y toca Agregar widget.',
    ],
    iosLock: 'En la pantalla bloqueada: mantenla presionada, toca Personalizar y luego la fila de widgets.',
    iosTap: 'Toca el anillo para abrir Hoy. El ancho tiene los botones Registrar y Dilo.',
    androidSteps: ['Mantén presionado un espacio vacío de tu pantalla de inicio.', 'Toca Widgets.', 'Busca Net AI y arrastra Proteína de hoy a su lugar.'],
    androidTap: 'Se actualiza cada vez que abres Net AI y registras.',
  },
};
