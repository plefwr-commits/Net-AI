// Why do I feel like this? in Spanish. Same keys as ../whyCopy.ts.

import type { whyCopy } from '../whyCopy.ts';
import type { Widen } from '../types.ts';

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

export const whyCopyEs: Widen<typeof whyCopy> = {
  open: '¿Por qué me siento así?',
  rowLine: 'Qué puede haber detrás de hoy, según tus días',

  title: '¿Por qué me siento así?',
  line: 'Lo que anotaste estos días, junto a cómo te sientes hoy.',
  lineAsk: 'Primero, ¿cómo va tu día?',
  lineGood: 'Dijiste que hoy va bien. Si algo no anda bien, tócalo.',

  offTitle: '¿Qué no anda bien?',
  off: { energy: 'Cansancio', mood: 'Ánimo bajo', calm: 'Estrés', gut: 'Estómago', sleep: 'Dormí mal' },

  cluesTitle: 'Qué puede haber detrás',
  card: { next: 'Otra pista', last: 'Y una más', tap: 'Toca para darle la vuelta' },
  clues: {
    nights: { title: 'Varias noches difíciles', line: 'El cansancio se acumula, y hace más pesado todo lo demás.' },
    night: { title: 'Una noche difícil', line: 'Una sola mala noche basta para que el día siguiente pese más.' },
    hot: { title: 'Bochornos o sudores nocturnos', line: 'Pueden cortarte el sueño, aunque no recuerdes haberte despertado.' },
    newborn: { title: 'Un bebé en casa', line: 'Noches cortas y casi nada de tiempo para ti. Cualquiera se sentiría así.' },
    first: { title: 'El primer trimestre', line: 'Tu cuerpo está formando mucho. El cansancio y las náuseas son muy comunes ahora.' },
    second: { title: 'El segundo trimestre', line: 'Tu cuerpo trabaja por dos. La acidez, las molestias y el sueño ligero pueden aparecer.' },
    third: { title: 'El tercer trimestre', line: 'Cuesta más dormir y todo pesa más. Descansar es parte del trabajo ahora.' },
    either: { title: 'Formar o alimentar a un bebé', line: 'Gasta más de ti de lo que se ve.' },
    heavy: { title: 'Un día de flujo abundante', line: 'Perder más sangre gasta hierro, y eso puede dejarte sin fuerzas.' },
    period: { title: 'Tu periodo', line: 'Los cólicos y el sueño cortado son comunes en estos días.' },
    before: { title: 'Los días antes de tu periodo', line: 'Las hormonas cambian esta semana. Mucha gente lo nota en el ánimo, el sueño y la energía.' },
    stress: { title: 'Mucho estrés', line: 'Pasar el día en tensión cansa, aunque no te muevas.' },
    dayBefore: { title: 'Un día de estrés ayer', line: 'Los pendientes suelen irse contigo a la cama.' },
    noFood: { title: 'Hoy todavía no hay comidas', line: 'Si no has comido, eso solo puede dejarte sin fuerzas y con poca paciencia.' },
    longGap: { title: 'Mucho tiempo sin comer', line: 'Andar con el estómago vacío puede sentirse justo así.' },
    lateCaffeine: { title: 'Cafeína ayer por la tarde', line: 'Puede seguir contigo ocho horas o más. Prueba tomar la última taza antes de las 2.' },
    alcohol: { title: 'Alcohol ayer', line: 'Puede ayudarte a dormir al principio y despertarte en la segunda mitad de la noche.' },
    caffeine: { title: 'Cafeína hoy', line: 'Puede hacer que un día tenso se sienta un poco más tenso.' },
    spicy: { title: 'Algo picante', line: 'Lo picante cae mal a algunos estómagos y a otros no. Tus días lo van a decir.' },
    moved: { title: 'Ayer te moviste mucho', line: 'El cansancio después es tu cuerpo haciendo su trabajo. Descansar es parte de eso.' },
    dose: { title: 'Tu inyección semanal', line: 'Es común tener el estómago sensible los primeros días después.' },
    water: { title: 'Poca agua hasta ahora', line: 'Con solo un poco menos de agua puedes sentir cansancio y malestar.' },
    iron: { title: 'Poco hierro estos días', line: 'El hierro ayuda a tu sangre a llevar oxígeno. Se junta en semanas, comida a comida.' },
    fiber: { title: 'Poca fibra estos días', line: 'La fibra ayuda a que todo se mueva. Agrégala poco a poco, con bastante agua.' },
  },
  moodLines: {
    stress: 'Cargar con mucho, por mucho tiempo, desgasta a cualquiera.',
    first: 'Las hormonas cambian rápido ahora. Sentirte bien una hora y mal la siguiente es común.',
  },
  gutLines: {
    period: 'Los cólicos, los gases y el estómago sensible son comunes en estos días.',
    before: 'La hinchazón y un estómago más lento son comunes esta semana.',
    stress: 'Tu cabeza y tu estómago hablan todo el día. Un día tenso suele sentirse ahí.',
    alcohol: 'Puede dejarte el estómago sensible al día siguiente.',
    first: 'Las náuseas son muy comunes ahora. Las comidas pequeñas y sencillas suelen ayudar.',
    second: 'La acidez y un estómago más lento son comunes ahora.',
    third: 'Ahora hay menos espacio ahí adentro. La acidez y las comidas pequeñas van con eso.',
  },
  facts: {
    nights: (n: number, of: number) => `${n} de tus últimas ${of} noches fueron difíciles.`,
    longGap: (hours: number) => `Tu última comida registrada fue hace unas ${hours} horas.`,
    water: (glasses: number) => `${glasses} ${plural(glasses, 'vaso', 'vasos')} hasta ahora.`,
    iron: (days: number, of: number) => `Comiste algo rico en hierro en ${days} de los ${of} días que registraste.`,
  },

  ownTitle: 'Según tus propios días',
  own: {
    energy: 'Qué tan seguido tuviste poca energía',
    mood: 'Qué tan seguido tuviste el ánimo bajo',
    calm: 'Qué tan seguido tuviste mucho estrés',
    gut: 'Qué tan seguido te molestó el estómago',
    sleep: 'Qué tan seguido dormiste mal',
  },
  ownWith: 'Días como hoy',
  ownOthers: 'Otros días',
  ownDays: (n: number, of: number) => `${n} de ${of}`,
  learning: (need: number, have: number) => `Con ${need} días de respuestas, esta página también mira qué dicen tus propios días. Llevas ${have}.`,

  yes: 'Me suena',
  no: 'Esta vez no',
  bringBack: 'Volver a ver lo que quité',
  ruledOutTitle: 'Menos probable hoy',
  ruledOut: 'Hoy está ahí, pero en tus propios días no hizo una diferencia clara.',

  noneTitle: 'Nada resalta hoy',
  noneLines: {
    energy: 'No hiciste nada mal. Suele ser una mezcla: sueño, estrés, comida y agua.',
    mood: 'No hiciste nada mal. Suele ser una mezcla: sueño, estrés, hormonas y mucho que cargar.',
    calm: 'No hiciste nada mal. Algunos días piden más de lo que una sola persona tiene.',
    gut: 'No hiciste nada mal. Suele ser una mezcla: lo que comiste, la prisa y el estrés.',
    sleep: 'No hiciste nada mal. Suele ser la cabeza llena, una pantalla tarde o un cuarto caluroso.',
  },
  cycleRow: '¿Será tu ciclo?',
  cycleLine: 'Síguelo, y esta página también lo mira',
  noneLeftTitle: 'Entonces, nada de eso',
  noneLeftLine: 'Tú te conoces mejor que nadie. Algunos días no tienen una razón que podamos ver.',

  smallTitle: 'Una cosa pequeña',
  eat: {
    any: { title: 'Come algo', line: 'Comida de verdad, y pronto. Estas van con cómo te sientes hoy.' },
    iron: { title: 'Come algo con hierro', line: 'Frijoles, tofu, hojas verdes, o carne si la comes. Estas comidas van con cómo te sientes hoy.' },
    fiber: { title: 'Come algo con fibra', line: 'Avena, frijoles, frutos rojos o peras. Estas comidas van con cómo te sientes hoy.' },
  },

  doctor: {
    energy: ['Llevas dos semanas o más con cansancio casi todos los días. Pregunta si conviene revisar tu hierro.', 'Sientes mareo, desmayo o falta de aire. Eso es para hoy.'],
    mood: ['Llevas dos semanas o más con el ánimo bajo casi todos los días, o ya nada se siente bien.', 'Vuelve antes de cada periodo y afecta tu vida. Hay tratamientos que ayudan.'],
    moodBaby: ['Llevas más de dos semanas con el ánimo bajo, desde el parto o desde antes. Es común, no es tu culpa y tiene tratamiento.'],
    calm: ['La preocupación afecta tu sueño, tu trabajo o a la gente que quieres, casi todos los días por dos semanas o más.'],
    gut: ['Dura más de unos días, o vuelve una y otra vez.', 'Hay sangre, fiebre o dolor fuerte. Eso es para hoy.'],
    sleep: ['Las malas noches siguen por más de dos semanas, o roncas y te despiertas con cansancio.'],
  },
  babyRow: 'Embarazo y bebé en casa',
  babyLine: 'Ayuda para este momento, y a quién llamar de día o de noche',
  coachTitle: 'Pregúntale al Coach',

  coach: 'Es difícil saberlo con un solo día. Esta página pone lo que anotaste junto a cómo te sientes, y muestra qué puede haber detrás.',

  note: 'Que dos cosas vayan juntas no siempre quiere decir que una causa la otra. Es un punto de partida, no un consejo médico.',
  privateNote: 'Esta página se hace en tu teléfono. Nunca la vemos.',
};
