// The photo scan's answer, made right, in Spanish. Same keys as ../scanCopy.ts.

import type { scanCopy } from '../scanCopy.ts';
import type { Widen } from '../types.ts';

export const scanCopyEs: Widen<typeof scanCopy> = {
  edit: 'Editar',
  editLabel: 'Corregir el nombre o los números',
  editLabelQuiet: 'Corregir el nombre',
  sizeTitle: '¿El tamaño es correcto?',
  smaller: 'Más chico',
  bigger: 'Más grande',
  compared: {
    half: 'la mitad del tamaño',
    smaller: 'un poco más chico',
    same: 'así está bien',
    bigger: 'un poco más grande',
    muchBigger: 'mucho más grande',
    twice: 'el doble de tamaño',
  },
  sizeNow: {
    half: 'La mitad del tamaño',
    smaller: 'Un poco más chico',
    same: 'Así está bien',
    bigger: 'Un poco más grande',
    muchBigger: 'Mucho más grande',
    twice: 'El doble de tamaño',
  },
  had: '¿Cuánto comiste?',
  hadAll: 'Todo',
  hadTwice: 'Doble',
  willRemember: 'Lo recordaré para la próxima.',

  changed: (seen: string) => `La última vez cambiaste "${seen}" por esto.`,
  same: 'Tal como lo registraste la última vez.',
  sameSize: 'Con el tamaño que elegiste la última vez.',
  useScan: 'Usar la lectura de hoy',
  fromLast: 'De la última vez',

  fixTitle: 'Déjalo bien',
  fixLine: 'Cambia lo que la lectura no acertó. Tus números siempre ganan.',
  fixLineQuiet: 'Cambia lo que la lectura no acertó.',
  fixName: 'Qué es',
  fixDone: 'Listo',

  listTitle: 'Lo que corregiste en fotos',
  listLine: 'Toma otra foto de algo de esta lista y saldrá como lo corregiste.',
  scannedAs: (seen: string) => `La lectura decía "${seen}"`,
  yourNumbers: 'Con tus números',
  versusScan: {
    half: 'La mitad de lo que dice la lectura',
    smaller: 'Un poco más chico de lo que dice la lectura',
    same: 'Tal como dice la lectura',
    bigger: 'Un poco más grande de lo que dice la lectura',
    muchBigger: 'Mucho más grande de lo que dice la lectura',
    twice: 'El doble de lo que dice la lectura',
  },
  forget: (name: string) => `Olvidar la corrección de ${name}`,
  showAll: (n: number) => `Ver las ${n}`,
};
