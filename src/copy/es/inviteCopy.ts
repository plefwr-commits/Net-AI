// Stage 57: invite friends, in Spanish. Same keys as ../inviteCopy.ts.

import type { inviteCopy } from '../inviteCopy.ts';
import type { Widen } from '../types.ts';

export const inviteCopyEs: Widen<typeof inviteCopy> = {
  // ---------- The invite screen
  eyebrow: 'Invita amigos',
  title: 'Regala un mes, gana un mes',
  subtitle: (going: number) => `Cada amigo que se une recibe un mes de Plus gratis. Cuando registre comidas en ${going} días, tú también ganas un mes.`,
  ticketKicker: 'Net AI Plus',
  ticketFree: '1 mes gratis',
  ticketCodeLabel: 'Tu código',
  ticketStub: (days: number) => `Se abre en los primeros ${days} días de un amigo`,
  ticketLabel: (code: string) => `Tu código de invitación: ${code}. Un mes de Plus para un amigo.`,
  share: 'Compartir mi código',
  copyCode: 'Copiar código',
  copied: '¡Copiado!',
  shareMessage: (code: string, link: string) => `¡Únete a Net AI conmigo! Con mi código ${code} recibes un mes de Plus gratis: ${link}`,
  howTitle: 'Cómo funciona',
  howShare: 'Comparte tu código con un amigo.',
  howGift: 'Recibe un mes de Plus gratis al instante.',
  howGoing: (going: number) => `Cuando registre comidas en ${going} días distintos, tú también ganas un mes.`,
  howMax: (max: number) => `Gana hasta ${max} meses. Los códigos son gratis y nunca se venden.`,
  friendsTitle: 'Tus amigos',
  friendsNone: 'Aún no hay amigos. Tu primer mes está a un mensaje de distancia.',
  friendName: (n: number) => `Amigo ${n}`,
  friendJoined: (date: string) => `Se unió el ${date}`,
  friendDays: (days: number, going: number) => `${days} de ${going} días registrados`,
  friendGoing: '¡Ya arrancó! +1 mes para ti',
  friendGoingFull: '¡Ya arrancó!',
  friendLabel: (n: number, days: number, going: number) => `Amigo ${n}: ${days} de ${going} días registrados`,
  earnedTitle: 'Meses ganados',
  earnedCount: (n: number, max: number) => `${n} de ${max}`,
  earnedLabel: (n: number, max: number) => `${n} de ${max} meses ganados`,
  earnedFull: (max: number) => `Ganaste los ${max} meses. ¡Gracias por compartir Net AI!`,
  privacy: 'Tus amigos nunca ven lo que comes, y tú nunca ves lo que comen. Solo ves cuántos días han registrado, hasta 3.',

  // ---------- Months that wait
  waiting: (n: number) => (n === 1 ? 'Tienes 1 mes de Plus guardado' : `Tienes ${n} meses de Plus guardados`),
  waitingBody: (days: number) => `Empieza uno cuando quieras. Cada uno dura ${days} días.`,
  waitingPaid: 'Ahora pagas Plus, así que se guardan. Empieza uno cuando no lo estés pagando.',
  startGift: 'Empezar un mes ahora',
  started: (date: string) => `¡Listo! Plus está activo hasta el ${date}.`,
  running: (date: string) => `Plus gratis hasta el ${date}`,

  // ---------- A guest
  guestTitle: 'Crea una cuenta para invitar amigos',
  guestBody: 'Tu código y los meses que ganes siguen en tu cuenta.',
  guestButton: 'Crear una cuenta',

  haveCode: '¿Un amigo te dio un código?',
  pendingSaved: (code: string) => `Mes de tu amigo guardado: ${code}. Se abre cuando termines.`,
  offline: 'No podemos cargar tus invitaciones ahora.',
  retry: 'Intentar de nuevo',
  close: 'Cerrar',

  // ---------- Opening a friend's code
  redeemEyebrow: 'De un amigo',
  redeemTitle: 'Un amigo te regaló un mes de Plus',
  redeemBody: (ai: number) => `${ai} usos de IA al día: fotos, Pregúntale al Coach, ideas de comida y más. Gratis por un mes, sin pagar nada.`,
  redeemOpen: 'Abrir mi mes',
  redeemBusy: 'Abriendo',
  redeemStub: 'Un mes de Plus, solo para ti',
  enterTitle: 'Escribe el código de un amigo',
  enterBody: (days: number) => `Los códigos funcionan en tus primeros ${days} días en Net AI.`,
  enterLabel: 'Código de tu amigo',
  enterPlaceholder: '6 letras y números',
  openedTitle: '¡Un mes de Plus es tuyo!',
  openedBody: (date: string) => `Plus está activo hasta el ${date}. ¡Disfrútalo!`,
  openedGo: '¡Vamos!',
  stageLabel: 'El boleto se abre y sale Plus',
  errors: {
    invite_not_found: 'Ese código no funcionó. Revisa las letras y vuelve a intentarlo.',
    own_code: 'Ese es tu propio código. ¡Compártelo con un amigo!',
    already_redeemed: 'Ya abriste el mes de un amigo. Es uno por persona.',
    not_allowed: 'Ese código no se puede usar en esta cuenta.',
    too_late: (days: number) => `Los códigos de amigos son para los primeros ${days} días de una cuenta.`,
    offline: 'No pudimos conectar con Net AI. Revisa tu conexión y vuelve a intentarlo.',
  },
  alreadyTitle: 'Ya abriste el mes de un amigo',
  alreadyBody: '¡Gracias por unirte a tu amigo en Net AI!',
  setupFirst: 'Primero vamos a configurar tu cuenta. Tu mes se abre justo después.',
  getStarted: 'Empezar',
  notNow: 'Ahora no',

  // ---------- Settings and Plus
  settingsTitle: 'Invita amigos',
  settingsLine: 'Regala un mes de Plus, gana un mes',
  settingsEarned: (n: number) => (n === 1 ? '1 mes ganado hasta ahora' : `${n} meses ganados hasta ahora`),
  plusGiftTitle: 'Plus de un amigo',
  plusGiftBody: (date: string) => `Activo hasta el ${date}, sin pagar nada.`,
  plusInvite: 'Consigue Plus gratis: invita a un amigo',
};
