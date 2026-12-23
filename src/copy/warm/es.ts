// La voz cálida en español: el par de en.ts, clave por clave. Lo que no está
// aquí se dice igual en las dos voces (es/main1.ts y los demás).
//
// The same friend as in English, in the app's Spanish (neutral Latin American
// and US, tú). It never needs to know whether it's talking to a woman or a
// man, so it never uses a word that would have to pick one.
// Quests are "pequeños logros", XP is "puntos", a Power Up is an
// "entrenamiento" or "movimiento".

import type { CoachVibe } from '@core/coachChat.ts';
import type { PathSlot } from '@core/coachMoves.ts';

import type { Copy } from '../en-US.ts';
import { kitchensCopyEs } from '../es/kitchensCopy.ts';
import { PROTEIN_NAMES_ES } from '../es/main3.ts';
import { formatGrams, formatNumber } from '../format.ts';
import type { Part } from '../types.ts';

const n = formatNumber;
const g = formatGrams;
const plural = (count: number, one: string, many: string) => (count === 1 ? one : many);
const days = (count: number) => `${n(count)} ${plural(count, 'día', 'días')}`;
const fullDays = (count: number) => `${n(count)} ${plural(count, 'día', 'días')} con toda la proteína`;

const SLOTS_OF: Record<PathSlot, string> = {
  breakfast: 'del desayuno',
  lunch: 'del almuerzo',
  snack: 'del snack',
  dinner: 'de la cena',
  late: 'del snack nocturno',
};

export const warmCopyEs: Part<Copy> = {
  protein: {
    hit: 'Proteína lista',
    winLine: 'Esa es toda tu proteína de hoy. Comiste bien.',
    centerHit: 'Proteína lista',
    centerHitLine: (targetG: number) => `Los ${g(targetG)} completos. Hoy comiste bien.`,
  },
  nudge: {
    today: 'Hoy comiste poco. Algo con proteína esta noche te haría bien.',
    yesterday: 'Ayer comiste poco. Un buen desayuno te va a ayudar a sentirte mejor hoy.',
  },
  milestones: {
    first_meal: { title: 'Tu primera comida', body: 'Ese es el comienzo. Qué bueno tenerte aquí.' },
    first_protein_hit: { title: 'Tu primer día con toda la proteína', body: 'Hoy tu cuerpo recibió lo que necesitaba.' },
    protein_3_in_week: { title: 'Tres días con toda la proteína esta semana', body: 'Tres días de alimentarte bien.' },
    first_swap: { body: 'Comiste lo que querías, y te va a durar más.' },
    swaps_10: { body: 'Sabes lo que te gusta, y cómo hacer que te dure.' },
    meals_50: { body: 'Cincuenta veces te diste un momento para cuidarte.' },
    streak_7: { title: '7 días seguidos', body: 'Una semana entera de darte un poco de tiempo.' },
    streak_30: { title: '30 días seguidos', body: 'Un mes de cuidarte.' },
  },
  recap: { proteinDays: 'Días con toda la proteína' },
  moments: { milestoneEyebrow: 'Vale la pena celebrarlo' },
  reminders: ['¿Hora de comer? Tómale una foto antes del primer bocado.', '¿Ya comiste? Una foto y queda registrado.', 'Dos toques y tu comida queda guardada.'],
  streakSaver: [
    (count: number) => `${count} días de cuidarte. Un registro esta noche y son ${count + 1}.`,
    (count: number) => `Tu racha de ${count} días sigue encendida. Lo que registres esta noche cuenta.`,
  ],
  setup: {
    goalTitle: '¿Por dónde quieres empezar?',
    goalSubtitle: 'Puedes cambiar de idea cuando quieras.',
    goals: {
      lose: { detail: 'Poco a poco, comiendo suficiente todos los días.' },
      maintain: { detail: 'Seguir donde estás y sentirte bien ahí.' },
      gain: { detail: 'Un poco más cada día para construir.' },
    },
    ageLine: (age: number) => `${age} años. Una buena edad.`,
    cards: {
      name: { detail: 'Solo un nombre, para que la sientas tuya. Solo tú lo ves.' },
      focus: { detail: 'La app se acomoda alrededor de eso.' },
      you: { title: 'Primero, un poco sobre ti' },
      weight: { detail: 'Ayuda a calcular lo que tu cuerpo necesita. Solo tú lo ves.' },
      activity: { title: '¿Cuánto te mueves en un día normal?', detail: 'Sin contar entrenamientos. Esos los agregas en el día.' },
    },
    cardDone: ['Qué bien.', 'Entendido.', 'Anotado.', 'Perfecto.', 'Listo.'],
    built: (pct: number) => `Tu plan está al ${n(pct)}%`,
    reactions: {
      name: (name: string) => `Hola, ${name}. Vamos a hacerla tuya.`,
      height: 'Entendido.',
      weight: 'Gracias. Solo tú ves esto.',
      activity: 'Qué bien. Aquí cada paso cuenta.',
      focus: {
        energy: 'Energía, entonces. Comidas que te duran todo el día.',
        strength: 'Fuerza, entonces. Buena proteína, todos los días.',
        health: 'Salud, entonces. Fibra, plantas y mucho color.',
        confidence: 'Sentirte bien, entonces. Un pequeño logro a la vez.',
        performance: 'Rendimiento, entonces. Mucha comida para los días grandes.',
      },
      kitchens: 'Qué rico. Tu menú acaba de crecer mucho.',
    },
    startLogging: 'Empezar con una comida',
  },
  days: {
    orb: (weekday: string, grams: number, hit: boolean, future: boolean) => (future ? `${weekday}, todavía no llega` : `${weekday}: ${g(grams)} de proteína${hit ? ', completa' : ''}`),
    lines: {
      hit: 'Toda tu proteína. Ese día comiste bien.',
      logged: 'Te diste un momento para ti. Eso cuenta.',
    },
  },
  quests: {
    title: 'Pequeños logros de hoy',
    allDone: 'Los tres. Qué buen día.',
    fresh: 'Tres nuevos cada día.',
    weekDot: 'Todos los pequeños logros listos',
    titles: {
      protein_target: (need: number) => `Come ${need}g de proteína hoy`,
      protein_half_by_2: (need: number) => `Come ${need}g de proteína antes de las 2\u00A0p.\u00A0m.`,
      workout: 'Muévete un poco y regístralo',
    },
  },
  quickAdd: { workout: 'Registrar entrenamiento' },
  share: { tagline: 'Cuidándome, una comida a la vez.' },
  badges: {
    names: {
      logger: 'Aquí para ti',
      meals: 'Buen comer',
      protein: 'Días de proteína',
      peak: 'Gran día de proteína',
      swapper: 'Antojos resueltos',
      streak: 'Día tras día',
      early: 'Buenas mañanas',
      mover: 'En movimiento',
      comeback: 'Qué bueno verte',
    },
    about: {
      protein: (count: number) => `Come toda tu proteína ${count} días`,
      mover: (count: number) => `Registra ${count} entrenamientos o caminatas`,
      comeback: (count: number) => (count === 1 ? 'Termina una semana de regreso' : `Termina ${count} semanas de regreso`),
    },
    top: 'Las tienes todas',
    unlocked: (themeName: string) => `Colores nuevos para Inicio: ${themeName}. Búscalos en Ajustes.`,
    newTitle: (tier: string, name: string) => `${name}, ${tier.toLowerCase()}`,
    newBody: 'Una insignia nueva, por todos los días en que volviste.',
  },
  weekChallenge: {
    title: 'Una cosa para esta semana',
    titles: {
      protein_days: (count: number) => `Come toda tu proteína ${count} días`,
      quests: (count: number) => `Termina ${count} pequeños logros`,
      workouts: (count: number) => `Registra ${count} entrenamientos o caminatas`,
    },
    done: 'Listo. Fue una buena semana.',
    toastTitle: 'Hiciste tu cosa de esta semana',
  },
  levels: {
    names: ['Semilla', 'Brote', 'Hoja', 'Capullo', 'Pétalo', 'Flor', 'Rosa', 'Peonía', 'Siempreviva'],
    badgeLabel: (level: number, name: string, into: number, forNext: number) => `Nivel ${level}, ${name}. ${into} de ${forNext} puntos para el siguiente nivel.`,
    xpGain: (points: number) => `+${points} puntos`,
    toNext: (into: number, forNext: number, next: number) => `${into} de ${forNext} puntos para el Nivel ${next}`,
    total: (points: number) => `${n(points)} puntos en total`,
    levelUpBody: (name: string) => `Llegaste a ${name}. Todo salió de cosas pequeñas.`,
    howTitle: 'Cómo ganas puntos',
    how: [
      'Cada día que registras: +20',
      'Cada comida: +10 (hasta 6 al día)',
      'Cada 5g de proteína: +1 (hasta 200g al día)',
      'Cada antojo volteado: +25',
      'Cada entrenamiento o caminata: +15 (hasta 2 al día)',
    ],
  },
  progress: {
    subtitle: 'Todo lo que hiciste por ti.',
    startThings: {
      wins: { line: 'Cada comida, planta y caminata suma.' },
    },
    bar: (weekday: string, grams: number, hit: boolean) => `${weekday}: ${g(grams)} de proteína${hit ? ', completa' : ''}`,
    legendProtein: 'Proteína lista',
    cell: (day: string, state: 'none' | 'logged' | 'protein') => `${day}: ${state === 'protein' ? 'toda tu proteína' : state === 'logged' ? 'registrado' : 'nada registrado todavía'}`,
  },
  ideas: {
    subtitle: 'Cinco ideas que van con tu día. Desliza a la derecha para registrar una, o pasa a la siguiente.',
    deal: 'Ver 5 ideas',
    dealing: 'Eligiendo cinco para ti',
    done: 'Esas son las cinco.',
    doneDetail: '¿Quieres ver cinco más?',
    dealAgain: 'Ver 5 más',
    noneRightNow: 'No encontramos ideas en este momento.',
  },
  home: {
    focusLine: {
      energy: 'Comer a tus horas mantiene tu energía pareja todo el día.',
      strength: 'Un poco de proteína en cada comida mantiene tu fuerza.',
      health: 'Hábitos pequeños hoy, más salud después.',
      confidence: 'Vaya como vaya el día, lo estás haciendo bien.',
      performance: 'Come bien hoy, y mañana se va a sentir más fácil.',
    },
  },
  flip: { tagline: 'La comida que quieres, y que sí te llena.', xp: '+25 puntos' },
  power: { name: 'Movimiento', tagline: 'Una caminata cuenta. Bailar en la cocina, también.', xp: '+15 puntos' },
  health: {
    subtitle: 'Hecho para tu cuerpo, con lo que registras. Toca para ver más.',
    status: { great: 'Va muy bien', building: 'Creciendo' },
    proteinOlder: (floor: number, unit: string) => `Después de los 65, al menos ${floor} g por ${unit} te ayuda a conservar el músculo.`,
    activeLine: (minutes: number, aim: number) =>
      minutes >= aim
        ? 'Esa es la cantidad semanal que sugieren los expertos en salud, y la hiciste.'
        : minutes === 0
          ? 'Registra una caminata o un entrenamiento para empezar esta semana. Cada minuto cuenta.'
          : `${aim - minutes} minutos más esta semana llegan a lo que sugieren los expertos en salud.`,
    activeHow:
      'Los expertos en salud (la OMS) sugieren al menos 150 minutos de actividad moderada por semana para adultos. Las sesiones intensas cuentan doble. Calculado con los entrenamientos y caminatas que registras desde el lunes.',
    scoreStartLine: 'Come, llega a tu proteína, muévete un poco. Cuánto comes nunca cuenta.',
    scoreLabels: { building: 'Creciendo', strong: 'Va muy bien', thriving: 'Radiante' },
    parts: { showingUp: 'Registros' },
    wins: {
      showingUp: 'registra una comida hoy.',
      protein: 'agrega algo con mucha proteína a tu próxima comida.',
      moving: 'una caminata de 20 minutos es lo que más sube tu puntaje.',
      spread: 'busca 25g+ de proteína en tu próxima comida.',
    },
    quickestWin: (win: string) => `Algo pequeño: ${win}`,
    hydrated: 'Esa es toda tu agua de hoy.',
  },
  personal: {
    focus: {
      energy: { detail: 'Comidas que te duran todo el día.' },
      confidence: { detail: 'En tu cuerpo, y con la comida.' },
      performance: { detail: 'Comida para entrenar y hacer deporte.' },
    },
  },
  cook: {
    reason: (r) =>
      r.kind === 'loved'
        ? `Elegida porque te encanta ${PROTEIN_NAMES_ES[r.protein]}`
        : r.kind === 'kitchen'
          ? `De una cocina que te encanta: ${kitchensCopyEs.names[r.kitchen]}`
          : r.kind === 'protein'
            ? `Elegida para tu fuerza: ${r.grams}g de proteína`
            : r.kind === 'quick'
              ? `Elegida para tu energía: lista en ${r.minutes} min`
              : `Elegida para un día grande: ${n(r.calories)} cal`,
    cooked: (count: number) => `Cocinaste ${count} últimamente. Mírate nada más.`,
    allDone: 'Ya está. Que lo disfrutes.',
  },
  feed: {
    lines: {
      morning: 'Tres cosas pequeñas para empezar.',
      midday: 'Tres cosas pequeñas para esta tarde.',
      evening: 'Tres cosas pequeñas para esta noche.',
      night: 'Tres cosas pequeñas antes de dormir.',
    },
  },
  dayRecap: {
    tiers: { warm: 'Un día suave', solid: 'Un buen día', strong: 'Un muy buen día', fire: 'Un día precioso', legendary: 'Un día para recordar' },
    tierLines: {
      fresh: 'Registra una comida y esto se empieza a llenar.',
      warm: 'Te diste un poco de tiempo. Eso cuenta.',
      solid: 'Hoy te cuidaste.',
      strong: 'Hoy hiciste mucho por ti.',
      fire: 'Mira todo lo que hiciste por ti.',
      legendary: 'Te cuidaste de la mañana a la noche.',
    },
    parts: { fuel: 'Comer bien', quests: 'Logros' },
    breakdown: 'De dónde salió',
    moved: (minutes: number) => `${n(minutes)} min de movimiento`,
    quests: (done: number, total: number) => `${n(done)} de ${n(total)} pequeños logros`,
    newBest: 'Tu mejor día hasta ahora',
    boostTitle: (isToday: boolean) => (isToday ? 'Si quieres sumar algo hoy' : 'Para mañana'),
    boosts: {
      protein: (points: number) => `Toda tu proteína suma hasta +${n(points)} puntos.`,
      logging: (points: number) => `Registrar cada comida suma +${n(points)} puntos.`,
      fuel: (points: number) => `Comer lo suficiente suma +${n(points)} puntos.`,
      move: (points: number) => `Una caminata de 30 minutos suma hasta +${n(points)} puntos.`,
      quests: (points: number) => `Los pequeños logros del día suman +${n(points)} puntos.`,
    },
  },
  goodMorning: {
    moodLines: [
      'Las malas noches pasan. Hoy vamos con calma.',
      'No fue tu mejor noche. Tómate el día despacio.',
      'Con eso alcanza. Que hoy sea un día amable.',
      'Dormir bien lo hace todo más fácil.',
      'Qué maravilla. Disfruta cómo se siente.',
    ],
    stepsTap: 'Toca cuando los camines',
    checkinStreak: (count: number) => (count <= 1 ? 'Tu primer check-in de la mañana' : `${n(count)} mañanas seguidas`),
    sweetSpotHit: 'Buen descanso',
    verdicts: {
      short: 'Noche corta. El plan de hoy va a ser suave.',
      little: 'Un poco corta. Esta noche puedes recuperarla.',
      sweet: 'Eso es dormir bien.',
      long: 'Una noche larga. Seguro la necesitabas.',
    },
    chargeTitle: 'Tu energía de hoy',
    chargeTiers: { full: 'Llena de energía', high: 'Mucha energía', half: 'Más o menos la mitad', low: 'Poca energía' },
    chargeLines: {
      full: 'Traiga lo que traiga el día, tienes de sobra.',
      high: 'Más que suficiente para hoy.',
      half: 'Suficiente para hoy, a un ritmo tranquilo.',
      low: 'Hoy es para descansar. Eso también cuenta.',
    },
    pickSubtitle: 'Tu comida sigue igual. Esto es sobre moverte y descansar.',
    days: {
      full: { line: 'Te sientes bien, así que hay espacio para más.' },
      light: { line: 'Una caminata, y nada pesado.' },
      rest: { line: 'Un estiramiento y a dormir temprano.' },
    },
    move: (minutes: number, kind: 'any' | 'easy' | 'stretch') =>
      kind === 'stretch' ? `${n(minutes)} min de estiramiento` : kind === 'easy' ? `${n(minutes)} min de movimiento suave` : `${n(minutes)} min de movimiento`,
    lockIn: 'Este es mi día',
    setLines: { full: 'Un día completo. Disfrútalo.', light: 'Un día ligero. Suave y con calma.', rest: 'Un día de descanso. No tienes que ganártelo.' },
    letsGo: 'Empezar mi día',
    missionTitle: (day: string) => `Tu plan de hoy: ${day.toLowerCase()}`,
    missionComplete: 'Hiciste todo tu plan',
    missionCompleteLine: 'Ya está todo lo que querías hacer hoy.',
  },
  crews: {
    perks: ['Mira quién registró hoy', 'Manda un choque de manos, un fuego o un músculo', 'Llenen juntos una semana de proteína'],
    namePlaceholder: 'El Brunch del Domingo',
    full: 'Tu grupo está completo. Ya están los 6.',
    challengeTitle: 'Juntos esta semana',
    challengeLine: (target: number) => `${n(target)} días de proteína entre todos esta semana`,
    challengeDone: '¡Lo hicieron juntos!',
    showedUp: (count: number, total: number) => `${n(count)} de ${n(total)} ya registraron hoy`,
    logged: 'Ya registró hoy',
    proteinHit: 'Proteína lista',
    homeLine: (count: number, total: number) => `${n(count)} de ${n(total)} ya registraron hoy`,
    cheerFrom: { fire: (name: string) => `${name} te mandó un fuego` },
    homeInviteLine: 'Échense porras entre amigos que tú eliges.',
    toastBody: 'Tu grupo ve cómo vas. Disfrútalo.',
  },
  seasons: {
    themes: {
      protein: { name: 'Buen Comer', line: 'Llega a tu proteína y mira cómo se llena la temporada.' },
      move: { name: 'En Movimiento', bonus: 'Cada entrenamiento o caminata gana +25 (2 al día)', line: 'Caminatas, yoga, baile. Todo cuenta.' },
      chef: { name: 'En la Cocina', line: 'Cocina algo que te encante.' },
      flip: { name: 'Dulce y Salado', line: 'Come lo que quieres. Los antojos volteados cuentan doble.' },
      early: { name: 'Buenos Días', line: 'Primero el desayuno, luego todo lo demás.' },
      streak: { name: 'Día a Día', line: 'Un poco cada día va sumando.' },
    },
    notStarted: 'Registra una comida para empezar',
    top: 'Toda la temporada, completa. Qué bonito.',
    ranks: { start: 'Por empezar', rookie: 'Primeros pasos', contender: 'Buen ritmo', pro: 'Ya casi', champion: 'Hasta el final' },
    trackTitle: 'Tu camino',
    reached: 'Tuya',
    earn: ['Registra un día: +20', 'Cada comida: +10 (hasta 6 al día)', 'Cada 5g de proteína: +1', 'Cada antojo volteado: +25', 'Cada entrenamiento o caminata: +15 (hasta 2 al día)'],
    tierUpBody: (sticker: string) => `La estampa ${sticker} es tuya.`,
    trophyBody: (trophy: string) => `El ${trophy} es tuyo para siempre.`,
  },
  wrapped: {
    showedUp: 'Aquí estuviste',
    showedUpLines: {
      all: 'Todos y cada uno de los días. Mírate nada más.',
      most: 'Casi toda la semana, con todo lo demás que traías.',
    },
    proteinDays: (count: number) =>
      count === 0 ? 'La próxima semana, prueba con un día de toda tu proteína' : `Comiste toda tu proteína ${days(count)}`,
    heroTitle: 'Tu mejor plato de proteína',
    movesTitle: 'Te diste tiempo para moverte',
    minutesLabel: 'de movimiento',
    quests: (count: number) => (count === 1 ? 'pequeño logro' : 'pequeños logros'),
    personaTeaser: 'Tu semana fue...',
    personas: {
      protein_machine: { name: 'Semana Bien Comida', line: 'Toda tu proteína, día tras día. Te alimentaste bien.' },
      mover: { name: 'Semana en Movimiento', line: 'Encontraste tiempo para moverte, toda la semana.' },
      chef: { name: 'Semana de Cocina', line: 'Comida de verdad, hecha por ti.' },
      flipper: { name: 'Semana de Antojos', line: 'Llegaron los antojos, y supiste qué preparar.' },
      early_bird: { name: 'Semana de Buenas Mañanas', line: 'Buenos comienzos, mañana tras mañana.' },
      dreamer: { name: 'Semana de Buen Sueño', line: 'Las buenas noches hacen todo lo demás más fácil.' },
      steady: { name: 'Semana Constante', line: 'Todos los días, a tu manera.' },
      fresh_start: { name: 'Nuevo Comienzo' },
    },
    cardQuests: 'pequeños logros',
    homeLine: (persona: string) => `Así fue: ${persona}. Toca para ver tu historia.`,
  },
  healthSync: {
    connectLine: 'Tus pasos se llenan mientras caminas, y el sueño de anoche llena tu check-in. Solo lectura, y se queda en tu teléfono.',
    stepsCounted: 'Contados por ti. ¡Todos tus pasos!',
  },
  weekPlan: { allCooked: 'Cocinaste todos los platos. Qué semana.', allCookedDetail: 'Planea la siguiente cuando quieras.' },
  workoutPlay: {
    timeUp: 'Listo. Qué bien.',
    cheers: ['Con calma.', 'Qué bien.', 'Relaja los hombros.', 'Sigue respirando.', 'Ya vas a la mitad.', 'Ya casi terminas.'],
    doneTitle: 'Lo hiciste',
    logIt: 'Registrar este entrenamiento',
    dayPoints: 'También cuenta para tu día.',
  },
  coachChat: {
    subtitle: 'Conoce tu día. Pregunta sobre comida, energía, antojos o movimiento.',
    suggestions: {
      protein: '¿Cómo como suficiente proteína?',
      snack: '¿Un snack rápido que me llene?',
    },
    actions: { workout: 'Registrar entrenamiento', outAt: (place: string) => `Mi pedido en ${place}` },
    reply: {
      hello: (name: string | null) =>
        `${name === null ? '¡Hola!' : `¡Hola, ${name}!`} Conozco tu día hasta ahora. Pregúntame qué comer después, qué hacer con un antojo o qué ayuda con el cansancio.`,
      proteinStart: (target: number, dish: string, grams: number) => `Todavía no registras nada hoy. ${dish} es un buen lugar para empezar, con ${n(grams)}g de proteína para tus ${n(target)}g.`,
      proteinThere: (grams: number, target: number, toGo: number, dish: string, has: number) =>
        `Llevas ${n(grams)}g de ${n(target)}g de proteína, así que faltan ${n(toGo)}g. ${dish} tiene ${n(has)}g, y con eso alcanza.`,
      proteinPart: (grams: number, target: number, toGo: number, dish: string, has: number) =>
        `Llevas ${n(grams)}g de ${n(target)}g de proteína, así que faltan ${n(toGo)}g. ${dish} tiene ${n(has)}g, una buena parte.`,
      proteinHit: (grams: number) => `Esa es toda tu proteína de hoy, ${n(grams)}g. Lo que sigue es extra.`,
      mealNone: (meal: string) => `Ideas de comida tiene ideas para ${meal} que van con cómo comes. Dale una mirada.`,
      snack: (dish: string, grams: number, minutes: number) => `Prueba ${dish}: ${n(grams)}g de proteína en ${n(minutes)} minutos.`,
      craving: (craving: string, flip: string, grams: number) => `¿Antojo de ${craving}? Prueba ${flip}. Tiene ${n(grams)}g de proteína, así que te dura más.`,
      out: (place: string) => `¿Vas a comer en ${place}? Te ayudo a encontrar algo rico ahí, que sí te llene.`,
      outAny: '¿Vas a comer fuera? Dime dónde, o tómale foto al menú, y te busco algo rico que sí te llene.',
      cravingAny: 'Dile a Voltea el antojo qué quieres, y encuentra uno que sigue sabiendo a lo que querías y te llena por más tiempo.',
      week: (logged: number, proteinDays: number, moves: number) => {
        if (logged === 0) return 'Esta semana apenas empieza.';
        const parts = [
          logged === 1 ? '1 día registrado' : `${n(logged)} días registrados`,
          ...(proteinDays > 0 ? [fullDays(proteinDays)] : []),
          ...(moves > 0 ? [moves === 1 ? '1 entrenamiento' : `${n(moves)} entrenamientos`] : []),
        ];
        const last = parts.pop();
        return `Esta semana hasta ahora: ${parts.length > 0 ? `${parts.join(', ')} y ${last}` : last}.`;
      },
      weekStrong: 'Es una buena semana. Ojalá lo notes en cómo te sientes.',
      weekBuilding: 'Cada día cuenta por sí solo. Hoy es un buen día para sumar.',
      streak: (count: number) => `${count === 1 ? '1 día' : `${n(count)} días seguidos`}, y hoy ya cuenta.`,
      streakToday: (count: number) => `${count === 1 ? '1 día' : `${n(count)} días seguidos`}. Registra lo que sea hoy para seguir.`,
      streakNone: 'Registra una comida hoy y empieza una racha nueva. Los pasos pequeños suman.',
      sleep: 'Dormir bien hace más fácil manejar el hambre, los antojos y la energía. El check-in de la mañana lo registra, y planea un día más suave cuando lo necesitas.',
      weight:
        'Ir poco a poco es lo más amable con tu cuerpo. Come suficiente, llega a tu proteína y muévete casi todos los días. Progreso muestra tu tendencia, y el Dial de ritmo en Tú fija el paso.',
      weightGentle:
        'Ahora tu plan se trata de sentirte bien y comer bien. Llega a tu proteína, come cuando tengas hambre, y pregúntale a tu médico o partera sobre cualquier cosa específica.',
      care: 'Tu cuerpo necesita comida todos los días, y pasar sin comer casi siempre sale al revés. Si la comida se ha sentido difícil últimamente, un médico o un nutriólogo de verdad pueden ayudar. Aquí estoy para ideas fáciles cuando quieras.',
      thanks: 'Cuando quieras. Vas muy bien.',
      other: '¿No sabes qué preguntar? Puedo planear tu día, cocinar con lo que tienes o jugar un quiz rápido.',
    },
    vibes: { hype: 'Con ánimo', chill: 'Con calma' },
    vibeLabel: (vibe: string) => `Cómo habla el Coach: ${vibe}. Toca para cambiarlo`,
    greet: {
      hype: {
        morning: (name: string | null) => `¡Buenos días${name === null ? '' : `, ${name}`}!`,
        midday: (name: string | null) => `¡Hola${name === null ? '' : `, ${name}`}! ¿Cómo vas?`,
        evening: (name: string | null) => `¡Buenas noches${name === null ? '' : `, ${name}`}!`,
        night: (name: string | null) => `¿Todavía por aquí${name === null ? '' : `, ${name}`}? Yo también.`,
      },
      science: { evening: (name: string | null) => `Buenas noches${name === null ? '' : `, ${name}`}. Así va tu día.` },
    },
    read: {
      facts: [
        'Bueno saberlo: la proteína es la parte de la comida que más tiempo te llena.',
        'Bueno saberlo: limón, tomate o pimiento junto a frijoles y verduras de hoja ayudan a tu cuerpo a aprovechar su hierro.',
        'Bueno saberlo: una caminata corta después de comer puede ayudar a mantener estable tu azúcar en la sangre.',
        'Bueno saberlo: los frijoles y los granos a lo largo del día cubren todos los bloques que tu cuerpo necesita.',
      ],
      nothing: (pct: number) => `Todavía no registras nada. Una comida con 30g de proteína es el ${n(pct)}% de tu día.`,
      going: (grams: number, toGo: number) => `${n(grams)}g de proteína hasta ahora, faltan ${n(toGo)}g.`,
      plan: '¿Planeamos juntos el resto?',
      hit: (grams: number) => `Esa es toda tu proteína de hoy, ${n(grams)}g. Lo que sigue es extra.`,
      noticed: 'También noté algo en tus registros.',
    },
    moves: {
      fridge: { title: 'Qué hay en mi refri' },
      plate: { title: 'Mi última comida', ask: '¿Cómo estuvo mi última comida?' },
    },
    moveHints: {
      plan: () => 'Qué comer, comida por comida',
      quiz: (best: number) => (best > 0 ? `Tu mejor: ${n(best)} de 5` : 'Cinco rondas rápidas'),
      surprise: 'Un plato que te puede gustar',
      plate: 'Lo que te dio',
    },
    path: {
      title: () => 'Tu día, comida por comida',
      intro: (lands: number, target: number) =>
        lands >= target ? `Así puede ir tu día. Suma ${n(lands)}g de proteína, toda la que necesitas.` : `Así puede ir tu día. Suma ${n(lands)}g de proteína, una buena parte de tus ${n(target)}g.`,
      done: (grams: number) => `Ya llevas ${n(grams)}g. Esa es toda tu proteína de hoy, y lo que sigue es extra.`,
      none: 'No encontré platos para el resto de hoy que vayan con cómo comes. Ideas de comida tiene más.',
      lands: (grams: number) => `Suma ${n(grams)}g`,
      reroll: 'Cambiarlo',
      openStop: (meal: string, dish: string) => `${meal}: ${dish}. Abrirlo`,
    },
    surprise: { none: 'No encontré un plato que vaya con cómo comes. Ideas de comida tiene más.' },
    quiz: {
      intro: '¿Cuál tiene más proteína? Cinco rondas rápidas.',
      tiers: {
        perfect: '¡Las cinco! Conoces muy bien tu comida.',
        pro: 'Muy cerca de las cinco.',
        rising: 'Qué bien. Conoces tu comida.',
        rookie: 'Cada ronda enseña algo. ¿Otra vez?',
      },
      newBest: '¡Tu mejor hasta ahora!',
    },
    noticed: {
      early: (count: number) =>
        count === 0 ? 'Registra 3 días y puedo empezar a notar cosas.' : `${n(count)} de 3 días registrados. Un poco más y puedo empezar a notar cosas.`,
      mvp: { title: 'Tu mejor comida de proteína' },
      bestDay: { title: 'Tu mejor día de proteína', detail: (avg: number) => `${n(avg)}g de proteína en promedio.` },
      firstMeal: {
        title: 'Una buena primera comida ayuda',
        detail: (sh: number, sd: number, wh: number, wd: number) =>
          `Cuando empiezas con 25g+ de proteína, la comes toda ${n(sh)} de ${n(sd)} veces. Los otros días: ${n(wh)} de ${n(wd)}.`,
      },
      firstMealAvg: {
        detail: (grams: number) =>
          grams >= 25 ? 'de proteína en promedio. Eso hace más fácil el resto del día.' : 'de proteína en promedio. Prueba 25g+ a primera hora y el resto del día se vuelve más fácil.',
      },
      timing: {
        title: 'Cuándo llega',
        detail: (pct: number) =>
          pct >= 55
            ? 'de tu proteína llega después de las 5\u00A0p.\u00A0m. Un poco más temprano la repartiría mejor.'
            : pct <= 35
              ? 'de tu proteína llega después de las 5\u00A0p.\u00A0m. La mayor parte llega antes, y eso ayuda.'
              : 'de tu proteína llega después de las 5\u00A0p.\u00A0m. Bien repartida en el día.',
      },
      workout: {
        title: 'Los días que te mueves',
        detail: (w: number, r: number) =>
          w >= r
            ? `en días de entrenamiento, y ${n(r)}g los otros días. Tu cuerpo recibe lo que necesita.`
            : `en días de entrenamiento, y ${n(r)}g los otros días. Algo con proteína después de entrenar lo emparejaría.`,
      },
      consistency: {
        detail: (count: number, full: number) => `días registrados, ${fullDays(full)}. ${count >= 10 ? 'Eso es cuidarte mucho.' : 'Cada día registrado me ayuda a ayudarte.'}`,
      },
    },
    plate: {
      none: 'Registra una comida hoy y te cuento de ella.',
      tiers: { power: 'Llena de proteína', solid: 'Un buen plato', boost: 'Cabe un poco más' },
      lines: {
        power: '30g+ en una comida. Eso te va a llenar por un buen rato.',
        solid: (toAim: number) => `${n(toAim)}g más y llega a 30g.`,
        boost: (toAim: number) => `Agrega ${n(toAim)}g y llega a 30g.`,
      },
      boostsTitle: 'Cosas fáciles para sumar, un toque para registrar',
    },
  },
  grocery: {
    entryDetail: (count: number, store: string | null) => {
      const things = count === 1 ? '1 cosa' : `${n(count)} cosas`;
      return store === null ? `Elige una tienda y pide ${things}` : `Pide ${things} en ${store}`;
    },
    entryBest: (seconds: number) => `Unos ${n(seconds)} s por artículo`,
    kicker: 'Tus compras',
    readyHint: (store: string) => `Una tarjeta a la vez: búscalo en ${store}, agrégalo y toca En mi carrito. Sin prisa.`,
    readyBest: (seconds: number) => `Lo más rápido hasta ahora: ${n(seconds)} s por artículo.`,
    readyFirst: 'Una cosa a la vez, y la lista queda lista.',
    start: 'Empezar a comprar',
    doneTitle: 'Todo en tu carrito',
    doneTime: (time: string) => `Listo en ${time}`,
    newBest: 'Tu compra más rápida',
    best: (seconds: number) => `Lo más rápido: ${n(seconds)} s por artículo`,
  },
  chef: {
    cheers: ['Qué bien.', 'Ya huele rico.', 'Mírate nada más.', 'Lo haces ver fácil.', 'Ya casi.', 'Prueba mientras cocinas.'],
    halfway: 'Ya vas a la mitad.',
    doneTitle: 'Ya está. Que lo disfrutes.',
    rank: { rookie: 'Primeros platos', home_cook: 'Cocina de casa', line_cook: 'Cocina de línea', head_chef: 'Jefatura de cocina' },
    topRank: 'Cada plato sigue contando.',
    rankUp: (rank: string) => `Llegaste a ${rank}`,
  },
  moves: {
    weekStreakStart: 'Muévete una vez esta semana para empezar una racha',
    total: (count: number) => (count === 1 ? '1 entrenamiento' : `${n(count)} entrenamientos`),
    bestsTitle: 'Tus mejores marcas',
    noBest: 'Todavía nada aquí',
    distanceTitle: 'Tu ritmo y distancia',
    empty: 'Registra una caminata o un entrenamiento y aparece aquí.',
    powerUp: 'Registrar entrenamiento',
    powerUpDetail: 'Una caminata también cuenta',
    newBestTitle: '¡Tu mejor marca hasta ahora!',
    newBest: {
      longest: (minutes: number) => `Tu sesión más larga hasta ahora: ${minutes} min.`,
      bestDayMinutes: (minutes: number) => `Tu día con más movimiento: ${minutes} min.`,
      bestWeekCount: (count: number) => `Tu semana con más entrenamientos: ${count}.`,
    },
    distanceHint: 'Describe una caminata o carrera con distancia, como "caminé 3 km en 40 min", para ponerlos.',
  },
  workout: {
    title: 'Registrar entrenamiento',
    describePlaceholder: 'Como "caminé con la carriola"',
    examples: ['30 min de caminata rápida', '45 min de pilates', '1 hora de baile', 'Corrí 5 km en 28 min'],
    readAsParts: (count: number) => `Leído como ${n(count)} entrenamientos`,
    log: 'Registrarlo',
  },
  workouts: {
    title: 'Cómo te moviste hoy',
    addLabel: 'Registrar un entrenamiento',
    emptyShare: '¿Te moviste hoy? Una caminata cuenta, y se suma al máximo de hoy.',
    emptyOff: '¿Te moviste hoy? Una caminata cuenta.',
  },
  swap: {
    tagline: 'La comida que quieres, y que sí te llena. Toca uno, o escribe el tuyo.',
    xpChip: (points: number) => `+${n(points)} puntos por antojo`,
    shuffleHint: 'Buscando uno que sí te llene',
    flipsHeader: (count: number) => (count === 1 ? '1 forma de prepararlo' : `${n(count)} formas de prepararlo`),
    doneXp: (points: number) => `+${n(points)} puntos`,
    collectionChip: (made: number, total: number) => `${n(made)} de ${n(total)} versiones hechas`,
    tileLabel: (label: string, made: number, total: number) => (total > 0 && made === total ? `${label}, todas hechas` : `${label}, ${n(made)} de ${n(total)} versiones hechas`),
    collectedNew: (made: number, total: number, craving: string) => `¡Una nueva! ${n(made)} de ${n(total)} versiones de ${craving} hechas`,
    collectedAgain: (made: number, total: number, craving: string) => `Hecha otra vez. ${n(made)} de ${n(total)} versiones de ${craving} hechas`,
    mastered: (label: string) => `${label}: ¡todas hechas!`,
    masteredLine: 'Ya las probaste todas. ¿Cuál fue tu favorita?',
  },
  settings: {
    soundsDetail: 'Sonidos suaves al registrar, terminar un pequeño logro y subir de nivel. En silencio cuando tu teléfono está en silencio.',
    coachNudgesLabel: 'Ideas del Coach',
    coachNudgesDetail: 'Los recordatorios de comida llegan con una idea de qué comer después, con la forma de hablar de tu Coach.',
    nextNudge: (time: string, title: string, body: string) => `El próximo, ${time}: ${title}. ${body}`,
  },
  coach: {
    protein_days: (hit: number, count: number) => `Comiste toda tu proteína en ${n(hit)} de ${n(count)} días.`,
    best_protein_meal: (meal: string, grams: number) => `Tu mejor comida de proteína esta semana: ${meal}, ${g(grams)}.`,
    swaps: (count: number) => `${count === 1 ? '1 antojo volteado' : `${n(count)} antojos volteados`} hasta ahora. Cada vez comiste lo que querías.`,
    streak: (count: number) => `${n(count)} días seguidos de cuidarte.`,
    top_protein_food: (food: string) => `La mayor parte de tu proteína viene de ${food}. Muy buena opción.`,
  },
  checkin: {
    light: 'Ayer comiste poco. Un buen desayuno te ayudaría.',
    protein: (grams: number) => `Ayer comiste toda tu proteína, ${g(grams)}.`,
    meals: (meals: number, streak: number) =>
      `Ayer: ${meals === 1 ? '1 comida registrada' : `${n(meals)} comidas registradas`}. ${streak === 1 ? '1 día' : `${n(streak)} días seguidos`}.`,
  },
  voice: {
    hitsTarget: (after: number, target: number) => `${g(after)} de ${g(target)}. Esa es toda tu proteína de hoy.`,
    bonus: (after: number, target: number) => `${g(after)} hoy, un poco más de tus ${g(target)}. Todo bien.`,
  },
  coachNudge: {
    title: (vibe: CoachVibe, slot: PathSlot, name: string | null) => {
      const of = SLOTS_OF[slot];
      if (vibe === 'science') return `Ventana ${of} abierta`;
      return vibe === 'hype' && name ? `¡Hora ${of}, ${name}!` : `Hora ${of}`;
    },
    body: (vibe: CoachVibe, dish: string, plusG: number, afterG: number | null, targetG: number, planned: boolean) => {
      const plus = n(plusG);
      const target = n(targetG);
      if (vibe === 'science') {
        const name = planned ? `Planeado: ${dish}` : dish;
        const pct = Math.round((100 * (afterG ?? plusG)) / Math.max(targetG, 1));
        return afterG === null ? `${name}: ${plus}g de proteína, ${pct}% de tus ${target}g.` : `${name}: ${plus}g de proteína, para llegar a ${n(afterG)}g (${pct}% de ${target}g).`;
      }
      const lead = planned ? `${dish} está en tu plan.` : `¿Qué tal ${dish}?`;
      if (afterG === null) return `${lead} Tiene ${plus}g de proteína.`;
      return afterG >= targetG ? `${lead} Completa tu proteína de hoy.` : `${lead} Te lleva a ${n(afterG)}g de ${target}g.`;
    },
  },
  stop: {
    heading: { breakfast: 'Hora del desayuno', lunch: 'Hora del almuerzo', dinner: 'Hora de la cena' },
    kicker: 'Lo que sigue',
    lands: (grams: number, target: number) => (grams >= target ? `Te lleva a ${n(grams)}g, toda tu proteína` : `Te lleva a ${n(grams)}g de ${n(target)}g`),
    hitTitle: 'Esa es toda tu proteína de hoy',
    hitLine: (grams: number, target: number) => `${n(grams)}g de ${n(target)}g. Lo que sigue es extra.`,
    noneLine: 'Registra lo que comes y el Coach planea el resto de tu día.',
    nudgeMe: 'Recuérdame en cada comida',
    nudgesOn: 'Recordatorios activados',
    nudgesOnToast: 'Te recuerdo a tus horas de comida, con una idea de qué comer.',
    nudgesFailed: 'No pudimos activar los recordatorios ahora. Revisa tu conexión y toca otra vez.',
  },
  eatingOut: {
    snapHint: 'Te busco algo rico ahí, con mucha proteína.',
    reading: ['Leyendo el menú', 'Buscando proteína', 'Buscando extras fáciles', 'Eligiendo tu pedido'],
    resultKicker: 'Tu pedido',
    powerUpsTitle: 'Extras fáciles',
    quickHint: 'Tómale foto al menú, y te busco algo rico.',
    logHint: 'Algo rico, estés donde estés',
  },
  grab: {
    reading: ['Abriendo el enlace', 'Buscando la receta', 'Contando la proteína', 'Buscando extras fáciles'],
    limitPage: 'Se acabaron las lecturas de IA de hoy, así que esta es la receta de la página. Los extras fáciles vuelven mañana.',
    packed: 'Llena de proteína',
    powerTitle: 'Haz que llene más',
    powerUpStep: (how: string) => `Extra: ${how}`,
    powerAdded: (grams: number) => `+${grams}g de proteína por los extras`,
    powered: 'Extra',
    coachLink: '¡Eso parece un enlace de receta! ¿La atrapo? Cuento la proteína y busco extras fáciles.',
  },
  coachMemory: {
    ack: {
      win: 'Qué bueno que funcionó. Lo vuelvo a traer.',
    },
    winBack: (name: string, grams: number) => `La última vez, ${name} te dio +${grams}g. ¿Se te antoja otra vez?`,
    experimentDone: (title: string) => `${title}: ¡listo!`,
    empty: 'Cuéntame qué te encanta, qué dejar fuera o cuándo te mueves, aquí o en el chat, y lo recuerdo.',
    mvp: 'Comida de la semana',
    proteinDays: 'Días con toda la proteína',
    workedStarts: (count: number) => `${count} ${plural(count, 'buena primera comida', 'buenas primeras comidas')} (25g+ de proteína)`,
    triedHit: (title: string) => `${title}: ¡lo hiciste!`,
    triedPart: (title: string, done: number, target: number) => `${title}: ${done} de ${target}. Buen intento.`,
    start: 'Quiero probarlo',
    started: 'Yo llevo la cuenta por ti.',
    experiments: {
      steady: {
        title: '5 días esta semana',
        why: (count: number) => (count === 0 ? 'Semana nueva, nuevo comienzo.' : `Registraste ${days(count)}.`),
      },
      strong_start: {
        title: 'Buenas primeras comidas',
        why: (count: number) => (count === 0 ? 'El desayuno son los 25g más fáciles del día.' : `${days(count)} ${plural(count, 'empezó', 'empezaron')} con 25g+ de proteína.`),
        how: 'Empieza 3 días con 25g+ de proteína: huevos y yogur griego, o un batido.',
      },
      front_load: {
        title: 'Un almuerzo más grande',
        why: (pct: number) => `El ${pct}% de tu proteína llegó después de las 5\u00A0p.\u00A0m.`,
        how: 'Come la mitad de tu proteína antes de las 5\u00A0p.\u00A0m. en 3 días. Un almuerzo más grande lo logra.',
      },
      protein_days: {
        title: 'Suficiente proteína, más seguido',
        why: (count: number) => (count === 0 ? 'El primero está más cerca de lo que parece.' : `Comiste toda tu proteína ${days(count)}.`),
        how: 'Come toda tu proteína 4 días. Planea mi día te muestra cómo.',
        goal: (count: number) => fullDays(count),
      },
      train_refuel: {
        title: 'Moverte y comer bien',
        why: (count: number) => (count === 0 ? 'Una buena comida después de entrenar es la mitad.' : `Te moviste ${days(count)}.`),
        how: 'En 2 días de entrenamiento, come también toda tu proteína.',
        goal: (count: number) => `${count} días de entrenamiento, comiendo bien`,
      },
      chef_week: {
        title: 'Cocina dos platos nuevos',
        why: (dishes: number) =>
          dishes === 0 ? 'El Modo chef te lleva por cualquier receta, paso a paso.' : `Cocinaste ${dishes} ${plural(dishes, 'plato', 'platos')} en Modo chef.`,
        how: 'Cocina 2 platos distintos en Modo chef. Elige los que de verdad quieras comer.',
      },
    },
  },
  feel: {
    saved: 'Anotado. Cada revisión lo hace más claro.',
    experiments: {
      strong_start: {
        name: 'Una buena primera comida',
      },
      fiber_up: { name: 'Más fibra', what: 'Toda tu fibra del día', why: 'La fibra alimenta tu intestino y te llena por más tiempo.' },
      protein_days: { what: 'Toda tu proteína del día' },
      move_daily: { what: 'Una caminata o un entrenamiento cada día' },
    },
    patternNames: {
      strong_start: 'Una buena primera comida',
      fiber_up: 'Toda tu fibra',
      protein_days: 'Toda tu proteína',
      move_daily: 'Días que te mueves',
    },
    patternOn: {
      strong_start: 'En días con una buena primera comida',
      fiber_up: 'En días con toda tu fibra',
      protein_days: 'En días con toda tu proteína',
      move_daily: 'En días que te mueves',
    },
  },
  calm: {
    calmLine: (meals: number) =>
      meals <= 0 ? 'Come cuando quieras.' : meals === 1 ? 'Buen comienzo.' : meals === 2 ? 'Dos comidas. Vas muy bien.' : 'Hoy te alimentaste bien.',
  },
  glp1: {
    heroBody: 'Cuando el apetito baja, cada bocado cuenta. La proteína protege tu músculo, el agua y la fibra mantienen todo en movimiento, y poco y seguido te sostiene.',
    tips: { tired: 'La poca energía puede ser falta de comida. Una comida pequeña con proteína y algo de carbohidratos, más agua, suele ayudar.' },
    strengthDone: 'Fuerza lista por esta semana. Tus músculos lo van a conservar.',
  },
  cycle: {
    title: 'Tu ciclo',
    settingBody: 'Consejos de comida y movimiento que siguen tu ciclo, con un anillo de fase en Hoy.',
    paused: 'La página de tu ciclo está en pausa mientras estás embarazada o dando pecho.',
    entryOff: 'Tu próximo periodo y comida para cada fase.',
    open: 'Abrir tu ciclo',
    kicker: 'Tu ciclo',
    turnOn: 'Seguir mi ciclo',
    turnOff: 'Dejar de seguir mi ciclo',
    turnedOn: 'Listo, seguimos tu ciclo. Tu anillo está en Hoy.',
    heroTitle: 'Come bien todo el mes',
    goodTip: 'Me encanta. Sigue comiendo bien.',
    phaseWhat: { period: 'La energía puede bajar y pueden aparecer cólicos. Sé amable contigo y sigue comiendo bien.' },
    phaseMove: {
      follicular: 'La fuerza suele subir ahora. Una buena semana para levantar un poco más de peso, si te gusta.',
      ovulation: 'Mucha gente siente más fuerza ahora. Calienta bien y disfrútalo.',
    },
  },
  recovery: {
    titles: { short_night: 'Noche corta. Tómalo con calma hoy.', hard_workout: 'Gran entrenamiento. Come bien hoy.' },
    rechargeTitle: 'Tres cosas que ayudan',
    parts: { protein: 'Una comida con proteína' },
    batteryLabel: (done: number) => `${done} de 3 listas`,
    recharged: 'Las tres. Eso debería ayudar el resto del día.',
    rechargedShort: 'Las tres listas',
  },
  muscle: {
    kicker: 'Conserva tu fuerza',
    rule: 'Ejercicio de fuerza y toda tu proteína el mismo día hacen un día de músculo. Dos de esos llenan una semana.',
    locked: (count: number) => (count > 2 ? `Semana llena, con ${count} días de músculo` : 'Semana llena'),
    todayMuscle: 'Un día de músculo. El ejercicio de fuerza con proteína es como conservas el músculo.',
    todayLifted: (grams: number) => `Hiciste tu ejercicio de fuerza. ${grams}g más de proteína lo hacen un día de músculo.`,
    todayLiftedCalm: 'Hiciste tu ejercicio de fuerza. Con toda tu proteína es un día de músculo.',
    todayProtein: 'Tu proteína está lista. Ejercicio de fuerza hoy lo hace un día de músculo.',
    todayNeither: 'Ejercicio de fuerza y toda tu proteína el mismo día hacen un día de músculo.',
    muscleUpLocked: (weeks: number) => `¡Día de músculo! Semana llena: racha de ${weeks} ${plural(weeks, 'semana', 'semanas')}.`,
    dayStates: { lift: 'ejercicio de fuerza', protein: 'toda tu proteína' },
    inviteBody:
      'Dos entrenamientos de fuerza por semana, cada uno en un día en que comes toda tu proteína, te ayudan a construir y conservar músculo. Importa más con cada año después de los 40.',
    progressTitle: 'Conserva tu fuerza',
    progressWeek: (date: string, locked: boolean) => `Semana del ${date}: ${locked ? 'llena' : 'sin llenar'}`,
    coachPill: (weeks: number) => `Conserva tu fuerza: ${weeks} ${plural(weeks, 'semana', 'semanas')}`,
    coachLifted: 'Hoy hiciste ejercicio de fuerza, así que la proteína es la otra mitad de un día de músculo.',
  },
  plus: {
    lockedIn: 'Ya es tuyo',
    dropKicker: 'Tu precio más bajo está listo',
    homeLabel: (from: string, to: string) => `Tu precio más bajo está listo: de ${from} a ${to} al mes. Toca para reclamarlo.`,
    settingsClaim: (price: string) => `Tu precio más bajo está listo: reclama ${price}`,
  },
  firstWeek: {
    names: {
      quests: 'Pequeños logros',
      power: 'Voltea el antojo y movimiento',
    },
    blurbs: {
      quests: 'Tres pequeños logros cada día y algo más grande cada semana. Se marcan solos mientras registras.',
      coach: 'Alguien a quien preguntarle sobre comida, energía o antojos, a cualquier hora.',
      power: 'Convierte un antojo en algo que te dura más, registra una caminata y conoce tu puntaje de salud.',
      feel: 'Descubre cómo te hace sentir la comida, arma un grupo con amigos y conserva tu fuerza.',
      wrapped: 'Una temporada nueva cada cuatro semanas y tu semana contada como historia cada domingo.',
    },
    tryIt: {
      quests: 'Ver mis pequeños logros',
    },
    dayOneName: 'Tus primeras comidas',
    dayOneTitle: 'Día 1: tu primera comida',
    dayOneBody: 'Registra una comida y mira lo que te da. Algo nuevo se abre cada día de esta semana.',
    unlockedEyebrow: (day: number) => `Nuevo en el día ${day}`,
    letsGo: 'Muéstrame',
    gradDays: (count: number) => `Estuviste aquí ${count} días esta semana.`,
    reminderBodies: {
      quests: 'Tres pequeños logros te esperan. Registra una comida para marcar uno.',
      power: '¿Tienes un antojo? Voltéalo en algo que te dura más.',
      feel: 'Descubre cómo te hace sentir la comida, y trae a alguien contigo.',
    },
  },
  comeback: {
    welcomeRun: (count: number, points: number) => `Registra una comida ${count} días esta semana para volver con calma, y +${points} puntos.`,
    welcomeDayOne: (more: number, points: number) => `El día 1 ya está. Una comida ${more} días más esta semana suma +${points} puntos.`,
    eyebrow: 'Semana de regreso',
    awayBody: (count: number, points: number) => `Registra una comida para encender tu llama y llenar el día 1. Una comida ${count} días esta semana suma +${points} puntos.`,
    dayTitle: (day: number, of: number) => `De vuelta: día ${day} de ${of}`,
    runBody: (more: number, weekday: string, points: number) => `${more} ${plural(more, 'día', 'días')} más con una comida, hasta el ${weekday}, para +${points} puntos.`,
    runBodyToday: (points: number) => `Registra una comida hoy para terminarla, y +${points} puntos.`,
    doneTitle: 'Ya estás de vuelta',
    doneBody: (points: number) => `+${points} puntos. Volver es lo difícil, y lo hiciste.`,
    noteFirst: () => 'Una comida la enciende otra vez. No hay nada que recuperar.',
    noteSecond: (best: number) =>
      best > 1 ? `Tu nivel, tus insignias y tu mejor racha de ${best} días te esperan. Con una comida basta.` : 'Tu nivel y tus insignias te esperan. Con una comida basta.',
    toastTitle: 'Ya estás de vuelta',
    toastBody: (points: number) => `+${points} puntos por volver y seguir.`,
  },
  freezes: { earnedTitle: 'Ganaste un protector', nice: 'Qué bien' },
  invites: { friendGoing: '+1 mes para los dos', friendGoingFull: 'Ya es parte', openedGo: 'Empezar a usarla' },
  widget: {
    hit: '¡Todo listo!',
    hitLines: ['Toda tu proteína. Comiste bien.', 'Toda tu proteína de hoy.', 'Proteína lista por hoy.', 'Hoy te alimentaste bien.'],
    inlineHit: (grams: number) => `${Math.round(grams)}g de proteína, todo listo`,
  },
  garden: {
    fiberHit: (grams: number) => `${grams}g, lista`,
    fiberLine: (grams: number, target: number) => (grams >= target ? `Toda tu fibra: ${grams}g de ${target}g` : `${grams}g de ${target}g`),
  },
  siri: {
    say: {
      protein: (grams: number, targetG: number) => `Llevas ${grams} gramos de proteína. Con ${targetG - grams} más llegas a ${targetG}.`,
      proteinHit: (grams: number) => `Esa es toda tu proteína de hoy, ${grams} gramos. Comiste bien.`,
      nextHit: 'Ya comiste toda tu proteína hoy. Come lo que se sienta bien.',
      nextNone: 'Abre Net AI, y Planea mi día tiene una idea para ti.',
      waterExtra: (glass: number) => `Vaso ${glass}. Un poquito extra.`,
    },
    settings: { watchBody: 'Tu anillo, tu racha y qué comer después, en la muñeca. Toca un clásico para registrarlo o agrega un vaso de agua.' },
  },
};
