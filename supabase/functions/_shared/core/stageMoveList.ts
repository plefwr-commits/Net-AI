// Her stage: the moves the app builds workouts from for a pregnancy, the first
// year with a baby, and perimenopause and after. Each one says how to do it in
// a line, what it asks of the body (so a stage or a sore knee can leave it out),
// and the names an AI workout may call it by, in English and Spanish.
//
// Only moves a woman can do alone at home, on a walk or at a gym, with a chair or
// a wall close by. Nobody is ever asked to hold a breath.

export type MoveKind = 'warm' | 'legs' | 'push' | 'pull' | 'core' | 'floor' | 'balance' | 'bone' | 'cardio' | 'stretch' | 'breathe';

/** What a move asks of the body. */
export const STRAINS = ['back', 'belly', 'jump', 'crunch', 'deep', 'single', 'wobble', 'kneel', 'wrists', 'lean', 'round', 'twist', 'load', 'overhead'] as const;
export type Strain = (typeof STRAINS)[number];

export const GEAR = ['band', 'weights'] as const;
export type Gear = (typeof GEAR)[number];

/** So many times (on each side), or for so long. */
export type Amount = { reps: number; each?: true } | { sec: number };

export interface StageMove {
  key: string;
  kind: MoveKind;
  amount: Amount;
  strains: readonly Strain[];
  /** 1 is for the first weeks after a birth and for tired days, 3 for strong ones. */
  level: 1 | 2 | 3;
  gear?: Gear;
  /** Where it works. A gym has everything a home has. */
  places: readonly ('home' | 'outside' | 'gym')[];
  /** Its name, and how to do it. */
  en: readonly [string, string];
  es: readonly [string, string];
  /** What an AI may call it, in either language. */
  is: RegExp;
}

const IN = ['home', 'gym'] as const;
const ANY = ['home', 'outside', 'gym'] as const;
const OUT = ['outside'] as const;
const GYM = ['gym'] as const;

/** Read in order: the closer name comes first ("wall push-ups" before "push-ups"). */
export const STAGE_MOVES: readonly StageMove[] = [
  // ---------- to warm up
  {
    key: 'march', kind: 'warm', amount: { sec: 45 }, strains: [], level: 1, places: ANY,
    en: ['March in place', 'Lift one knee, then the other, and let your arms swing.'],
    es: ['Marcha en tu lugar', 'Sube una rodilla, luego la otra, y deja que los brazos se muevan.'],
    is: /\bmarch(es|ing)?\b|\bmarcha/i,
  },
  {
    key: 'shoulderRolls', kind: 'warm', amount: { sec: 30 }, strains: [], level: 1, places: ANY,
    en: ['Shoulder rolls', 'Roll your shoulders up, back and down, nice and slow.'],
    es: ['Círculos de hombros', 'Lleva los hombros arriba, atrás y abajo, despacio.'],
    is: /\b(shoulder|arm) (rolls?|circles?)\b|c[ií]rculos? (de|con los) (hombros?|brazos?)/i,
  },
  {
    key: 'hipCircles', kind: 'warm', amount: { sec: 30 }, strains: [], level: 1, places: ANY,
    en: ['Hip circles', 'Hands on your hips, soft knees, slow circles. Change direction halfway.'],
    es: ['Círculos de cadera', 'Manos en la cadera, rodillas suaves, círculos lentos. Cambia de dirección a la mitad.'],
    is: /\bhip (circles?|rolls?|sways?)\b|c[ií]rculos? (de|con la) cadera/i,
  },
  {
    key: 'reach', kind: 'warm', amount: { sec: 30 }, strains: ['overhead'], level: 1, places: ANY,
    en: ['Reach and breathe', 'Breathe in and reach up. Breathe out and let your arms float down.'],
    es: ['Estira y respira', 'Toma aire y sube los brazos. Suelta el aire y déjalos bajar.'],
    is: /\breach(es)? (and breathe|up)\b|\boverhead reach(es)?\b|estira y respira/i,
  },

  // ---------- legs and hips
  {
    key: 'sitStand', kind: 'legs', amount: { reps: 10 }, strains: [], level: 1, places: ANY,
    en: ['Sit to stand', 'Sit on a chair or a bench, then stand up. Breathe out on the way up.'],
    es: ['Siéntate y levántate', 'Siéntate en una silla o una banca y ponte de pie. Suelta el aire al subir.'],
    is: /\bsit[- ]to[- ]stands?\b|\b(chair|box|bench) (squats?|stands?)\b|squats? to (a |the )?(chair|bench|box)|si[eé]ntate y|sentadillas? (a|en|con) (la |una |el )?(silla|banca|banco|caja)/i,
  },
  {
    key: 'goblet', kind: 'legs', amount: { reps: 10 }, strains: ['deep', 'load'], level: 3, gear: 'weights', places: IN,
    en: ['Goblet squat', 'Hold one weight at your chest. Sit back and down, then stand tall.'],
    es: ['Sentadilla con peso al pecho', 'Sujeta un peso junto al pecho. Lleva la cadera atrás y abajo, y ponte de pie.'],
    is: /\bgoblet\b|sentadillas? (goblet|copa|con peso)/i,
  },
  {
    key: 'wideSquat', kind: 'legs', amount: { reps: 8 }, strains: ['deep'], level: 2, places: ANY,
    en: ['Wide squats', 'Feet wide, toes out, a hand on a counter or a bench. Bend a little, then stand.'],
    es: ['Sentadillas abiertas', 'Pies bien separados, puntas hacia afuera, una mano en la mesa o en una banca. Dobla un poco y sube.'],
    is: /\b(wide|sumo|pli[eé])[- ]?(stance )?(squats?)\b|\bpli[eé]s?\b|sentadillas? (sumo|abiertas?|pli[eé])/i,
  },
  {
    key: 'lunge', kind: 'legs', amount: { reps: 8, each: true }, strains: ['deep', 'single'], level: 3, places: ANY,
    en: ['Reverse lunges', 'Step one foot back, bend both knees, then push up to stand.'],
    es: ['Zancadas hacia atrás', 'Da un paso atrás, dobla las dos rodillas y empuja para volver.'],
    is: /\blunges?\b|\bsplit squats?\b|zancadas?|desplantes?/i,
  },
  {
    key: 'squat', kind: 'legs', amount: { reps: 10 }, strains: ['deep'], level: 2, places: ANY,
    en: ['Squats', 'Feet a bit wider than your hips. Sit back, chest tall, then stand.'],
    es: ['Sentadillas', 'Pies un poco más separados que la cadera. Cadera atrás, pecho arriba, y sube.'],
    is: /\bsquats?\b|sentadillas?/i,
  },
  {
    key: 'calfRaise', kind: 'legs', amount: { reps: 12 }, strains: [], level: 1, places: ANY,
    en: ['Calf raises', 'Hold a chair or a wall. Rise onto your toes, then come down slowly.'],
    es: ['Elevación de talones', 'Apóyate en una silla o en la pared. Sube a las puntas y baja despacio.'],
    is: /\b(calf|heel) raises?\b|elevaci[oó]n(es)? de (talones|pantorrillas?)/i,
  },
  {
    key: 'stepUp', kind: 'legs', amount: { reps: 8, each: true }, strains: ['single'], level: 2, places: ANY,
    en: ['Step-ups', 'Step onto a low step and back down. Keep a hand on the rail or a wall.'],
    es: ['Sube al escalón', 'Sube a un escalón bajo y vuelve a bajar. Una mano en el barandal o en la pared.'],
    is: /\bstep[- ]?ups?\b|sub(e|ir|idas?) al? (escal[oó]n|banco|banca)/i,
  },
  {
    key: 'sideLeg', kind: 'legs', amount: { reps: 10, each: true }, strains: ['single'], level: 1, places: ANY,
    en: ['Side leg lifts', 'Hold a chair or a bench. Lift one leg out to the side, slowly, then lower it.'],
    es: ['Pierna al lado', 'Apóyate en una silla o una banca. Sube una pierna hacia el lado, despacio, y bájala.'],
    is: /\b(side|lateral|standing) (leg|hip) (lifts?|raises?|abductions?)\b|\bhip abductions?\b|pierna al lado|elevaci[oó]n(es)? lateral(es)? de pierna/i,
  },
  {
    key: 'backLeg', kind: 'legs', amount: { reps: 10, each: true }, strains: ['single'], level: 1, places: ANY,
    en: ['Leg lifts to the back', 'Hold a chair or a bench, stand tall, and lift one leg behind you.'],
    es: ['Pierna atrás', 'Apóyate en una silla o una banca, con la espalda recta, y sube una pierna hacia atrás.'],
    is: /\b(standing )?(glute|hip|leg) (kickbacks?|extensions?)\b|leg lifts? to the back|pierna atr[aá]s|patadas? de gl[uú]teo/i,
  },
  {
    key: 'deadlift', kind: 'legs', amount: { reps: 8 }, strains: ['lean', 'load'], level: 3, gear: 'weights', places: IN,
    en: ['Weighted hip hinge', 'Weights close to your legs, hips back, flat back. Squeeze to stand tall.'],
    es: ['Bisagra de cadera con peso', 'Los pesos cerca de las piernas, cadera atrás, espalda plana. Aprieta para subir.'],
    is: /\bdeadlifts?\b|\bweighted hip hinges?\b|\brdls?\b|peso muerto|bisagra .*peso/i,
  },
  {
    key: 'hinge', kind: 'legs', amount: { reps: 10 }, strains: ['lean'], level: 1, places: ANY,
    en: ['Hip hinge', 'Push your hips back with a long, flat back. Squeeze to stand tall.'],
    es: ['Bisagra de cadera', 'Lleva la cadera atrás con la espalda larga y plana. Aprieta para subir.'],
    is: /\bhip hinges?\b|\bgood mornings?\b|bisagra/i,
  },
  {
    key: 'clam', kind: 'legs', amount: { reps: 12, each: true }, strains: [], level: 1, places: IN,
    en: ['Clamshells', 'Lie on your side, knees bent. Open the top knee like a shell, then close it.'],
    es: ['Almejas', 'Acuéstate de lado con las rodillas dobladas. Abre la rodilla de arriba y ciérrala.'],
    is: /\bclam(shell)?s?\b|almejas?/i,
  },
  {
    key: 'bridge', kind: 'legs', amount: { reps: 12 }, strains: ['back'], level: 1, places: IN,
    en: ['Glute bridges', 'Lie on your back, feet flat. Press your heels down and lift your hips.'],
    es: ['Puentes de glúteo', 'Acuéstate boca arriba, pies en el piso. Empuja con los talones y sube la cadera.'],
    is: /\b(glute|hip) (bridges?|thrusts?)\b|\bbridges?\b|puentes?/i,
  },

  // ---------- chest and arms
  {
    key: 'wallPush', kind: 'push', amount: { reps: 10 }, strains: ['wrists'], level: 1, places: ANY,
    en: ['Wall push-ups', 'Hands on a wall at chest height. Bend your elbows, then push away.'],
    es: ['Lagartijas en la pared', 'Manos en la pared, a la altura del pecho. Dobla los codos y empuja.'],
    is: /\bwall (push[- ]?ups?|press(es)?)\b|push[- ]?ups? (on|against) (a |the )?wall|(lagartijas?|flexiones) (en|contra) (la )?pared/i,
  },
  {
    key: 'counterPush', kind: 'push', amount: { reps: 10 }, strains: ['wrists'], level: 2, places: ANY,
    en: ['Counter push-ups', 'Hands on a counter or a bench, body long. Bend your elbows, then push up.'],
    es: ['Lagartijas inclinadas', 'Manos en la mesa de la cocina o en una banca, cuerpo largo. Dobla los codos y empuja.'],
    is: /\b(incline|counter|counter[- ]?top|bench|table|elevated) push[- ]?ups?\b|push[- ]?ups? (on|against) (a |the )?(counter|bench|table)|(lagartijas?|flexiones) (inclinadas?|en (la|el|una?) (mesa|barra|banca|banco))/i,
  },
  {
    key: 'press', kind: 'push', amount: { reps: 10 }, strains: ['overhead', 'load'], level: 2, gear: 'weights', places: IN,
    en: ['Shoulder press', 'Sit tall. Press the weights up, then bring them back to your shoulders.'],
    es: ['Press de hombros', 'Siéntate con la espalda recta. Sube los pesos y bájalos hasta los hombros.'],
    is: /\b(shoulder|overhead|military|arnold) press(es)?\b|press (de hombros?|militar)/i,
  },
  {
    key: 'kneePush', kind: 'push', amount: { reps: 8 }, strains: ['crunch', 'kneel', 'wrists'], level: 3, places: IN,
    en: ['Push-ups on your knees', 'Hands under your shoulders, one long line to your knees. Lower, then push.'],
    es: ['Lagartijas con rodillas', 'Manos bajo los hombros, una línea larga hasta las rodillas. Baja y empuja.'],
    is: /\bpush[- ]?ups?\b|lagartijas?|flexiones/i,
  },

  // ---------- back and posture
  {
    key: 'squeeze', kind: 'pull', amount: { reps: 10 }, strains: [], level: 1, places: ANY,
    en: ['Shoulder blade squeezes', 'Elbows bent by your sides. Squeeze your shoulder blades, pause, let go.'],
    es: ['Junta los omóplatos', 'Codos doblados junto al cuerpo. Junta los omóplatos, haz una pausa y suelta.'],
    is: /\b(shoulder[- ]blade|scapular?) (squeezes?|retractions?|pinches?)\b|om[oó]platos|esc[aá]pulas?/i,
  },
  {
    key: 'wallAngel', kind: 'pull', amount: { reps: 8 }, strains: ['overhead'], level: 1, places: IN,
    en: ['Wall angels', 'Back and arms against a wall. Slide your arms up and down like a snow angel.'],
    es: ['Ángeles en la pared', 'Espalda y brazos contra la pared. Desliza los brazos arriba y abajo.'],
    is: /\b(wall|standing) angels?\b|[aá]ngeles/i,
  },
  {
    key: 'bandApart', kind: 'pull', amount: { reps: 12 }, strains: [], level: 1, gear: 'band', places: IN,
    en: ['Band pull-aparts', 'Hold a band in front of you. Pull your hands apart, then slowly back.'],
    es: ['Abre la banda', 'Sujeta una banda frente a ti. Separa las manos y vuelve despacio.'],
    is: /\bpull[- ]?aparts?\b|abr(e|ir) la banda|aperturas? con banda/i,
  },
  {
    key: 'bandRow', kind: 'pull', amount: { reps: 12 }, strains: [], level: 2, gear: 'band', places: IN,
    en: ['Seated band row', 'Sit tall with the band around your feet. Pull your elbows back, then reach.'],
    es: ['Remo con banda', 'Siéntate con la espalda recta y la banda en los pies. Lleva los codos atrás y vuelve.'],
    is: /\b(resistance )?band(ed)? (seated )?rows?\b|\brows? with (a |the )?(resistance )?band\b|seated band rows?|remos? con banda/i,
  },
  {
    key: 'cableRow', kind: 'pull', amount: { reps: 12 }, strains: [], level: 2, places: GYM,
    en: ['Seated cable row', 'Sit tall, soft knees. Pull the handle to your ribs, then reach forward.'],
    es: ['Remo sentado en polea', 'Siéntate con la espalda recta y las rodillas suaves. Jala hasta las costillas y vuelve.'],
    is: /\b(seated )?cable rows?\b|\bseated rows?\b|remos? (sentad[oa]|en polea)/i,
  },
  {
    key: 'latPull', kind: 'pull', amount: { reps: 10 }, strains: [], level: 2, places: GYM,
    en: ['Lat pulldown', 'Sit tall. Pull the bar toward your collarbone, elbows down, then let it rise.'],
    es: ['Jalón al pecho', 'Siéntate con la espalda recta. Lleva la barra hacia la clavícula y déjala subir.'],
    is: /\blat pull[- ]?downs?\b|\bpull[- ]?downs?\b|jal[oó]n(es)?/i,
  },
  {
    key: 'row', kind: 'pull', amount: { reps: 8, each: true }, strains: ['lean', 'load'], level: 2, gear: 'weights', places: IN,
    en: ['One-arm row', 'One hand on a chair, back long. Pull the weight to your hip, lower it slowly.'],
    es: ['Remo a un brazo', 'Una mano en una silla, espalda larga. Lleva el peso a la cadera y bájalo despacio.'],
    is: /\b(one|single)[- ]arm (dumbbell )?rows?\b|\bbent[- ]over (dumbbell )?rows?\b|\bdumbbell rows?\b|remos? (a un brazo|con mancuernas?|inclinado)/i,
  },
  {
    key: 'curl', kind: 'pull', amount: { reps: 10 }, strains: ['load'], level: 1, gear: 'weights', places: IN,
    en: ['Bicep curls', 'Elbows by your sides. Curl the weights up, then lower them slowly.'],
    es: ['Curl de bíceps', 'Codos junto al cuerpo. Sube los pesos y bájalos despacio.'],
    is: /\b(bicep|biceps|dumbbell|hammer) curls?\b|curls? de b[ií]ceps/i,
  },

  // ---------- the middle
  {
    key: 'tilt', kind: 'core', amount: { reps: 10 }, strains: [], level: 1, places: IN,
    en: ['Pelvic tilts on the wall', 'Back against a wall, knees soft. Press your lower back in, then let go.'],
    es: ['Báscula pélvica en la pared', 'Espalda contra la pared, rodillas suaves. Pega la espalda baja y suelta.'],
    is: /\bpelvic (tilts?|tucks?)\b|b[aá]sculas?|inclinaci[oó]n(es)? p[eé]lvicas?/i,
  },
  {
    key: 'birdDog', kind: 'core', amount: { reps: 6, each: true }, strains: ['kneel', 'wrists'], level: 2, places: IN,
    en: ['Bird dog', 'On hands and knees, reach one arm and the opposite leg long. Then change.'],
    es: ['Brazo y pierna contrarios', 'En manos y rodillas, estira un brazo y la pierna contraria. Luego cambia.'],
    is: /\bbird[- ]?dogs?\b|brazo y pierna/i,
  },
  {
    key: 'counterPlank', kind: 'core', amount: { sec: 20 }, strains: ['wrists'], level: 2, places: ANY,
    en: ['Counter plank', 'Hands on a counter or a bench, feet back, one long line. Keep breathing.'],
    es: ['Plancha inclinada', 'Manos en la mesa de la cocina o en una banca, pies atrás, una línea larga. Sigue respirando.'],
    is: /\b(counter|incline|wall|standing|elevated|bench) planks?\b|planchas? (inclinadas?|en (la|el|una?) (mesa|pared|barra|banca|banco))/i,
  },
  {
    key: 'carry', kind: 'core', amount: { sec: 40 }, strains: ['load'], level: 2, gear: 'weights', places: IN,
    en: ['Walk with a weight', 'Hold one weight at your side and walk tall. Change hands halfway.'],
    es: ['Camina con un peso', 'Lleva un peso a un lado y camina con la espalda recta. Cambia de mano a la mitad.'],
    is: /\b(suitcase|farmer'?s?) (carry|carries|walks?)\b|\bwalk with a weight\b|camina con un peso|(caminata|paseo) del granjero/i,
  },
  {
    key: 'heelSlide', kind: 'core', amount: { reps: 8, each: true }, strains: ['back'], level: 1, places: IN,
    en: ['Heel slides', 'Lie on your back, knees bent. Slide one heel away, then bring it back.'],
    es: ['Desliza el talón', 'Acuéstate boca arriba, rodillas dobladas. Aleja un talón y tráelo de vuelta.'],
    is: /\bheel slides?\b|desliza(r|mientos?)? (el |de )?tal[oó]n/i,
  },
  {
    key: 'deadBug', kind: 'core', amount: { reps: 6, each: true }, strains: ['back'], level: 2, places: IN,
    en: ['Dead bugs', 'Lie on your back, arms up. Lower one arm and the opposite leg, then change.'],
    es: ['Dead bugs', 'Acuéstate boca arriba, brazos arriba. Baja un brazo y la pierna contraria, y cambia.'],
    is: /\bdead ?bugs?\b|bicho muerto/i,
  },
  {
    key: 'sidePlank', kind: 'core', amount: { sec: 30 }, strains: ['kneel'], level: 3, places: IN,
    en: ['Side plank on your knees', 'On one elbow and your knees, lift your hips. Breathe. Change sides halfway.'],
    es: ['Plancha lateral con rodillas', 'Sobre un codo y las rodillas, sube la cadera. Respira. Cambia de lado a la mitad.'],
    is: /\bside planks?\b|planchas? lateral(es)?/i,
  },
  {
    key: 'plank', kind: 'core', amount: { sec: 25 }, strains: ['crunch', 'wrists'], level: 3, places: IN,
    en: ['Plank', 'On your elbows, on your toes or knees, one long line. Keep breathing.'],
    es: ['Plancha', 'Sobre los codos, con las puntas o las rodillas en el piso, una línea larga. Sigue respirando.'],
    is: /\bplanks?\b|planchas?/i,
  },
  {
    key: 'pelvicFloor', kind: 'floor', amount: { reps: 8 }, strains: [], level: 1, places: ANY,
    en: ['Pelvic floor squeezes', 'Squeeze as if you were holding in pee, count to three, then let go fully.'],
    es: ['Aprieta el piso pélvico', 'Aprieta como si aguantaras la orina, cuenta hasta tres y suelta por completo.'],
    is: /\bpelvic floor\b|\bkegels?\b|(piso|suelo) p[eé]lvico/i,
  },

  // ---------- balance and bones
  {
    key: 'oneLeg', kind: 'balance', amount: { sec: 40 }, strains: ['single', 'wobble'], level: 1, places: ANY,
    en: ['Stand on one leg', 'Stay by a counter or a bench. Lift one foot, look at one spot. Change halfway.'],
    es: ['Equilibrio en una pierna', 'Quédate junto a la mesa o una banca. Sube un pie y mira un punto fijo. Cambia a la mitad.'],
    is: /\b(stand|balance|balances|stance) on one leg\b|\b(single|one)[- ]leg (stands?|balances?|stance)\b|equilibrio/i,
  },
  {
    key: 'heelToe', kind: 'balance', amount: { sec: 40 }, strains: ['wobble'], level: 1, places: ANY,
    en: ['Heel-to-toe walk', 'Walk next to a wall or a fence, one foot right in front of the other.'],
    es: ['Camina talón con punta', 'Camina junto a una pared o una cerca, un pie justo delante del otro.'],
    is: /\bheel[- ]to[- ]toe\b|\btandem walks?\b|tal[oó]n con punta/i,
  },
  {
    key: 'clock', kind: 'balance', amount: { sec: 40 }, strains: ['single', 'wobble'], level: 2, places: ANY,
    en: ['Clock taps', 'Stand on one leg. Tap the other foot to the front, the side and the back.'],
    es: ['Toques de reloj', 'Párate en una pierna. Toca con el otro pie al frente, al lado y atrás.'],
    is: /\bclock (taps?|reaches?)\b|toques? de reloj/i,
  },
  {
    key: 'heelDrop', kind: 'bone', amount: { reps: 12 }, strains: ['jump'], level: 1, places: ANY,
    en: ['Heel drops', 'Rise onto your toes, then drop your heels with a soft thud.'],
    es: ['Caídas de talón', 'Sube a las puntas y deja caer los talones con un golpe suave.'],
    is: /\bheel drops?\b|ca[ií]das? de tal[oó]n/i,
  },
  {
    key: 'stomp', kind: 'bone', amount: { sec: 30 }, strains: ['jump'], level: 2, places: ANY,
    en: ['Stomps', 'Lift a knee and put your foot down firmly. Change feet each time.'],
    es: ['Pisadas firmes', 'Sube una rodilla y pisa con firmeza. Cambia de pie cada vez.'],
    is: /\bstomps?\b|pisadas?/i,
  },
  {
    key: 'hop', kind: 'bone', amount: { reps: 10 }, strains: ['jump'], level: 3, places: ANY,
    en: ['Small hops', 'Little hops on both feet, soft knees. Land quietly.'],
    es: ['Saltitos', 'Saltos pequeños con los dos pies, rodillas suaves. Cae sin ruido.'],
    is: /\bhops?\b|saltitos?/i,
  },

  // ---------- heart and lungs, at a pace where she can still talk
  {
    key: 'sideStep', kind: 'cardio', amount: { sec: 60 }, strains: [], level: 1, places: IN,
    en: ['Side steps', 'Step side to side and swing your arms, at a pace where you can still talk.'],
    es: ['Pasos de lado', 'Da pasos de lado a lado y mueve los brazos, a un ritmo en el que puedas hablar.'],
    is: /\bside[- ]steps?\b|\bstep[- ]touch(es)?\b|\blateral steps?\b|pasos? (de|al) lado|pasos? lateral(es)?/i,
  },
  {
    key: 'punch', kind: 'cardio', amount: { sec: 45 }, strains: [], level: 1, places: IN,
    en: ['Step and punch', 'Step side to side and punch forward, as softly or as strongly as you like.'],
    es: ['Paso y golpe al frente', 'Da pasos de lado y golpea al frente, tan suave o tan fuerte como quieras.'],
    is: /\b(shadow ?box(ing)?|punch(es|ing)?)\b|golpes?|boxeo/i,
  },
  {
    key: 'heelTap', kind: 'cardio', amount: { sec: 45 }, strains: [], level: 1, places: IN,
    en: ['Heel taps', 'Tap one heel in front, then the other, and open your arms wide.'],
    es: ['Toques de talón', 'Toca con un talón al frente, luego con el otro, y abre bien los brazos.'],
    is: /\bheel (taps?|digs?)\b|toques? de tal[oó]n/i,
  },
  {
    key: 'kneeLift', kind: 'cardio', amount: { sec: 45 }, strains: [], level: 2, places: IN,
    en: ['Knee lifts', 'Bring one knee up toward your hands, then the other. Keep one foot down.'],
    es: ['Sube la rodilla', 'Lleva una rodilla hacia las manos, luego la otra. Siempre con un pie en el piso.'],
    is: /\b(standing )?knee (lifts?|drives?)\b|sube la rodilla/i,
  },
  {
    key: 'bike', kind: 'cardio', amount: { sec: 180 }, strains: [], level: 1, places: GYM,
    en: ['Easy bike', 'Sit tall and pedal at a pace where you can still talk.'],
    es: ['Bicicleta suave', 'Siéntate con la espalda recta y pedalea a un ritmo en el que puedas hablar.'],
    is: /\b(stationary |recumbent |easy |exercise )?bik(e|ing)\b|\bcycling\b|bicicleta (suave|fija|est[aá]tica)/i,
  },
  {
    key: 'treadmill', kind: 'cardio', amount: { sec: 180 }, strains: [], level: 1, places: GYM,
    en: ['Treadmill walk', 'Add a small slope if it feels good. Hold the rail whenever you need it.'],
    es: ['Caminata en la banda', 'Sube un poco la inclinación si se siente bien. Sujétate cuando lo necesites.'],
    is: /\btreadmill walk(ing)?\b|\bincline walk(ing)?\b|\bwalk(ing)? on (the |a )?treadmill\b|caminata (en la banda|inclinada)|caminadora/i,
  },
  {
    key: 'briskWalk', kind: 'cardio', amount: { sec: 180 }, strains: [], level: 2, places: OUT,
    en: ['Brisk walk', 'Walk faster, but still talk in full sentences.'],
    es: ['Camina a buen paso', 'Camina más rápido, pero todavía puedes hablar en frases completas.'],
    is: /\b(brisk|power|fast) walk(ing)?\b|camina(ta|r)? (a buen paso|r[aá]pid[oa])/i,
  },
  {
    key: 'hill', kind: 'cardio', amount: { sec: 60 }, strains: [], level: 3, places: OUT,
    en: ['Up a hill or some stairs', 'Strong steps up, easy steps down. Hold the rail on stairs.'],
    es: ['Sube una cuesta o escaleras', 'Pasos fuertes al subir y suaves al bajar. Sujétate del barandal.'],
    is: /\b(hills?|stairs?)\b|cuestas?|escaleras/i,
  },
  {
    key: 'easyWalk', kind: 'cardio', amount: { sec: 120 }, strains: [], level: 1, places: OUT,
    en: ['Easy walk', 'Slow enough to look around you.'],
    es: ['Camina suave', 'Tan despacio que puedes mirar a tu alrededor.'],
    is: /\bwalk(ing)?\b|camina(ta|r)?\b/i,
  },

  // ---------- to loosen up and cool down
  {
    key: 'neck', kind: 'stretch', amount: { sec: 40 }, strains: [], level: 1, places: ANY,
    en: ['Neck stretch', 'One ear toward your shoulder. Two slow breaths, then the other side.'],
    es: ['Estira el cuello', 'Una oreja hacia el hombro. Dos respiraciones lentas y cambia de lado.'],
    is: /\bneck (stretch(es)?|rolls?|release)\b|cuello/i,
  },
  {
    key: 'chest', kind: 'stretch', amount: { sec: 40 }, strains: [], level: 1, places: ANY,
    en: ['Chest opener', 'Hands behind your back or on a door frame. Open your chest and breathe.'],
    es: ['Apertura de pecho', 'Manos detrás de la espalda o en el marco de una puerta. Abre el pecho y respira.'],
    is: /\b(chest|doorway|pec) (openers?|stretch(es)?)\b|(abre|apertura de|estira(miento de)?) (el )?pecho/i,
  },
  {
    key: 'calfStretch', kind: 'stretch', amount: { sec: 40 }, strains: [], level: 1, places: ANY,
    en: ['Calf stretch', 'Hands on a wall or a tree, one leg back, heel down. Change halfway.'],
    es: ['Estira la pantorrilla', 'Manos en la pared o en un árbol, una pierna atrás, talón abajo. Cambia a la mitad.'],
    is: /\bcalf stretch(es)?\b|pantorrillas?/i,
  },
  {
    key: 'sideStretch', kind: 'stretch', amount: { sec: 40 }, strains: ['overhead'], level: 1, places: ANY,
    en: ['Side stretch', 'Sit or stand tall, one arm up and over. Breathe, then change sides.'],
    es: ['Estira el costado', 'Con la espalda recta, un brazo arriba y hacia el otro lado. Respira y cambia.'],
    is: /\bside (stretch(es)?|bends?|reach(es)?)\b|\bcostados?\b/i,
  },
  {
    key: 'hipSeat', kind: 'stretch', amount: { sec: 40 }, strains: [], level: 1, places: ANY,
    en: ['Seated hip stretch', 'Sit, one ankle on the other knee, back tall. Change halfway.'],
    es: ['Estira la cadera en la silla', 'Siéntate, un tobillo sobre la otra rodilla, espalda recta. Cambia a la mitad.'],
    is: /\bfigure[- ](four|4)\b|\bseated hip (stretch(es)?|openers?)\b|\bpigeon\b|figura (cuatro|4)|paloma|cadera en la silla/i,
  },
  {
    key: 'hipFront', kind: 'stretch', amount: { sec: 40 }, strains: [], level: 1, places: ANY,
    en: ['Front of the hip stretch', 'One foot back, tuck your hips under, and feel the front open. Then change.'],
    es: ['Estira el frente de la cadera', 'Un pie atrás, mete la cadera y siente cómo se abre el frente. Luego cambia.'],
    is: /\bhip flexors?\b|front of the hip|flexor(es)? de (la )?cadera|frente de la cadera/i,
  },
  {
    key: 'hamstring', kind: 'stretch', amount: { sec: 40 }, strains: ['lean'], level: 1, places: ANY,
    en: ['Back of the leg stretch', 'One heel in front, toes up. Lean forward a little with a long back. Change halfway.'],
    es: ['Estira la parte de atrás de la pierna', 'Un talón al frente, punta arriba. Inclínate un poco con la espalda larga. Cambia a la mitad.'],
    is: /\bhamstrings? (stretch(es)?|reach(es)?)\b|back of the leg|isquiotibiales|parte de atr[aá]s de la pierna/i,
  },
  {
    key: 'catCow', kind: 'stretch', amount: { sec: 40 }, strains: ['kneel', 'wrists', 'round', 'lean'], level: 1, places: IN,
    en: ['Cat cow', 'On hands and knees, round your back as you breathe out, then flatten it.'],
    es: ['Gato vaca', 'En manos y rodillas, redondea la espalda al soltar el aire y luego aplánala.'],
    is: /\bcat[- /]?(and[- ])?cows?\b|\bcat stretch(es)?\b|gato/i,
  },
  {
    key: 'child', kind: 'stretch', amount: { sec: 45 }, strains: ['kneel', 'round', 'lean'], level: 1, places: IN,
    en: ["Wide child's pose", 'Knees wide, sit back toward your heels, and rest on your arms.'],
    es: ['Postura del niño abierta', 'Rodillas separadas, siéntate hacia los talones y descansa sobre los brazos.'],
    is: /\bchild'?s pose\b|postura del ni[nñ]o/i,
  },
  {
    key: 'openBook', kind: 'stretch', amount: { sec: 40 }, strains: ['twist'], level: 1, places: IN,
    en: ['Open book', 'Lie on your side, knees bent. Open your top arm wide, then close it. Change halfway.'],
    es: ['Abre el libro', 'Acuéstate de lado, rodillas dobladas. Abre bien el brazo de arriba y ciérralo. Cambia a la mitad.'],
    is: /\bopen books?\b|abre el libro|libro abierto/i,
  },
  {
    key: 'sideRest', kind: 'stretch', amount: { sec: 60 }, strains: [], level: 1, places: IN,
    en: ['Rest on your side', 'Lie on your side with a pillow between your knees. Slow breaths.'],
    es: ['Descansa de lado', 'Acuéstate de lado con una almohada entre las rodillas. Respira despacio.'],
    is: /\b(rest|lie|lying) on your side\b|descansa de lado/i,
  },
  {
    key: 'breath', kind: 'breathe', amount: { sec: 60 }, strains: [], level: 1, places: ANY,
    en: ['Belly breathing', 'Breathe in and let your belly grow. Breathe out slowly and feel it draw in.'],
    es: ['Respira con el vientre', 'Toma aire y deja que el vientre crezca. Suéltalo despacio y siente cómo vuelve.'],
    is: /\b(belly|deep|diaphragm\w*|slow|calm|box) (breath\w*)\b|\bbreath(e|s|ing)\b|respira(ci[oó]n(es)?)?\b/i,
  },
];
