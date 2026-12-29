// Stage 53: the privacy policy and terms of use in Spanish. Same keys as
// ../legalCopy.ts, and the same facts point for point (tests/guards/spanish.test.ts
// keeps the counts equal). The public web pages stay in English; each intro
// says the English version applies if the two ever differ.

import type { LegalDoc, legalCopy } from '../legalCopy.ts';
import type { Widen } from '../types.ts';

const UPDATED = 'Actualizado el 25 de diciembre de 2026';
const ENGLISH_APPLIES = 'Esta es una traducción. Si algo difiere, aplica la versión en inglés.';

const privacy: LegalDoc = {
  kicker: 'Política de privacidad',
  title: 'Tus datos, en palabras sencillas',
  intro: `Net AI guarda lo que registras para armar tu día alrededor de la proteína y la energía. Aquí está qué guarda, a dónde va y cómo borrarlo. ${ENGLISH_APPLIES}`,
  promises: [
    { key: 'sold', title: 'Nunca se vende', body: 'Sin anuncios y sin corredores de datos. Lo que registras nunca se vende ni se renta.' },
    { key: 'photos', title: 'Tus fotos son solo tuyas', body: 'La IA lee la foto de una comida una vez. La copia que guardas está en tu teléfono, nunca en los servidores de Net AI.' },
    { key: 'health', title: 'La salud se queda en casa', body: 'Los pasos y el sueño de Apple Salud o Health Connect nunca salen de tu teléfono.' },
    { key: 'wipe', title: 'Bórralo en dos toques', body: 'Borrar cuenta en Ajustes elimina tu cuenta y todo lo que contiene.' },
  ],
  sections: [
    {
      key: 'tell',
      title: 'Lo que le cuentas a Net AI',
      points: [
        'Tu plan: fecha de nacimiento, sexo (o prefiero no decir), estatura, peso, nivel de actividad, ritmo, si quieres bajar, mantener o subir de peso, y si estás embarazada o dando pecho. Con eso se fijan tus objetivos de proteína y energía.',
        'Hazla tuya, todo opcional: un nombre para los saludos, lo que más te importa, un estilo de comida y las comidas que evitas.',
        'Inicio de sesión: tu correo cuando usas correo, Apple o Google. Un invitado no tiene correo.',
      ],
    },
    {
      key: 'log',
      title: 'Lo que registras',
      points: [
        'Comidas con su nombre, porción, calorías y proteína, y cuándo las comiste.',
        'Entrenamientos, cambios, tu recetario, protectores de racha, logros y grupos.',
        'Todo se guarda en el servidor de Net AI para que esté en cualquier teléfono donde inicies sesión.',
      ],
    },
    {
      key: 'ai',
      title: 'Lo que ve la IA',
      points: [
        'Fotos, Escanear un menú, Habla para registrar, Pregúntale al Coach, Comer fuera, Receta desde un enlace, Cámbialo, Qué va después, Ideas de comida e Ideas de entrenamiento envían lo que preguntaste a Claude, una IA hecha por Anthropic.',
        'Junto con eso va lo que la respuesta necesita para ser para ti, como tus objetivos, lo que registraste hoy y tu estilo de comida. Cuando tu plan dice que estás embarazada o dando pecho, eso también va, para que solo sugiera comida segura para ti. Tu nombre y tu correo nunca se envían.',
        'La foto que escaneas se reduce en tu teléfono y se lee una vez. Los servidores de Net AI nunca la guardan. Las fotos de un menú se borran de la app en cuanto se lee el menú o te vas.',
        'Habla para registrar: tu teléfono convierte tu voz en texto (el reconocimiento de voz de Apple en iPhone, el de Google en Android). Solo el texto llega a Net AI.',
        'Receta desde un enlace: el servidor de Net AI abre el enlace para leer la receta.',
      ],
    },
    {
      key: 'phone',
      title: 'Lo que se queda en tu teléfono',
      points: [
        'Los pasos y el sueño de Apple Salud o Health Connect. Net AI solo los lee y nunca los sube.',
        'Las fotos de tus comidas: las 500 más recientes, para que tus comidas se vean de verdad. Nunca van en una imagen para compartir, un informe ni un grupo, y no se cuentan en las notas de uso. El acabado de restaurante, que muestra tu comida en un plato blanco que dibuja la app, o limpia el tuyo, también se hace en tu teléfono, sin IA. Borra una o todas, o deja de guardarlas, en Tus platos dentro de Ajustes. Si tu teléfono hace su propia copia de seguridad, tus fotos pueden ser parte de ella.',
        'Lo que corriges después de una foto: lo que decía la lectura, y el nombre, el tamaño y los números que registraste, para que la próxima foto de la misma comida salga bien. Nada de eso se envía nunca, ni a la IA ni como un evento de uso. Mira la lista u olvida lo que quieras en Lo que aprendí.',
        'El último menú que escaneaste: sus platillos se guardan hasta que termina el día a las 2am, para que puedas abrirlo otra vez. Qué platillos tenía nunca es un evento de uso.',
        'Los chats de Pregúntale al Coach y lo que el Coach recuerda de ti. Apaga Deja que el Coach recuerde cuando quieras, y no guarda ni envía nada nuevo.',
        'Las revisiones de ánimo (energía, ánimo y estómago) y los experimentos del laboratorio de Comida y ánimo. Si le preguntas algo al Coach, también ve tu experimento y tu patrón más claro, nunca las revisiones en sí.',
        'Las preguntas de Cómo estás hoy: cómo dormiste, tu energía, ánimo, estrés, estómago y antojos, la ayuda que pediste y qué tan seguido tus comidas traen hierro, calcio y fibra. Tus respuestas no se envían nunca, ni siquiera como nota de uso. Si le preguntas algo al Coach, solo conoce tu patrón más claro de comida y ánimo, nunca las respuestas. Si sigues tu ciclo o elegiste ayuda con la perimenopausia, también te pregunta cómo se siente tu cuerpo, y esa respuesta se guarda junto con eso. Comidas para hoy puede escribir una pregunta para el Coach, y solo sale si tú la envías.',
        'Tiempo para ti: qué gestos hiciste, los días que respiraste lento y las cosas buenas que anotas. Nada de esto se envía nunca, ni al Coach ni como nota de uso.',
        'Sin números, las calificaciones de hambre y saciedad, y la revisión amable que nota varios días ligeros seguidos. Si le preguntas algo al Coach, solo sabe que los números están apagados o que debe ir con calma.',
        'El compañero GLP-1: que tomas uno, cómo y qué día, tus revisiones del estómago y tus escudos. Nada de eso se envía nunca, ni siquiera como un evento de uso. Si le preguntas algo al Coach, solo sabe cómo lo tomas, en qué parte de tu semana estás y cómo está tu estómago hoy. Nunca una dosis.',
        'Tu ciclo: los días en que empezaron tus periodos, la duración de tu ciclo y de tu periodo, y cómo te sentiste cada día. Nada de eso se envía nunca, ni siquiera como un evento de uso. Si le preguntas algo al Coach, solo sabe tu día del ciclo, tu fase y cómo se siente tu cuerpo hoy. Nunca las fechas. El aviso discreto antes de tu periodo, si lo activas, se programa en tu teléfono y nunca dice de qué se trata.',
        'Perimenopausia: tus bochornos, sudores nocturnos, dolor articular y días de mente nublada, y si un día hubo cafeína, alcohol o picante. Tu teléfono compara los días y mira los nombres de las comidas que registraste. Nada de eso se envía nunca, ni al Coach ni como un evento de uso.',
        'Embarazo y bebé en casa: tu fecha de parto, el día en que nació tu bebé y cómo se siente tu cuerpo. Nada de eso se envía nunca, ni al Coach ni como un evento de uso. Lo que buscas en "¿Se puede comer?" no se guarda en ningún lado. Tu plan sí dice que estás embarazada o dando pecho, y tus números del día le hacen lugar. Si le dices a la página que un embarazo terminó, la fecha y tus respuestas se borran.',
        'Ejercicios para ti: con qué hay que tener cuidado (como tus rodillas o una cesárea), qué tienes en casa, si tu médico te dijo que sí y los días que prefieres descansar o moverte. Tu teléfono arma tu entrenamiento con eso, tu etapa y cómo te sientes hoy. Nada de eso es nunca un evento de uso. Si le pides ejercicios nuevos a la IA, ella solo sabe cuáles evitar, qué tienes en casa, lo que escribes y lo que dice tu plan. Un entrenamiento que terminas se guarda como cualquier otro, con un nombre que no dice nada de tu etapa.',
        'Comidas para ti: lo que dejas fuera por ahora, los platos que elegiste, los de cada día y cuáles ya están en tu lista de compras. Tu teléfono arma tu día y tu semana suave con eso, tu etapa, tus ejercicios, cómo te sientes hoy y lo que ya dicen tu semana y tu mesa. Nada de eso se envía nunca, y nada de eso es un evento de uso. Si le pides platillos nuevos a la IA, ella oye la comida, el tipo de platillo, cómo comes y lo que dice tu plan, nunca tus fechas ni lo que dejas fuera por ahora. Tu teléfono revisa cada platillo que crea.',
        'La página para tu consulta médica: en qué quieres ayuda, tus preguntas, lo que tomas y lo que anotaste de tu ciclo, tu cuerpo y tus días. Tu teléfono la arma, y nada de eso se envía nunca, ni al Coach ni como un evento de uso. Solo sale de tu teléfono cuando la compartes, la imprimes o la entregas, y tú eliges qué lleva.',
        'La cena está resuelta: quién se sienta a tu mesa, cuántos son niños, si hay alguien pequeño o especial para comer, qué comen siempre, qué evita alguien y qué tienes en casa. Nada de eso se envía nunca, ni al Coach ni como un evento de uso. Lo único que se cuenta es que se planeó una cena.',
        'Tu regalo de hoy: la cosa pequeña que te pidió cada día y las tarjetas de comida que encontraste. La lista nunca sale de tu teléfono. Un evento de uso dice que ganaste o abriste un regalo, y qué cosa pequeña era. Si era tu cena, nada lo dice.',
        '¿Por qué me siento así?: lo que dijiste que puede haber detrás de un día difícil, y lo que dijiste que no. Tu teléfono mira las respuestas, comidas, entrenamientos y fechas que ya tiene. Nada de eso se envía nunca, ni al Coach ni como un evento de uso. La página puede escribir una pregunta para el Coach, y solo sale si tú la envías.',
        'Probar esto 7 días: el cambio pequeño que elegiste, los días que lo hiciste y lo que dijeron tus respuestas. Nada de eso se envía nunca, ni al Coach ni como un evento de uso. El aviso diario, si lo activas, se programa en tu teléfono y nunca dice qué estás probando.',
        'Los días de recuperación y la racha de músculo: las semanas que aseguraste y los días en que se celebraron tus recargas y días de músculo. Nada de eso se envía nunca, ni siquiera como un evento de uso. Si le preguntas algo al Coach, solo sabe por qué hoy es día de recuperación y cómo va tu racha de músculo. Nunca tus horas de sueño.',
        'Proteína por dólar: los precios que pones en el estante de proteína. Nada de eso se envía nunca, ni siquiera como un evento de uso. Cada precio se calcula en el teléfono.',
        'Los recordatorios, los temporizadores, el widget de la pantalla de inicio y la cocina guiada en la pantalla bloqueada funcionan en el teléfono.',
      ],
    },
    {
      key: 'plus',
      title: 'Si tienes Net AI Plus',
      points: [
        'Apple o Google cobran el pago. Net AI nunca ve tu tarjeta ni tu cuenta de la tienda.',
        'RevenueCat conecta la app con App Store y Google Play. Guarda tus compras y datos básicos del dispositivo con tu número de cuenta de Net AI, nunca tu nombre ni tu correo, y le avisa al servidor de Net AI de cada compra, renovación y cancelación.',
        'Net AI guarda si tienes Plus, tu escalón de precio, una bajada de precio que reclamaste y cuántos meses has pagado, para que tu precio siga bajando.',
        'Las notas de uso incluyen abrir la pantalla de Plus, empezar Plus, reclamar una bajada de precio y cada mes pagado. Nunca lo que pagaste.',
        'Borrar cuenta elimina esto y le pide a RevenueCat que olvide tus compras. No cancela Plus: cancélalo en los ajustes de App Store o Google Play.',
        'Invitar amigos: Net AI guarda tu código, qué cuenta lo abrió y cuándo, y los meses de Plus que dio. Alguien que invitas aparece solo como "Amigo 1", con cuántos días registró una comida, hasta 3. Nunca su nombre ni lo que comió, y tampoco ve lo tuyo.',
      ],
    },
    {
      key: 'crew',
      title: 'Lo que ve tu grupo',
      points: [
        'El avance de proteína, las rachas y los niveles. Nunca calorías, peso ni lo que comiste.',
        'Los grupos son solo por invitación, y puedes salirte cuando quieras.',
      ],
    },
    {
      key: 'usage',
      title: 'Cómo mejora la app',
      points: [
        'Net AI anota qué funciones se usan, como una comida registrada o una insignia ganada, ligado a tu cuenta.',
        'Estas notas se guardan en el propio servidor de Net AI. Sin redes de anuncios, sin identificadores de publicidad y sin rastreo en otras apps.',
      ],
    },
    {
      key: 'helpers',
      title: 'Quién ayuda a que Net AI funcione',
      points: [
        'Supabase aloja la base de datos y el inicio de sesión.',
        'Anthropic lee las solicitudes de IA.',
        'Open Food Facts busca los códigos de barras. Solo se envía el código de barras.',
        'Apple y Google manejan Iniciar sesión con Apple, el inicio de sesión de Google y el reconocimiento de voz de Habla para registrar.',
        'Carrito abre una tienda de abarrotes en tu navegador con lo que elegiste. Net AI no le envía nada más a la tienda.',
        'RevenueCat conecta Net AI Plus con App Store y Google Play, donde Apple y Google cobran el pago.',
        'Cada uno maneja lo que recibe bajo sus propios términos.',
      ],
    },
    {
      key: 'controls',
      title: 'Tus controles',
      points: [
        'Cambia lo que quieras de tu plan desde Ajustes.',
        'Borrar cuenta elimina tu cuenta y todo lo que Net AI guarda de ella en el servidor, y luego limpia este teléfono, incluidas las fotos de tus comidas. No se puede deshacer.',
        'Los recordatorios, los sonidos, las fotos de tus comidas, la memoria del Coach y Apple Salud o Health Connect se pueden apagar cuando quieras.',
      ],
    },
    {
      key: 'adults',
      title: 'Para adultos',
      points: ['Net AI es para personas de 18 años o más, y la configuración se detiene para cualquier persona menor.'],
    },
  ],
};

const terms: LegalDoc = {
  kicker: 'Términos de uso',
  title: 'El trato, en palabras sencillas',
  intro: `Net AI está aquí para ayudarte a comer con energía y fuerza. Usarla significa que aceptas estos términos. ${ENGLISH_APPLIES}`,
  promises: [
    { key: 'estimates', title: 'Aproximaciones, no consejos', body: 'Net AI da aproximaciones, no consejo médico. Tu médico conoce tu salud.' },
    { key: 'adults', title: 'Para adultos', body: 'Necesitas tener 18 años o más para usar Net AI.' },
    { key: 'kind', title: 'Los grupos son para echar porras', body: 'Solo choques de manos. Sin acoso y sin spam.' },
    { key: 'yours', title: 'Lo tuyo es tuyo', body: 'Lo que registras te pertenece. Bórralo cuando quieras.' },
  ],
  sections: [
    {
      key: 'health',
      title: 'Tu salud va primero',
      points: [
        'Net AI da aproximaciones, no consejo médico. Las calorías, la proteína, lo quemado y los objetivos son aproximados y pueden fallar.',
        'Si tienes una condición médica, estás embarazada o dando pecho, o la comida te ha resultado difícil, habla con un médico o un nutriólogo antes de cambiar tu forma de comer.',
        'Las ideas de entrenamiento son sugerencias. Calienta, ve a tu ritmo y detente si algo duele.',
        'En una emergencia, llama al número de emergencias de tu zona.',
      ],
    },
    {
      key: 'ai',
      title: 'La IA se puede equivocar',
      points: [
        'Las fotos, Habla para registrar, Pregúntale al Coach y las otras funciones de IA pueden cometer errores. Revisa antes de registrar.',
        'Con alergias, lee siempre la etiqueta. La IA puede pasar por alto un ingrediente aunque le hayas dicho qué evitas.',
      ],
    },
    {
      key: 'account',
      title: 'Tu cuenta',
      points: [
        'No compartas tu inicio de sesión. Eres responsable de lo que pase en tu cuenta.',
        'Una cuenta de invitado vive en un solo teléfono. Regístrate para conservarla si cambias de teléfono.',
        'Puedes dejar de usar Net AI y borrar tu cuenta cuando quieras desde Ajustes.',
      ],
    },
    {
      key: 'fair',
      title: 'Uso justo',
      points: [
        'Las funciones de IA tienen límites diarios para que sigan rápidas para todos.',
        'Usa Net AI para ti. No intentes romperla, copiarla, sobrecargarla ni entrar a la cuenta de alguien más.',
        'Net AI puede pausar una cuenta que rompa estos términos.',
      ],
    },
    {
      key: 'plus',
      title: 'Net AI Plus',
      points: [
        'Plus es una suscripción mensual que da más usos de IA cada día. Registrar, rachas, búsqueda, código de barras, Progreso y grupos siguen gratis.',
        'El precio baja cada mes que sigues, hasta su precio más bajo desde el mes 6, que conservas mientras sigas. La app muestra el precio de cada mes en tu moneda antes de comprar.',
        'Cada bajada de precio se reclama en la app y empieza en tu próxima renovación. Una bajada que no has reclamado sigue siendo tuya para reclamarla después.',
        'Los meses pagados cuentan para tu precio aunque te vayas y vuelvas. Los días de prueba gratis no cuentan como mes pagado.',
        'Quien se suscribe por primera vez puede recibir una prueba gratis. Cuando termina, Plus se renueva al precio mostrado a menos que canceles al menos 24 horas antes.',
        'Plus se renueva solo cada mes hasta que lo canceles. Cancela cuando quieras en los ajustes de App Store o Google Play. Borrar tu cuenta o la app no lo cancela.',
        'Apple o Google te cobran bajo sus propios términos, y manejan los reembolsos y las preguntas de cobro.',
      ],
    },
    {
      key: 'links',
      title: 'Otros sitios',
      points: [
        'Las tiendas de abarrotes, los sitios de recetas y los videos que abres desde Net AI tienen sus propios términos y precios. Net AI no los controla.',
      ],
    },
    {
      key: 'changes',
      title: 'Cambios',
      points: [
        'Las funciones cambian a medida que Net AI crece. Cuando estos términos cambian, la fecha de arriba también cambia.',
        'Net AI se ofrece tal como es. Hasta donde la ley lo permite, no es responsable de pérdidas por usarla.',
      ],
    },
  ],
};

export const legalCopyEs: Widen<typeof legalCopy> = {
  updated: UPDATED,
  privacy,
  terms,
  shortVersion: 'La versión corta',
  pointCount: (n: number) => (n === 1 ? '1 punto' : `${n} puntos`),
  caughtUp: 'Ya leíste todo',
  contact: (email: string) => `¿Preguntas o una solicitud sobre tus datos? Escribe a ${email}.`,
  readOnWeb: 'Abrir en la web',
  seePrivacy: 'Política de privacidad',
  seeTerms: 'Términos de uso',
  back: 'Atrás',
  expand: (title: string) => `Mostrar ${title}`,
  collapse: (title: string) => `Ocultar ${title}`,
  details: 'Los detalles',
  showAll: 'Mostrar todo',
  hideAll: 'Ocultar todo',
  agree: 'Al continuar aceptas los',
  and: 'y la',
};
