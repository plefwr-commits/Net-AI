// Your meal photos in Spanish. Same keys as ../photosCopy.ts.

import type { photosCopy } from '../photosCopy.ts';
import type { Widen } from '../types.ts';

const photos = (n: number) => (n === 1 ? '1 foto' : `${n} fotos`);

export const photosCopyEs: Widen<typeof photosCopy> = {
  title: 'Tus platos',
  subtitle: 'Cada comida que fotografiaste. Viven en este teléfono y en ningún otro lugar.',
  openDetail: (n: number) => (n === 0 ? 'Toma foto de una comida y aparece aquí.' : `${photos(n)}, solo en este teléfono`),
  seeAll: 'Verlas todas',
  emptyTitle: 'Tu pared empieza con un plato',
  emptyBody: 'Toma foto de tu próxima comida. Va a tu día, a tu recetario y aquí arriba.',
  snapMeal: 'Fotografiar una comida',
  back: 'Atrás',
  keep: 'Guardar las fotos de mis comidas',
  keepDetail: 'Encendido: la foto se queda con su comida, solo en este teléfono. Apagado: se lee una vez y se descarta.',
  keepsLatest: (n: number) => `Net AI guarda las ${n} más recientes.`,
  removeAll: 'Borrar todas mis fotos',
  removeAllConfirm: (n: number) => `Toca otra vez para borrar ${photos(n)}`,

  freshLight: 'Acabado de restaurante',
  freshToggle: 'Acabado de restaurante en mis fotos',
  freshDetail: 'Tu propia comida en un plato blanco y elegante, con luz suave. Solo se quitan las migas sueltas y no se agrega nada. Si no está claro dónde termina la comida, se queda tu plato, solo que más limpio. Todo en este teléfono.',
  relight: 'Darle el acabado de restaurante',
  relightLeave: 'Dejarla como estaba',
  relightFailed: 'Esta se queda como está.',

  of: (name: string) => `Tu foto de ${name}`,
  see: 'Ver la foto',
  remove: 'Borrar esta foto',
  removeConfirm: 'Toca otra vez para borrarla',

  onlyHere: 'Se queda en este teléfono',
  leaveOut: 'No guardar esta foto',
  carried: 'Tu foto va con lo que elijas.',
  another: 'Tomar otra foto',
  fromLibrary: 'Elegir una foto que ya tomaste',
  flashOn: 'Encender el flash',
  flashOff: 'Apagar el flash',

  add: 'Agregar una foto',
  change: 'Cambiar la foto',
  snapTitle: 'Toma foto de tu plato',
  snapDetail: 'Se queda en este teléfono, y ninguna IA la ve.',
  snap: 'Foto',
  keepIt: 'Guardarla',
  failed: 'Esa foto no salió. Inténtalo una vez más.',
  chefTitle: 'Toma foto de tu plato',
  chefDetail: 'Tú lo hiciste. Dale un lugar en tu recetario.',
};
