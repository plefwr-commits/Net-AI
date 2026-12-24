// Stage 53: the main copy in Spanish, part 5 (Ask Coach).

import type { Copy } from '../en-US.ts';
import { formatNumber } from '../format.ts';
import type { Widen } from '../types.ts';

type Part5 = Pick<Widen<Copy>, 'coachChat'>;

const n = formatNumber;

export const esPart5: Part5 = {
  coachChat: {
    title: 'Coach',
    subtitle: 'Conoce tu día. Pregunta sobre comida, proteína, antojos o entrenamientos.',
    open: 'Pregúntale al Coach',
    online: 'Aquí para ti',
    inputLabel: 'Pregúntale lo que sea al Coach',
    placeholder: '¿Qué como después?',
    send: 'Enviar',
    typing: 'El Coach está escribiendo',
    you: 'Tú',
    back: 'Atrás',
    proteinPill: (g: number, target: number) => `${n(g)}g de ${n(target)}g de proteína`,
    streakPill: (days: number) => (days === 1 ? 'Racha de 1 día' : `Racha de ${n(days)} días`),
    limit: '¡Hoy preguntaste mucho! Por ahora te respondo directo desde tu día.',
    newDay: 'Un chat nuevo para un día nuevo.',
    suggestions: {
      protein: '¿Cómo logro mi proteína?',
      breakfast: '¿Qué es un buen desayuno?',
      lunch: '¿Qué almuerzo?',
      dinner: '¿Qué ceno?',
      snack: '¿Un snack rápido con mucha proteína?',
      craving: 'Tengo antojo de algo dulce',
      week: '¿Cómo me fue esta semana?',
      workout: '¿Qué como alrededor de un entrenamiento?',
      streak: '¿Cómo va mi racha?',
      water: '¿Cuánta agua hoy?',
    },
    actions: {
      log: 'Registrar comida',
      ideas: 'Ideas de comida',
      flip: 'Voltea el antojo',
      workout: 'Power Up',
      checkin: 'Hacer check-in',
      shopping: 'Lista de compras',
      progress: 'Mi progreso',
      health: 'Salud',
      personal: 'Hazla tuya',
      out: 'Comer fuera',
      outAt: (place: string) => `Pedido power en ${place}`,
      grab: 'Receta desde un enlace',
      grabThis: 'Atrapar esta receta',
      value: 'Estante de proteína barata',
      help: 'Más ayuda',
      safe: '¿Se puede comer?',
      support: 'Buscar apoyo',
      visit: 'Abrir mi página',
      why: 'Ver qué puede haber detrás',
      dinner: 'Decide la cena por mí',
      cook: (dish: string) => `Cocinar ${dish}`,
    },
    reply: {
      hello: (name: string | null) =>
        `${name === null ? '¡Hola!' : `¡Hola, ${name}!`} Conozco tu día hasta ahora. Pregúntame qué comer después, cómo va tu proteína o cómo voltear un antojo.`,
      proteinStart: (target: number, dish: string, grams: number) =>
        `Todavía no registras nada hoy, así que empecemos fuerte: ${dish} tiene ${n(grams)}g de proteína para tus ${n(target)}g.`,
      proteinThere: (g: number, target: number, toGo: number, dish: string, grams: number) =>
        `Llevas ${n(g)}g de ${n(target)}g de proteína. Faltan ${n(toGo)}g, y ${dish} tiene ${n(grams)}g. ¡Con eso llegas!`,
      proteinPart: (g: number, target: number, toGo: number, dish: string, grams: number) =>
        `Llevas ${n(g)}g de ${n(target)}g de proteína, faltan ${n(toGo)}g. ${dish} tiene ${n(grams)}g, un gran paso hacia allá.`,
      proteinHit: (g: number, target: number) =>
        `¡Proteína lograda! ${n(g)}g de ${n(target)}g hoy. Lo que sigue es extra. Buen trabajo.`,
      meal: (meal: string, dish: string, grams: number, minutes: number, hook: string) =>
        `Para ${meal}: ${dish}. ${n(grams)}g de proteína, listo en ${n(minutes)} minutos. ${hook}`,
      mealNone: (meal: string) => `Ideas de comida reparte ideas para ${meal} que van con cómo comes. Dale una vuelta.`,
      mealNames: { breakfast: 'el desayuno', lunch: 'el almuerzo', dinner: 'la cena', snack: 'un snack' },
      snack: (dish: string, grams: number, minutes: number) =>
        `Prueba ${dish}: ${n(grams)}g de proteína en ${n(minutes)} minutos. Victoria fácil.`,
      craving: (craving: string, flip: string, grams: number) =>
        `¿Antojo de ${craving}? Voltéalo: ${flip} tiene ${n(grams)}g de proteína y te sigue dando gusto.`,
      out: (place: string) =>
        `¿Vas a comer en ${place}? Armemos tu pedido power: lo que más proteína tiene del menú, más power-ups que suman.`,
      outAny: '¿Vas a comer fuera? Dime dónde, o tómale foto al menú, y armo tu pedido power con lo que más proteína tiene.',
      cravingAny: 'Dile a Voltea el antojo qué quieres, y encuentra una versión con más proteína que te sigue dando gusto.',
      week: (logged: number, proteinDays: number, powerUps: number) => {
        if (logged === 0) return 'Esta semana apenas empieza.';
        const parts = [
          logged === 1 ? '1 día registrado' : `${n(logged)} días registrados`,
          ...(proteinDays > 0 ? [proteinDays === 1 ? '1 día de proteína' : `${n(proteinDays)} días de proteína`] : []),
          ...(powerUps > 0 ? [powerUps === 1 ? '1 Power Up' : `${n(powerUps)} Power Ups`] : []),
        ];
        const last = parts.pop();
        return `Esta semana hasta ahora: ${parts.length > 0 ? `${parts.join(', ')} y ${last}` : last}.`;
      },
      weekStrong: 'Esa es una semana fuerte. ¡Sigue con todo!',
      weekBuilding: 'Cada día que apareces cuenta. Hoy es un gran día para sumar.',
      streak: (days: number) => `Racha de ${n(days)} días, y hoy ya cuenta. ¡Sigue sumando!`,
      streakToday: (days: number) => `¡Racha de ${n(days)} días! Registra lo que sea hoy para mantenerla.`,
      streakNone: 'Registra una comida hoy y empieza una racha nueva. Los pasos pequeños suman rápido.',
      workout: (dish: string, grams: number) =>
        `Antes: algo fácil de digerir como una hora antes, como un plátano con yogur. Después: apunta a 20 a 40g de proteína en las siguientes dos horas. ${dish} tiene ${n(grams)}g.`,
      workoutPlain:
        'Antes: algo fácil de digerir como una hora antes, como un plátano con yogur. Después: apunta a 20 a 40g de proteína en las siguientes dos horas.',
      water: (glasses: number) =>
        glasses === 0
          ? 'Todavía no marcas ningún vaso hoy. Ten una botella a la vista, y marca un vaso en Salud cada vez.'
          : `${glasses === 1 ? '1 vaso' : `${n(glasses)} vasos`} hasta ahora hoy. Ten una botella a la vista, y marca un vaso en Salud cada vez.`,
      sleep: 'Dormir bien hace más fácil manejar el hambre, los antojos y la energía. El check-in de la mañana lo registra y fija la misión del día.',
      calories: (eaten: number, max: number) => `Llevas ${n(eaten)} calorías hoy, y tu máximo es ${n(max)}.`,
      caloriesTarget: (eaten: number, target: number) => `Llevas ${n(eaten)} calorías hoy, y tu objetivo es ${n(target)}.`,
      caloriesQuiet: 'Inicio te muestra la proteína primero, así que yo también me quedo ahí.',
      weight: 'Lo constante gana. Logra tu proteína, sigue apareciendo y muévete casi todos los días. Progreso muestra tu tendencia, y el Dial de ritmo en Tú fija el paso.',
      weightGentle:
        'Ahora tu plan se trata de sentirte bien y con buen combustible. Logra tu proteína, come cuando tengas hambre, y pregúntale a tu médico o partera sobre cualquier cosa específica.',
      care: 'Tu cuerpo necesita combustible todos los días, y pasar sin comer casi siempre sale al revés. Si la comida se ha sentido difícil últimamente, un médico o un nutriólogo de verdad pueden ayudar. Aquí estoy para ideas fáciles cuando quieras.',
      crisis: 'Qué bueno que me lo dijiste. Importas mucho, y no tienes que cargar con esto a solas. Por favor, llama al 988 ahora y oprime 2 para español. Es gratis, de día y de noche, y te contesta una persona de verdad. Si estás en peligro, llama al 911.',
      medical: 'Esa es para tu médico o un nutriólogo, porque conocen tu salud. Yo te ayudo con ideas de comida que van con cómo comes.',
      style: 'Pon cómo comes y lo que evitas en Hazla tuya, y cada idea de aquí lo sigue, las mías también.',
      thanks: '¡Cuando quieras! Sigue apareciendo, está funcionando.',
      other: '¿No sabes qué preguntar? Toca un movimiento y yo sigo desde ahí: puedo trazar tu día, revisar tu refri o hacerte un quiz.',
    },
    vibes: { hype: 'Con todo', chill: 'Tranqui', science: 'Ciencia' },
    vibeLabel: (vibe: string) => `Estilo del Coach: ${vibe}. Toca para cambiarlo`,
    greet: {
      hype: {
        morning: (name: string | null) => (name === null ? '¡Buenos días! ¡Vamos!' : `¡Buenos días, ${name}! ¡Vamos!`),
        midday: (name: string | null) => `${name === null ? '¡Medio tiempo!' : `¡Medio tiempo, ${name}!`} Hagamos que cuente.`,
        evening: (name: string | null) => `${name === null ? '¡Buenas noches!' : `¡Buenas noches, ${name}!`} Hora del gran final.`,
        night: (name: string | null) => `${name === null ? '¡Desvelada!' : `¡Desvelada, ${name}!`} Modo búho.`,
      },
      chill: {
        morning: (name: string | null) => `Buenos días${name === null ? '' : `, ${name}`}. Qué gusto verte.`,
        midday: (name: string | null) => `Hola${name === null ? '' : `, ${name}`}. ¿Cómo te va el día?`,
        evening: (name: string | null) => `Buenas noches${name === null ? '' : `, ${name}`}. Hora de bajar el ritmo.`,
        night: (name: string | null) => `¿Sigues despierto${name === null ? '' : `, ${name}`}? Sin estrés.`,
      },
      science: {
        morning: (name: string | null) => `Buenos días${name === null ? '' : `, ${name}`}. Aquí están los datos de hoy.`,
        midday: (name: string | null) => `Revisión de mediodía${name === null ? '' : `, ${name}`}.`,
        evening: (name: string | null) => `Reporte de la noche${name === null ? '' : `, ${name}`}.`,
        night: (name: string | null) => `Números de madrugada${name === null ? '' : `, ${name}`}.`,
      },
    },
    read: {
      nothing: (pct: number, target: number) =>
        `Todavía no registras nada. Empezar con 30g ya es el ${n(pct)}% de tus ${n(target)}g.`,
      going: (g: number, toGo: number) => `${n(g)}g listos, faltan ${n(toGo)}g.`,
      close: 'Un snack y llegas.',
      plan: '¿Quieres que trace el resto?',
      hit: (g: number, target: number) => `Proteína lograda: ¡${n(g)}g de ${n(target)}g! Lo que sigue es extra.`,
      noticed: 'También noté un patrón en tus registros.',
      facts: [
        'Dato: la proteína es la que más llena de los tres macros.',
        'Dato: tu cuerpo aprovecha mejor la proteína repartida en las comidas, unos 20 a 40g a la vez.',
        'Dato: los músculos se siguen reconstruyendo uno o dos días después de entrenar, así que la proteína del día siguiente también cuenta.',
        'Dato: los frijoles y los granos a lo largo del día cubren todos los bloques que tu cuerpo necesita.',
      ],
    },
    movesTitle: 'Elige un movimiento',
    moves: {
      plan: { title: 'Planea mi día', ask: 'Planea el resto de mi día' },
      fridge: { title: 'Asalto al refri', ask: '¿Qué puedo hacer con lo que tengo?' },
      surprise: { title: 'Sorpréndeme', ask: '¡Sorpréndeme!' },
      quiz: { title: 'Quiz de proteína', ask: '¡Hazme un quiz!' },
      noticed: { title: 'Lo que noté', ask: '¿Qué has notado?' },
      plate: { title: 'Califica mi plato', ask: 'Califica mi última comida' },
    },
    moveHints: {
      plan: (target: number) => `Tu camino a ${n(target)}g`,
      fridge: 'Cocina lo que tienes',
      surprise: 'Gira por un plato',
      quiz: (best: number) => (best > 0 ? `Tu mejor: ${n(best)} de 5` : 'Cinco rondas. ¡Vamos!'),
      noticed: 'En tus registros',
      plate: 'Tu última comida',
    },
    path: {
      title: (target: number) => `Camino a ${n(target)}g`,
      intro: (lands: number, target: number) =>
        lands >= target
          ? `Aquí está tu camino. Te deja en ${n(lands)}g, ¡justo pasando los ${n(target)}g!`
          : `Aquí está tu camino. Te lleva a ${n(lands)}g, un gran paso hacia ${n(target)}g.`,
      done: (g: number) => `Ya llevas ${n(g)}g. ¡Proteína lista por hoy! Lo que sigue es extra.`,
      none: 'No encontré platos para el resto de hoy que vayan con cómo comes. Ideas de comida reparte más.',
      slots: { breakfast: 'Desayuno', lunch: 'Almuerzo', snack: 'Snack', dinner: 'Cena', late: 'Snack nocturno' },
      times: { breakfast: '8\u00A0a.\u00A0m.', lunch: '12:30\u00A0p.\u00A0m.', snack: '4\u00A0p.\u00A0m.', dinner: '7\u00A0p.\u00A0m.', late: '9\u00A0p.\u00A0m.' },
      now: 'Ahora',
      plus: (g: number) => `+${n(g)}g`,
      lands: (g: number) => `Llegas a ${n(g)}g`,
      reroll: 'Otra vez',
      cook: 'Cocinar',
      cookStop: (dish: string) => `Cocinar ${dish}`,
      openStop: (meal: string, dish: string) => `${meal}: ${dish}. Abrir esta parada`,
      planned: 'Planeado',
    },
    fridge: {
      ask: '¿Qué hay en tu cocina? Toca todo lo que tienes.',
      build: (count: number) => (count === 0 ? 'Toca lo que tienes' : count === 1 ? 'Armar mi plato (1)' : `Armar mi plato (${n(count)})`),
      items: {
        eggs: 'Huevos',
        chicken: 'Pollo',
        turkey: 'Pavo',
        beef: 'Res',
        salmon: 'Salmón',
        tuna: 'Atún',
        shrimp: 'Camarones',
        tofu: 'Tofu',
        yogurt: 'Yogur',
        cottage: 'Requesón',
        cheese: 'Queso',
        milk: 'Leche',
        beans: 'Frijoles',
        lentils: 'Lentejas',
        chickpeas: 'Garbanzos',
        edamame: 'Edamame',
        powder: 'Proteína en polvo',
        oats: 'Avena',
        rice: 'Arroz',
        pasta: 'Pasta',
        bread: 'Pan o tortillas',
        quinoa: 'Quinoa',
        veggies: 'Verduras',
        fruit: 'Fruta',
        peanut: 'Crema de cacahuate',
        avocado: 'Aguacate',
      },
      found: (have: number, total: number) =>
        have >= total ? 'Tienes todo para esta. ¡Cocínala!' : `¡Encontré una! Tienes ${n(have)} de las ${n(total)} cosas que necesita.`,
      none: 'Nada en mi recetario usa eso todavía. Agrega una proteína, como huevos, pollo, frijoles o yogur, e inténtalo de nuevo.',
      madeUp: 'Nada en mi recetario encajaba, así que inventé esta con lo que tienes.',
      have: 'Tienes',
      need: 'Por conseguir',
      addNeeds: (count: number) => (count === 1 ? 'Agregar 1 cosa a mi lista' : `Agregar ${n(count)} cosas a mi lista`),
      listed: 'En tu lista de compras',
      another: 'Otra',
    },
    dish: {
      protein: (g: number) => `${n(g)}g de proteína`,
      minutes: (m: number) => `${n(m)} min`,
      cook: 'Cocinarlo',
    },
    surprise: {
      intro: 'A ver qué elige la ruleta para ti.',
      again: 'Girar otra vez',
      none: 'No encontré un plato que vaya con cómo comes. Ideas de comida reparte más.',
    },
    quiz: {
      intro: '¿Cuál tiene más proteína? Cinco rondas. ¡Vamos!',
      round: (r: number, of: number) => `Ronda ${n(r)} de ${n(of)}`,
      score: (s: number) => (s === 1 ? '1 correcta' : `${n(s)} correctas`),
      combo: (c: number) => `¡${n(c)} seguidas!`,
      right: '¡Correcto!',
      wrong: '¡Casi!',
      grams: (g: number) => `${n(g)}g`,
      wins: (food: string, by: number) => `${food} gana por ${n(by)}g.`,
      next: 'Siguiente',
      results: 'Ver mi puntaje',
      tiers: {
        perfect: '¡Puntaje perfecto! Genio de la proteína.',
        pro: 'Casi perfecto. ¡Pro de la proteína!',
        rising: '¡Bien! Conoces tu proteína.',
        rookie: 'Cada ronda enseña algo. ¿Otra vez?',
      },
      final: (s: number, of: number) => `${n(s)} de ${n(of)}`,
      newBest: '¡Nuevo récord!',
      best: (b: number) => `Tu mejor: ${n(b)}`,
      again: 'Jugar otra vez',
      note: 'Cantidades típicas. Las marcas varían un poco.',
    },
    noticed: {
      intro: 'Esto es lo que veo en tus últimas cuatro semanas.',
      early: (days: number) =>
        days === 0
          ? 'Registra 3 días y empiezo a notar patrones.'
          : `${n(days)} de 3 días registrados. Un poco más y empiezo a notar patrones.`,
      weekdays: ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'],
      mvp: {
        title: 'Tu MVP de proteína',
        detail: (grams: number, times: number) => `${n(grams)}g de proteína en ${n(times)} registros.`,
      },
      bestDay: {
        title: 'Tu día poderoso',
        detail: (avg: number) => `${n(avg)}g de proteína en promedio. ¡Haz que cada día se sienta así!`,
      },
      firstMeal: {
        title: 'Los inicios fuertes ganan',
        big: (hit: number, days: number) => `${n(hit)} de ${n(days)}`,
        detail: (sh: number, sd: number, wh: number, wd: number) =>
          `Los días que empiezan con 25g+ de proteína logran tu objetivo ${n(sh)} de ${n(sd)} veces. Los otros días: ${n(wh)} de ${n(wd)}.`,
      },
      firstMealAvg: {
        title: 'Tu primera comida',
        big: (g: number) => `${n(g)}g`,
        detail: (g: number) =>
          g >= 25
            ? 'de proteína en promedio. Los inicios fuertes hacen fácil el resto del día.'
            : 'de proteína en promedio. Prueba 25g+ a primera hora y el resto del día se vuelve más fácil.',
      },
      timing: {
        title: 'Cuándo llega',
        big: (pct: number) => `${n(pct)}%`,
        detail: (pct: number) =>
          pct >= 55
            ? 'de tu proteína llega después de las 5\u00A0p.\u00A0m. Mover algo más temprano hace más fácil lograrlo.'
            : pct <= 35
              ? 'de tu proteína llega después de las 5\u00A0p.\u00A0m. La cargas temprano como pro.'
              : 'de tu proteína llega después de las 5\u00A0p.\u00A0m. Bien repartida en el día.',
      },
      workout: {
        title: 'Días de entrenamiento',
        big: (g: number) => `${n(g)}g`,
        detail: (w: number, r: number) =>
          w >= r
            ? `en días de entrenamiento, y ${n(r)}g los otros días. Tus músculos te lo agradecen.`
            : `en días de entrenamiento, y ${n(r)}g los otros días. Un batido después de entrenar lo cierra rápido.`,
      },
      consistency: {
        title: 'Las últimas dos semanas',
        big: (days: number) => `${n(days)} de 14`,
        detail: (days: number, hits: number) =>
          `días registrados, con ${hits === 1 ? '1 día de proteína' : `${n(hits)} días de proteína`}. ${days >= 10 ? 'Esa es una constancia seria.' : 'Cada día registrado afina lo que te puedo decir.'}`,
      },
    },
    plate: {
      text: (meal: string, g: number) => `${meal}: ${n(g)}g de proteína.`,
      none: 'Registra una comida hoy y califico su proteína.',
      tiers: { power: 'Potencia de proteína', solid: 'Combustible sólido', boost: 'Espacio para subir' },
      lines: {
        power: '30g+ en una comida. ¡Ese es el punto ideal!',
        solid: (toAim: number) => `${n(toAim)}g más y es una potencia.`,
        boost: (toAim: number) => `Agrega ${n(toAim)}g y este plato llega al punto ideal de 30g.`,
      },
      boostsTitle: 'Impulsos fáciles, un toque para registrar',
      add: (name: string, g: number) => `${name} +${n(g)}g`,
      added: (g: number) => `Registrado +${n(g)}g`,
      scale: (g: number) => `${n(g)}g`,
    },
  },
};
