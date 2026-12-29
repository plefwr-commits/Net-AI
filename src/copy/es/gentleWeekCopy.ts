// Her stage in Spanish: a gentle week. Same keys as ../gentleWeekCopy.ts.

import type { gentleWeekCopy } from '../gentleWeekCopy.ts';
import type { Widen } from '../types.ts';

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

export const gentleWeekCopyEs: Widen<typeof gentleWeekCopy> = {
  title: 'Tu semana suave',
  summary: (strong: number, softer: number, rest: number) => {
    if (strong + softer === 0) return 'Una semana para descansar, con platos que te dan fuerza.';
    const parts = [
      strong > 0 ? `${strong} ${plural(strong, 'día fuerte', 'días fuertes')}` : null,
      softer > 0 ? `${softer} ${strong > 0 ? plural(softer, 'más suave', 'más suaves') : plural(softer, 'día suave', 'días suaves')}` : null,
      rest > 0 ? `${rest} para descansar` : null,
    ].filter((p) => p !== null);
    return `${[parts.slice(0, -1).join(', '), parts.at(-1)].filter(Boolean).join(' y ')}, con platos para cada día.`;
  },

  rowLine: 'Ejercicios y comidas para los próximos siete días.',
  stripLabel: (today: string, next: string) => `Tu semana suave. Hoy: ${today}. Mañana: ${next}.`,

  restDay: 'Un día para descansar',
  callDay: 'Hoy descansa',
  minutes: (name: string, minutes: number) => `${name}, ${minutes} min`,
  dinner: (dish: string) => `Cena: ${dish}`,
  done: 'Te moviste',
  open: 'Mostrar el día',
  why: {
    strong: 'Más proteína en estos platos, para ayudar a tus músculos.',
    softer: 'Un día más suave, para que tu cuerpo aproveche los fuertes.',
    soft: 'Unos minutos tranquilos ya son suficientes.',
    rest: 'Platos rápidos, para que la cocina también descanse.',
    first: 'La primera semana es para descansar, comer y estar con tu bebé.',
  },
  movesLike: (list: string) => `Incluye: ${list}.`,
  seeMoves: 'Abrir los ejercicios de hoy',
  restInstead: 'Mejor descansar este día',
  moveInstead: 'Prefiero moverme',
  nowRest: 'A descansar. El resto de la semana se acomodó contigo.',
  nowMove: 'A moverte. El resto de la semana se acomodó contigo.',

  shop: 'Comprar para 3 días',
  shopRest: 'Agregar el resto de la semana',
  freeze: 'Congela el pollo, la carne o el pescado que no vayas a cocinar en uno o dos días.',
  listName: 'tu semana suave',

  owed: 'Aquí no debes nada. Si un día sale distinto, la semana simplemente se acomoda.',
  notAdvice: 'Orientación general, no es consejo médico. Tu médico o partera te conoce mejor.',
};
