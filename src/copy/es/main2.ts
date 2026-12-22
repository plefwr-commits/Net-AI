// Stage 53: the main copy in Spanish, part 2 (usuals through Make it yours).

import type { Copy } from '../en-US.ts';
import { formatGrams, formatNumber, formatServings } from '../format.ts';
import type { Widen } from '../types.ts';

type Part2 = Pick<Widen<Copy>, 'usuals' | 'log' | 'whatFits' | 'ideas' | 'home' | 'flip' | 'power' | 'health' | 'personal'>;

const GREETINGS = { morning: 'Buenos días', afternoon: 'Buenas tardes', evening: 'Buenas noches' } as const;

export const esPart2: Part2 = {
  usuals: {
    title: 'Tus clásicos',
    hint: 'Toca para registrarlo otra vez.',
    numbers: (protein: number, kcal: number) => `${formatGrams(protein)} de proteína, ${formatNumber(kcal)} cal`,
    times: (n: number) => (n === 1 ? 'Una vez últimamente' : `${n} veces últimamente`),
    logAgain: (name: string) => `Registrar ${name} otra vez`,
  },
  log: {
    title: 'Registrar comida',
    back: 'Atrás',
    earlierTitle: (weekday: string) => `Agregar al ${weekday}`,
    earlierDetail: (day: string) => `¿Olvidaste una comida el ${day}? Agrégala aquí y el orbe de ese día y tu racha se ponen al día.`,
    earlierMeal: '¿Qué comida?',
    addingTo: (weekday: string, meal: string) => `Agregando al ${meal} del ${weekday}`,
    modes: { photo: 'Foto', search: 'Buscar', barcode: 'Código', type: 'Escribir' },
    typeHint: '¿Sabes los números? De un menú o una etiqueta, escríbelos.',
    typeNameLabel: '¿Qué era?',
    typeNamePlaceholder: '¿Qué era? (opcional)',
    typeDefaultName: 'Registro rápido',
    typeCalories: 'Calorías',
    typeCaloriesUnit: 'cal',
    typeProtein: 'Proteína',
    typeProteinUnit: 'g',
    typeNext: 'Siguiente',
    typeTooMuch: {
      calories: 'Hasta 5,000 cal por registro. ¿Lo divides en dos?',
      protein: 'Hasta 500g de proteína por registro. ¿Lo divides en dos?',
    },
    typeProteinHigh: 'Eso es más proteína de la que caben en esas calorías. Vale la pena revisarlo.',
    estimate: 'Aproximado. Ajústalo si hace falta.',
    saving: 'Guardando',
    stillSaving: 'Todavía guardando',
    saveFailed: 'Todavía no se guarda',
    retry: 'Reintentar',
    snap: 'Foto',
    reading: 'Leyendo tu comida',
    pickClosest: 'Elige la opción más parecida, o búscala.',
    notRight: '¿No es? Mejor búscala',
    photoFallback: 'No pudimos leer esa foto. Mejor búscala.',
    signUp: 'Regístrate gratis',
    cameraNeeded: 'Net AI necesita la cámara para leer tus comidas y códigos de barras.',
    allowCamera: 'Permitir la cámara',
    cameraBlocked: 'El acceso a la cámara está apagado para Net AI. Actívalo en los ajustes de tu teléfono, o mejor busca.',
    scanHint: 'Apunta a un código de barras',
    lookingUp: 'Buscándolo',
    barcodeNotFound: 'No encontramos ese producto. Mejor búscalo.',
    barcodeError: 'No pudimos buscarlo ahora. Mejor búscalo.',
    searchPlaceholder: 'Busca comidas, como "plátano"',
    searching: 'Buscando',
    noMatches: 'Todavía no hay resultados. Prueba con menos palabras.',
    portionLabel: 'Porción',
    howMuch: 'Cuánto',
    resultProtein: 'proteína',
    resultCalories: 'calorías',
    logIt: 'Registrarlo',
    perPortion: (kcal: number, protein: number, portion: string) =>
      `${formatNumber(kcal)} cal, ${formatGrams(protein)} de proteína por ${portion}`,
  },
  whatFits: {
    button: '¿Qué va después?',
    finding: 'Buscando lo que va',
    atMax: 'En tu máximo. Si todavía tienes hambre, esto es lo que mejor va.',
    logIt: 'Registrarlo',
    close: 'Cerrar',
    noneRightNow: 'No encontramos nada ahora.',
    tryAgain: 'Intentar de nuevo',
  },
  ideas: {
    title: 'Ideas de comida',
    subtitle: 'Cinco ideas que van con tu día, proteína primero. Desliza a la derecha para registrar una, o pasa a la siguiente.',
    mealLabel: 'Ideas para',
    meals: { breakfast: 'Desayuno', lunch: 'Almuerzo', dinner: 'Cena', snack: 'Snack' },
    deal: 'Repartir 5 ideas',
    dealing: 'Barajando',
    counter: (n: number, total: number) => `${n} de ${total}`,
    minutes: (m: number) => (m <= 1 ? 'Listo para comer' : `${m} min`),
    tapForRecipe: 'Toca para ver la receta',
    tapToFlipBack: 'Toca para voltearla',
    ingredients: 'Ingredientes',
    steps: 'Pasos',
    ingredientLine: (line: string) => `• ${line}`,
    stepLine: (n: number, line: string) => `${n}. ${line}`,
    logIt: 'Registrar esta',
    skip: 'Pasar',
    stampLog: 'Registrar',
    stampSkip: 'Pasar',
    atMax: 'En tu máximo. Si todavía tienes hambre, estas son ligeras y con proteína.',
    done: 'Esas eran todas.',
    doneDetail: 'Reparte otra vez para cinco ideas nuevas.',
    dealAgain: 'Repartir 5 más',
    noneRightNow: 'No pudimos repartir ideas ahora.',
    tryAgain: 'Intentar de nuevo',
    back: 'Atrás',
    homeTitle: 'Ideas de comida',
    homeDetail: 'Cinco ideas que van con tu día. Desliza para elegir una.',
  },
  home: {
    today: 'Hoy',
    settings: 'Ajustes',
    logFood: 'Registrar comida',
    swapIt: 'Voltea el antojo',
    mealsTitle: 'Comidas de hoy',
    noMealsYet: 'Todavía no registras nada hoy.',
    firstMeal: 'Toma foto de tu primera comida',
    firstMealIdeas: '¿No sabes qué comer? Mira ideas para ti',
    firstMealLine: 'Tus comidas llegan aquí, con las fotos que tomas.',
    proteinLabel: 'Proteína',
    edit: 'Editar',
    delete: 'Borrar',
    editPortionTitle: 'Porción',
    done: 'Listo',
    deleteMeal: 'Borrar esta comida',
    deleteConfirm: 'Toca otra vez para borrarla',
    servings: (servings: number, portion: string) => (servings === 1 ? portion : `${formatServings(servings)} x ${portion}`),
    mealNumbers: (kcal: number, protein: number) => `${formatNumber(kcal)} cal, ${formatGrams(protein)} de proteína`,
    mealProtein: (protein: number) => `${formatGrams(protein)} de proteína`,
    loading: 'Cargando',
    energyLegend: 'Energía',
    proteinLegend: 'Proteína',
    mealCalories: (kcal: number) => `${formatNumber(kcal)} cal`,
    deltaCalories: (kcal: number) => `+${formatNumber(kcal)} cal`,
    deltaProtein: (grams: number) => `+${formatGrams(grams)} de proteína`,
    dateLine: (weekday: string, month: string, day: number) => `${weekday} ${day} de ${month}`,
    greeting: (part: 'morning' | 'afternoon' | 'evening' | 'night', name: string) =>
      part === 'night' ? `¿Sigues despierto, ${name}?` : `${GREETINGS[part] ?? GREETINGS.morning}, ${name}`,
    focusLine: {
      energy: 'Comidas constantes, energía constante. Vamos a mantenerte con combustible.',
      strength: 'La proteína construye fuerza. Vamos a alimentarla.',
      health: 'Hábitos pequeños hoy, un tú más sano después.',
      confidence: 'Llegaste. Eso cuenta.',
      performance: 'Combustible hoy para tu mejor próxima sesión.',
    },
    nudgeTitle: 'Haz tuya Net AI',
    nudgeBody: 'Agrega tu nombre, lo que más te importa y cómo comes. Todo se ajusta a ti.',
    nudgeCta: 'Hazla tuya',
    nudgeDismiss: 'Ahora no',
  },
  flip: {
    name: 'Voltea el antojo',
    tagline: 'El mismo antojo, más proteína.',
    count: (n: number) =>
      n === 0 ? 'Voltea tu primero' : n === 1 ? '1 antojo volteado hasta ahora' : `${formatNumber(n)} antojos volteados hasta ahora`,
    xp: '+25 XP',
  },
  power: {
    name: 'Power Up',
    tagline: 'Registra un entrenamiento. Cada movimiento cuenta.',
    thisWeek: (n: number) => (n === 0 ? 'Ninguno esta semana todavía' : n === 1 ? '1 esta semana' : `${n} esta semana`),
    xp: '+15 XP',
  },
  health: {
    tab: 'Salud',
    title: (name: string | null) => (name ? `La salud de ${name}` : 'Tu salud'),
    subtitle: 'Medido con tu cuerpo y tus registros. Toca cualquiera para ver más.',
    pregnantNote: 'El embarazo y la lactancia cambian estos números. Revísalos con tu médico.',
    status: { great: 'Fuerte', good: 'En camino', building: 'Construyendo', none: 'Registra para verlo', info: '' },
    how: 'Cómo funciona',
    hide: 'Entendido',
    titles: {
      energy: 'Energía que usa tu cuerpo',
      protein: 'Proteína para tu peso',
      active: 'Minutos activos',
      perMeal: 'Proteína por comida',
      rhythm: 'Ritmo de comidas',
      weight: 'Rango de peso saludable',
      water: 'Agua cada día',
    },
    energyValue: (kcal: number) => `${formatNumber(kcal)} cal en reposo`,
    energyLine: (kcal: number) =>
      `Unas ${formatNumber(kcal)} cal en un día normal, con tu vida diaria. Los entrenamientos suman a eso.`,
    energyHow:
      'Calculado con la ecuación de Mifflin-St Jeor a partir de tu edad, estatura, peso y sexo, y luego qué tan activo es un día normal. Tu plan empieza desde el mismo número. Es aproximado: cada cuerpo es un poco distinto.',
    proteinValue: (per: number | null, unit: string) => (per === null ? '' : `${per} g/${unit}`),
    proteinLine: (per: number | null, target: number, unit: string) =>
      per === null
        ? `Tu plan apunta a ${target} g por ${unit} de peso. Registra unos días para ver el tuyo.`
        : `Los días que registras, promedias ${per} g por ${unit}. Tu plan apunta a ${target}.`,
    proteinOlder: (floor: number, unit: string) => `Después de los 65, al menos ${floor} g por ${unit} ayuda a mantener los músculos fuertes.`,
    proteinHow: (build: number, hold: number, unit: string) =>
      `Tu proteína promedio en los días que registraste la última semana, dividida entre tu peso. Los planes para bajar o subir apuntan a ${build} g por ${unit} para proteger el músculo; mantener apunta a ${hold}.`,
    activeValue: (minutes: number, goal: number) => `${minutes} de ${goal} min`,
    activeLine: (minutes: number, goal: number) =>
      minutes >= goal
        ? 'Llegaste a la cantidad semanal que sugieren los expertos en salud. Semana fuerte.'
        : minutes === 0
          ? 'Haz Power Up para empezar esta semana. Cada minuto cuenta.'
          : `${goal - minutes} minutos más esta semana llegan a lo que sugieren los expertos en salud.`,
    activeHow:
      'Los expertos en salud (la OMS) sugieren al menos 150 minutos de actividad moderada por semana para adultos. Las sesiones intensas cuentan doble. Calculado con tus Power Ups desde el lunes.',
    perMealValue: (hits: number, meals: number) => (meals === 0 ? '' : `${hits} de ${meals}`),
    perMealLine: (hits: number, meals: number, average: number | null) =>
      meals < 3
        ? 'Registra unas comidas para ver cómo se reparte tu proteína.'
        : `${hits} de tus últimas ${meals} comidas tuvieron 25g+ de proteína. Tu promedio es ${average ?? 0}g por comida.`,
    perMealHow:
      'Los músculos se construyen mejor con unos 25 a 30g de proteína a la vez, repartidos en el día. Calculado con tus comidas de las últimas dos semanas.',
    rhythmValue: (hours: number | null) => (hours === null ? '' : `ventana de ${hours} h`),
    rhythmLine: (first: string | null, last: string | null) =>
      first && last ? `Casi siempre comes de las ${first} a las ${last}.` : 'Registra dos comidas al día por unos días para ver tu ritmo.',
    rhythmHow:
      'Tu primera y última comida de siempre, de días con dos comidas o más en las últimas dos semanas. Un ritmo constante ayuda a mantener estables la energía y el hambre.',
    weightValue: (min: string, max: string, unit: string) => `${min} a ${max} ${unit}`,
    weightLine: (bmi: number, inside: boolean) =>
      inside
        ? `Tu IMC es ${bmi}, dentro de ese rango para tu estatura.`
        : `Tu IMC es ${bmi}. El IMC es una guía aproximada: no distingue músculo de grasa.`,
    weightHow:
      'Los pesos con un IMC de 18.5 a 24.9 para tu estatura. El IMC es el peso dividido entre la estatura al cuadrado. Es una guía de población, no un veredicto sobre ti.',
    waterValue: (ml: number, imperial: boolean) =>
      imperial ? `Unas ${Math.round(ml / 237)} tazas` : `Unos ${(ml / 1000).toFixed(1)} L`,
    waterLine: (workoutMl: number, imperial: boolean) =>
      workoutMl > 0
        ? `Incluye unas ${imperial ? `${Math.round(workoutMl / 237)} tazas más` : `${(workoutMl / 1000).toFixed(1)} L más`} por el entrenamiento de hoy.`
        : 'Un punto de partida según tu peso. Más en días de calor y de entrenamiento.',
    waterHow: 'Unos 35 ml por kg de peso, más unos 500 ml por hora de ejercicio. La comida y otras bebidas también cuentan.',
    scoreTitle: 'Puntaje de salud',
    scoreStart: 'Empieza con tu primera comida',
    scoreStartLine: 'Hazte presente, come tu proteína, muévete. Cuánto comes nunca cuenta.',
    scoreLabels: { building: 'Construyendo', onTheWay: 'En camino', strong: 'Fuerte', thriving: 'Brillando' },
    parts: { showingUp: 'Constancia', protein: 'Proteína', moving: 'Movimiento', spread: 'Proteína repartida' },
    wins: {
      showingUp: 'registra algo hoy para seguir apareciendo.',
      protein: 'agrega una comida con proteína a tu próxima comida.',
      moving: 'un Power Up de 20 minutos es lo que más sube tu puntaje.',
      spread: 'apunta a 25g+ de proteína en tu próxima comida.',
    },
    quickestWin: (win: string) => `Tu victoria más rápida: ${win}`,
    scoreHow:
      'Cuatro hábitos de los últimos 7 días, cada uno vale un cuarto: los días que registraste, la proteína frente a tu plan, los minutos activos frente a 150, y las comidas con 25g+ de proteína. Cuánto comes nunca cuenta.',
    homeTitle: (name: string | null) => (name ? `${name}, tu puntaje de salud` : 'Tu puntaje de salud'),
    glasses: (n: number, target: number, imperial: boolean) => `${n} de ${target} ${imperial ? 'tazas' : 'vasos'}`,
    hydrated: '¡Hidratado! Buen trabajo.',
    glassLabel: (i: number, full: boolean, imperial: boolean) => `${imperial ? 'Taza' : 'Vaso'} ${i}${full ? ', lleno' : ''}`,
  },
  personal: {
    nameLabel: 'Nombre',
    namePlaceholder: 'Tu nombre',
    skip: 'Saltar por ahora',
    focus: {
      energy: { label: 'Más energía', detail: 'Combustible constante que dura todo el día.' },
      strength: { label: 'Más fuerza', detail: 'Proteína para construir y mantener músculo.' },
      health: { label: 'Salud a largo plazo', detail: 'Hábitos pequeños que suman.' },
      confidence: { label: 'Sentirme bien', detail: 'Estar ahí para ti, todos los días.' },
      performance: { label: 'Rendimiento', detail: 'Combustible para entrenar y competir.' },
    },
    dietLabel: '¿Cómo comes?',
    diets: { any: 'De todo', pescatarian: 'Pescetariano', vegetarian: 'Vegetariano', vegan: 'Vegano' },
    title: 'Hazla tuya',
    subtitle: 'Tu nombre, lo que más te importa y cómo comes. Net AI se ajusta a eso.',
    save: 'Guardar',
    saving: 'Guardando',
    saveFailed: 'No pudimos guardar eso. Revisa tu conexión e inténtalo de nuevo.',
    edit: 'Hazla tuya',
    summaryNoName: 'Agrega tu nombre',
    summary: (focus: string | null, diet: string, avoidLine: string | null) => [focus, diet, avoidLine].filter(Boolean).join(' · '),
    noFoods: (names: string) => `sin ${names}`,
    orJoin: ' ni ',
    skipsFoods: (n: number) => `evita ${n} comidas`,
    avoidLabel: '¿Hay algo que evitas?',
    practiceLabel: '¿Sigues alguna de estas?',
    practices: {
      kosher: 'Kosher',
      halal: 'Halal',
      keto: 'Keto',
      low_carb: 'Bajo en carbohidratos',
      paleo: 'Paleo',
      mediterranean: 'Mediterránea',
      no_pork: 'Sin cerdo',
      no_beef: 'Sin res',
      no_red_meat: 'Sin carne roja',
    },
    noFood: (food: string) => `sin ${food}`,
    listComma: ', ',
    menuMatches: (list: string) => `Cada receta e idea va a respetar: ${list}.`,
    avoids: { dairy: 'Lácteos', gluten: 'Gluten', nuts: 'Nueces', eggs: 'Huevo', fish: 'Pescado', shellfish: 'Mariscos', soy: 'Soya' },
  },
};
