// Stage 53 part 3: more of the world's food in the food list, and the food
// list in Spanish. Builds supabase/migrations/20270106000200_stage53_world_foods.sql
// (scripts/build-world-foods.ts), on top of the USDA foods.
//
// - Everyday foods get a Spanish name and the Spanish words people type.
// - More everyday foods (Latin American, Caribbean, Asian and world staples the
//   USDA list already has) get a friendly name and move up in search.
// - Every USDA food gets Spanish words for the English words in its name, so
//   "pechuga de pollo" finds every chicken breast.
// - World dishes the USDA list doesn't have are added with values for a typical
//   recipe. They are estimates, marked with their own data source.
//
// Search words are lowercase and accent-free: search folds what's typed the same way.

export interface FoodPortion {
  label: string;
  grams: number;
}

export interface SpanishEveryday {
  nameEs: string;
  words: string;
}

export interface FriendlyFood extends SpanishEveryday {
  name: string;
}

export interface WorldFood extends FriendlyFood {
  id: number;
  kcalPer100g: number;
  proteinGPer100g: number;
  /** Household portions, default first; "100 g" is added after them. */
  portions: FoodPortion[];
}

export const WORLD_DATA_SOURCE = 'net_ai_world';

/** Lowercase, accents off: "Plátano" is "platano". */
export function fold(text: string): string {
  return text.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
}

/** The everyday foods from scripts/foods/usda.ts, by USDA id, in Spanish. */
export const EVERYDAY_ES: Record<string, SpanishEveryday> = {
  '171477': { nameEs: 'Pechuga de pollo asada', words: 'pechuga de pollo pollo asado pollo a la plancha pechuga asada' },
  '172388': { nameEs: 'Muslo de pollo asado', words: 'muslo de pollo muslos pollo' },
  '173424': { nameEs: 'Huevo duro', words: 'huevo huevos huevo duro huevo cocido' },
  '172187': { nameEs: 'Huevos revueltos', words: 'huevos revueltos huevo revuelto huevo' },
  '173423': { nameEs: 'Huevo frito', words: 'huevo frito huevos estrellados huevo estrellado huevos' },
  '171287': { nameEs: 'Huevo entero, crudo', words: 'huevo huevos' },
  '173905': { nameEs: 'Avena cocida con agua', words: 'avena avena cocida' },
  '168878': { nameEs: 'Arroz blanco cocido', words: 'arroz blanco arroz' },
  '169704': { nameEs: 'Arroz integral cocido', words: 'arroz integral arroz' },
  '171265': { nameEs: 'Leche entera', words: 'leche entera leche' },
  '171267': { nameEs: 'Leche semidescremada 2%', words: 'leche semidescremada leche 2% leche' },
  '171269': { nameEs: 'Leche descremada', words: 'leche descremada leche light leche' },
  '172688': { nameEs: 'Pan integral', words: 'pan integral pan pan tostado' },
  '174924': { nameEs: 'Pan blanco', words: 'pan blanco pan de caja pan pan tostado' },
  '169737': { nameEs: 'Pasta cocida', words: 'pasta espagueti fideos' },
  '175168': { nameEs: 'Salmón al horno', words: 'salmon salmon al horno' },
  '173709': { nameEs: 'Atún en lata, en agua', words: 'atun atun en lata atun en agua' },
  '174032': { nameEs: 'Carne molida de res 85% magra, cocida', words: 'carne molida carne de res res hamburguesa carne para hamburguesa' },
  '168634': { nameEs: 'Bistec de res magro, cocido', words: 'bistec bistec de res filete carne asada res' },
  '170093': { nameEs: 'Papa al horno', words: 'papa papas papa al horno' },
  '168483': { nameEs: 'Camote al horno', words: 'camote camotes batata' },
  '170894': { nameEs: 'Yogur griego natural sin grasa', words: 'yogur griego yogurt griego yogur yogurt' },
  '173414': { nameEs: 'Queso cheddar', words: 'queso cheddar queso amarillo queso' },
  '172182': { nameEs: 'Queso cottage 2%', words: 'queso cottage requeson' },
  '172448': { nameEs: 'Tofu firme', words: 'tofu' },
  '173735': { nameEs: 'Frijoles negros cocidos', words: 'frijoles negros frijoles frijol habichuelas negras caraotas' },
  '172470': { nameEs: 'Crema de cacahuate', words: 'crema de cacahuate mantequilla de mani mantequilla de cacahuate' },
  '171705': { nameEs: 'Aguacate', words: 'aguacate aguacates palta' },
  '171688': { nameEs: 'Manzana con cáscara', words: 'manzana manzanas' },
  '173944': { nameEs: 'Plátano', words: 'platano platanos guineo banana' },
  '169967': { nameEs: 'Brócoli cocido', words: 'brocoli' },
  '170317': { nameEs: 'Pizza de queso', words: 'pizza de queso pizza' },
  '170567': { nameEs: 'Almendras', words: 'almendras almendra' },
  '167762': { nameEs: 'Fresas', words: 'fresas fresa frutillas' },
  '171711': { nameEs: 'Moras azules', words: 'moras azules arandanos azules arandanos' },
  '169097': { nameEs: 'Naranja', words: 'naranja naranjas' },
  '168462': { nameEs: 'Espinacas crudas', words: 'espinacas espinaca' },
  '170393': { nameEs: 'Zanahorias crudas', words: 'zanahorias zanahoria' },
  '172851': { nameEs: 'Pavo molido 93% magro, cocido', words: 'pavo molido pavo' },
  '171971': { nameEs: 'Camarones cocidos', words: 'camarones camaron' },
  '168250': { nameEs: 'Lomo de cerdo asado', words: 'lomo de cerdo cerdo puerco' },
  '174289': { nameEs: 'Hummus', words: 'hummus humus' },
  '168917': { nameEs: 'Quinoa cocida', words: 'quinoa quinua' },
  '172421': { nameEs: 'Lentejas cocidas', words: 'lentejas lenteja' },
  '170845': { nameEs: 'Queso mozzarella', words: 'queso mozzarella' },
  '174899': { nameEs: 'Bagel', words: 'bagel' },
  '173242': { nameEs: 'Tortilla de harina', words: 'tortilla de harina tortillas de harina tortilla' },
  '173410': { nameEs: 'Mantequilla', words: 'mantequilla' },
  '171413': { nameEs: 'Aceite de oliva', words: 'aceite de oliva aceite' },
  '171890': { nameEs: 'Café negro', words: 'cafe cafe negro cafe americano' },
  '169098': { nameEs: 'Jugo de naranja', words: 'jugo de naranja jugo' },
};

/** Foods the USDA list has under restaurant or scientific names, moved up with a name people use. */
export const MORE_EVERYDAY: Record<string, FriendlyFood> = {
  '173241': { name: 'Corn tortilla', nameEs: 'Tortilla de maíz', words: 'tortilla de maiz tortillas de maiz tortilla tortillas' },
  '173796': { name: 'Pinto beans, cooked', nameEs: 'Frijoles pintos cocidos', words: 'frijoles pintos frijol pinto frijoles de la olla frijoles' },
  '172438': { name: 'Refried beans', nameEs: 'Frijoles refritos', words: 'frijoles refritos refritos' },
  '172223': { name: 'Queso fresco', nameEs: 'Queso fresco', words: 'queso fresco queso' },
  '170898': { name: 'Cotija cheese', nameEs: 'Queso cotija', words: 'queso cotija cotija' },
  '172224': { name: 'Queso blanco', nameEs: 'Queso blanco', words: 'queso blanco queso' },
  '173859': { name: 'Chorizo, raw', nameEs: 'Chorizo crudo', words: 'chorizo' },
  '169910': { name: 'Mango', nameEs: 'Mango', words: 'mango mangos' },
  '169926': { name: 'Papaya', nameEs: 'Papaya', words: 'papaya' },
  '169124': { name: 'Pineapple', nameEs: 'Piña', words: 'pina' },
  '167765': { name: 'Watermelon', nameEs: 'Sandía', words: 'sandia' },
  '168155': { name: 'Lime', nameEs: 'Limón verde', words: 'limon verde limon limones' },
  '168070': { name: 'Arepa, plain', nameEs: 'Arepa sola', words: 'arepa arepas' },
  '167661': { name: 'Pupusa, bean', nameEs: 'Pupusa de frijol', words: 'pupusa pupusas pupusa de frijol' },
  '167662': { name: 'Pupusa, cheese', nameEs: 'Pupusa de queso', words: 'pupusa pupusas pupusa de queso' },
  '167663': { name: 'Pupusa, pork', nameEs: 'Pupusa de chicharrón', words: 'pupusa pupusas pupusa de chicharron pupusa de cerdo' },
  '167664': { name: 'Tamale, sweet corn', nameEs: 'Tamal de elote', words: 'tamal tamales tamal de elote' },
  '168067': { name: 'Tamale, pork', nameEs: 'Tamal de cerdo', words: 'tamal tamales tamal de cerdo tamal de puerco' },
  '169856': { name: 'Tamale, cheese', nameEs: 'Tamal de queso', words: 'tamal tamales tamal de queso tamal de rajas' },
  '167660': { name: 'Empanada, beef', nameEs: 'Empanada de carne', words: 'empanada empanadas empanada de carne' },
  '167659': { name: 'Arroz con pollo', nameEs: 'Arroz con pollo', words: 'arroz con pollo' },
  '168064': { name: 'Rice and black beans', nameEs: 'Arroz con frijoles negros', words: 'arroz con frijoles moros y cristianos gallo pinto congri' },
  '168065': { name: 'Rice and red beans', nameEs: 'Arroz con habichuelas rojas', words: 'arroz con habichuelas arroz con frijoles rojos' },
  '168066': { name: 'Rice and pigeon peas', nameEs: 'Arroz con gandules', words: 'arroz con gandules gandules' },
  '168063': { name: 'Rice pudding', nameEs: 'Arroz con leche', words: 'arroz con leche' },
  '168069': { name: 'Tripe soup (menudo)', nameEs: 'Menudo (sopa de pancita)', words: 'menudo mondongo pancita sopa de pancita' },
  '168068': { name: 'Black bean soup', nameEs: 'Sopa de frijoles negros', words: 'sopa de frijoles negros sopa de frijol' },
  '168071': { name: 'Bunuelos', nameEs: 'Buñuelos', words: 'bunuelos bunuelo' },
  '167665': { name: 'Mexican rice', nameEs: 'Arroz rojo', words: 'arroz rojo arroz a la mexicana arroz mexicano' },
  '167666': { name: 'Refried beans, restaurant', nameEs: 'Frijoles refritos de restaurante', words: 'frijoles refritos refritos' },
  '167658': { name: 'Soft taco, ground beef', nameEs: 'Taco suave de carne molida', words: 'taco tacos taco de carne molida' },
  '169855': { name: 'Cheese enchilada', nameEs: 'Enchilada de queso', words: 'enchilada enchiladas enchilada de queso' },
  '169035': { name: 'Cheese quesadilla', nameEs: 'Quesadilla de queso', words: 'quesadilla quesadillas' },
  '168199': { name: 'Tostones (fried green plantains)', nameEs: 'Tostones (patacones)', words: 'tostones patacones platano verde frito' },
  '168200': { name: 'Maduros (fried sweet plantains)', nameEs: 'Plátanos maduros fritos', words: 'maduros platano maduro platanos fritos' },
  '168216': { name: 'Plantain, green, boiled', nameEs: 'Plátano macho verde, hervido', words: 'platano macho platano verde' },
  '169985': { name: 'Cassava (yuca), raw', nameEs: 'Yuca cruda', words: 'yuca mandioca' },
  '171941': { name: 'Horchata', nameEs: 'Horchata', words: 'horchata agua de horchata' },
  '170392': { name: 'Kimchi', nameEs: 'Kimchi', words: 'kimchi' },
  '171845': { name: 'Naan', nameEs: 'Pan naan', words: 'naan pan naan' },
  '172455': { name: 'Falafel', nameEs: 'Falafel', words: 'falafel' },
  '167679': { name: 'Orange chicken', nameEs: 'Pollo a la naranja', words: 'pollo a la naranja' },
  '167676': { name: 'Kung pao chicken', nameEs: 'Pollo kung pao', words: 'pollo kung pao kung pao' },
  '168087': { name: 'Sesame chicken', nameEs: 'Pollo con ajonjolí', words: 'pollo con ajonjoli pollo con sesamo' },
  '168081': { name: 'Sweet and sour chicken', nameEs: 'Pollo agridulce', words: 'pollo agridulce' },
  '168083': { name: 'Chicken chow mein', nameEs: 'Chow mein de pollo', words: 'chow mein de pollo chow mein' },
  '167677': { name: 'Vegetable lo mein', nameEs: 'Lo mein de verduras', words: 'lo mein de verduras lo mein' },
  '167668': { name: 'Fried rice', nameEs: 'Arroz frito', words: 'arroz frito arroz chino' },
  '167667': { name: 'Egg rolls', nameEs: 'Egg rolls (rollos fritos)', words: 'egg roll rollos fritos rollitos primavera fritos' },
  '169388': { name: 'Nopales, cooked', nameEs: 'Nopales cocidos', words: 'nopal nopales nopalitos' },
  '170073': { name: 'Jicama', nameEs: 'Jícama', words: 'jicama' },
  '168566': { name: 'Tomatillos', nameEs: 'Tomate verde (tomatillo)', words: 'tomate verde tomatillo tomatillos' },
  '169999': { name: 'Corn on the cob, cooked', nameEs: 'Elote cocido', words: 'elote elotes mazorca maiz' },
  '173757': { name: 'Chickpeas, cooked', nameEs: 'Garbanzos cocidos', words: 'garbanzos garbanzo' },
  '168411': { name: 'Edamame', nameEs: 'Edamame', words: 'edamame' },
  '172467': { name: 'Tempeh', nameEs: 'Tempeh', words: 'tempeh' },
  '173420': { name: 'Feta cheese', nameEs: 'Queso feta', words: 'queso feta feta' },
  '172816': { name: 'Pita bread', nameEs: 'Pan pita', words: 'pan pita pita' },
  '169700': { name: 'Couscous, cooked', nameEs: 'Cuscús cocido', words: 'cuscus couscous' },
  '173044': { name: 'Guava', nameEs: 'Guayaba', words: 'guayaba guayabas' },
  '167760': { name: 'Mamey sapote', nameEs: 'Mamey', words: 'mamey zapote' },
  '169701': { name: 'Hominy', nameEs: 'Maíz pozolero', words: 'maiz pozolero' },
  '173227': { name: 'Black tea, brewed', nameEs: 'Té negro', words: 'te negro te' },
  '171257': { name: 'Sour cream', nameEs: 'Crema agria', words: 'crema agria crema' },
  // Plain produce and staples, so one word finds the plain food first.
  '170457': { name: 'Tomato, raw', nameEs: 'Tomate, crudo', words: 'tomate tomates jitomate jitomates' },
  '170000': { name: 'Onion, raw', nameEs: 'Cebolla, cruda', words: 'cebolla cebollas' },
  '168409': { name: 'Cucumber', nameEs: 'Pepino', words: 'pepino pepinos' },
  '169248': { name: 'Lettuce, iceberg', nameEs: 'Lechuga, iceberg', words: 'lechuga' },
  '168421': { name: 'Kale, raw', nameEs: 'Kale, crudo', words: 'kale col rizada' },
  '169975': { name: 'Cabbage, raw', nameEs: 'Repollo, crudo', words: 'repollo col' },
  '169291': { name: 'Zucchini, raw', nameEs: 'Calabacita, cruda', words: 'calabacita calabacitas zucchini' },
  '169251': { name: 'Mushrooms, raw', nameEs: 'Champiñones, crudos', words: 'champinones champinon hongos' },
  '170108': { name: 'Bell pepper, red, raw', nameEs: 'Pimiento rojo, crudo', words: 'pimiento pimiento rojo chile morron' },
  '168576': { name: 'Jalapeno, raw', nameEs: 'Chile jalapeño, crudo', words: 'jalapeno chile jalapeno chiles' },
  '169230': { name: 'Garlic, raw', nameEs: 'Ajo, crudo', words: 'ajo' },
  '174683': { name: 'Grapes', nameEs: 'Uvas', words: 'uvas uva' },
  '167746': { name: 'Lemon', nameEs: 'Limón amarillo', words: 'limon amarillo limon limones' },
  '169118': { name: 'Pear', nameEs: 'Pera', words: 'pera peras' },
  '169928': { name: 'Peach', nameEs: 'Durazno', words: 'durazno duraznos' },
  '175177': { name: 'Tilapia, cooked', nameEs: 'Tilapia, cocida', words: 'tilapia mojarra pescado' },
  '171956': { name: 'Cod, cooked', nameEs: 'Bacalao, cocido', words: 'bacalao pescado' },
  '167575': { name: 'Ice cream, vanilla', nameEs: 'Helado de vainilla', words: 'helado helados nieve' },
  '169640': { name: 'Honey', nameEs: 'Miel', words: 'miel miel de abeja' },
  '170187': { name: 'Walnuts', nameEs: 'Nueces', words: 'nueces nuez' },
  '170162': { name: 'Cashews', nameEs: 'Nueces de la India', words: 'nuez de la india maranon' },
  '167959': { name: 'Popcorn, air-popped', nameEs: 'Palomitas naturales', words: 'palomitas' },
  '172446': { name: 'Soymilk', nameEs: 'Leche de soya', words: 'leche de soya' },
  '168914': { name: 'Rice noodles, cooked', nameEs: 'Fideos de arroz, cocidos', words: 'fideos de arroz' },
  '167558': { name: 'Tortilla chips', nameEs: 'Totopos', words: 'totopos chips' },
  '171824': { name: 'Salsa verde', nameEs: 'Salsa verde', words: 'salsa verde salsa' },
  '174852': { name: 'Cola, regular', nameEs: 'Refresco de cola', words: 'refresco refresco de cola soda coca' },
  '170698': { name: 'French fries', nameEs: 'Papas fritas', words: 'papas fritas papas a la francesa' },
  '170756': { name: 'Fried chicken, breast', nameEs: 'Pollo frito, pechuga', words: 'pollo frito pechuga empanizada' },
  '170757': { name: 'Fried chicken, drumstick', nameEs: 'Pollo frito, pierna', words: 'pollo frito pierna empanizada' },
  '170360': { name: 'Chicken wings, fried', nameEs: 'Alitas de pollo', words: 'alitas alita alitas de pollo alitas fritas' },
};

/**
 * Spanish for the English words in USDA names: every form of the English word
 * on the left, the Spanish words to add on the right. One word per name, so
 * "Chicken, broilers or fryers, breast" gets pollo and pechuga.
 */
export const FOOD_WORDS_ES: readonly [string, string][] = [
  ['apple apples', 'manzana manzanas'],
  ['banana bananas', 'platano platanos guineo'],
  ['plantain plantains', 'platano macho platanos machos'],
  ['orange oranges', 'naranja naranjas'],
  ['grape grapes', 'uva uvas'],
  ['strawberry strawberries', 'fresa fresas'],
  ['blueberry blueberries', 'moras azules arandanos'],
  ['raspberry raspberries', 'frambuesa frambuesas'],
  ['blackberry blackberries', 'zarzamora zarzamoras'],
  ['cherry cherries', 'cereza cerezas'],
  ['peach peaches', 'durazno duraznos'],
  ['pear pears', 'pera peras'],
  ['pineapple pineapples', 'pina'],
  ['mango mangos mangoes', 'mango mangos'],
  ['watermelon', 'sandia'],
  ['melon melons cantaloupe', 'melon'],
  ['lime limes', 'limon verde limones'],
  ['lemon lemons', 'limon amarillo limones'],
  ['avocado avocados', 'aguacate aguacates'],
  ['coconut', 'coco'],
  ['guava guavas', 'guayaba'],
  ['raisins', 'pasas'],
  ['tomato tomatoes', 'tomate tomates jitomate'],
  ['onion onions', 'cebolla cebollas'],
  ['garlic', 'ajo'],
  ['pepper peppers', 'chile chiles pimiento'],
  ['potato potatoes', 'papa papas'],
  ['carrot carrots', 'zanahoria zanahorias'],
  ['lettuce', 'lechuga'],
  ['spinach', 'espinaca espinacas'],
  ['broccoli', 'brocoli'],
  ['cauliflower', 'coliflor'],
  ['cabbage', 'repollo col'],
  ['cucumber cucumbers', 'pepino pepinos'],
  ['corn', 'maiz elote'],
  ['squash', 'calabaza'],
  ['zucchini', 'calabacita calabacitas'],
  ['pumpkin', 'calabaza'],
  ['mushroom mushrooms', 'champinon champinones hongos'],
  ['celery', 'apio'],
  ['beet beets', 'betabel'],
  ['peas', 'chicharos'],
  ['bean beans', 'frijol frijoles'],
  ['lentil lentils', 'lenteja lentejas'],
  ['chickpea chickpeas garbanzo', 'garbanzo garbanzos'],
  ['rice', 'arroz'],
  ['oat oats oatmeal', 'avena'],
  ['bread breads', 'pan'],
  ['tortilla tortillas', 'tortilla tortillas'],
  ['pasta spaghetti macaroni noodles', 'pasta fideos espagueti'],
  ['cereal cereals', 'cereal'],
  ['flour', 'harina'],
  ['chicken', 'pollo'],
  ['breast', 'pechuga'],
  ['thigh', 'muslo'],
  ['wing wings', 'alitas'],
  ['drumstick', 'pierna'],
  ['beef', 'res carne de res carne'],
  ['ground', 'molida molido'],
  ['steak', 'bistec filete'],
  ['pork', 'cerdo puerco'],
  ['ham', 'jamon'],
  ['bacon', 'tocino'],
  ['sausage sausages', 'salchicha salchichas'],
  ['frankfurter frankfurters', 'salchicha hot dog'],
  ['turkey', 'pavo'],
  ['lamb', 'cordero'],
  ['goat', 'chivo'],
  ['fish', 'pescado'],
  ['salmon', 'salmon'],
  ['tuna', 'atun'],
  ['tilapia', 'tilapia mojarra'],
  ['cod', 'bacalao'],
  ['shrimp', 'camaron camarones'],
  ['crab', 'cangrejo jaiba'],
  ['octopus', 'pulpo'],
  ['squid', 'calamar'],
  ['egg eggs', 'huevo huevos'],
  ['milk', 'leche'],
  ['cheese', 'queso'],
  ['yogurt yogurts', 'yogur yogurt'],
  ['butter', 'mantequilla'],
  ['cream', 'crema'],
  ['oil', 'aceite'],
  ['sugar sugars', 'azucar'],
  ['honey', 'miel'],
  ['nut nuts', 'nuez nueces'],
  ['peanut peanuts', 'cacahuate cacahuates mani'],
  ['almond almonds', 'almendra almendras'],
  ['walnut walnuts', 'nuez nueces'],
  ['seed seeds', 'semillas'],
  ['coffee', 'cafe'],
  ['tea', 'te'],
  ['water', 'agua'],
  ['juice', 'jugo'],
  ['beer', 'cerveza'],
  ['wine', 'vino'],
  ['soup', 'sopa caldo'],
  ['stew', 'guiso'],
  ['salad', 'ensalada'],
  ['sauce', 'salsa'],
  ['dressing', 'aderezo'],
  ['cookie cookies', 'galleta galletas'],
  ['cracker crackers', 'galletas saladas'],
  ['cake cakes', 'pastel'],
  ['pie', 'pay'],
  ['candy candies', 'dulce dulces'],
  ['chocolate', 'chocolate'],
  ['chips', 'papitas'],
  ['popcorn', 'palomitas'],
  ['fried', 'frito frita'],
  ['baked', 'horneado al horno'],
  ['grilled', 'a la parrilla asado'],
  ['roasted', 'asado asada'],
  ['boiled', 'hervido cocido'],
  ['raw', 'crudo cruda'],
  ['cooked', 'cocido cocida'],
  ['canned', 'enlatado de lata'],
  ['frozen', 'congelado'],
  ['sandwich sandwiches', 'sandwich torta'],
  ['hamburger', 'hamburguesa'],
  ['cheeseburger', 'hamburguesa con queso'],
  ['pancake pancakes', 'panqueques hot cakes'],
  ['waffle waffles', 'wafles'],
  ['doughnut doughnuts', 'dona donas'],
  ['muffin muffins', 'panque'],
  ['taco tacos', 'taco tacos'],
  ['burrito burritos', 'burrito burritos'],
  ['tamale tamales', 'tamal tamales'],
  ['smoothie', 'licuado'],
  ['shake', 'malteada'],
  ['whey', 'proteina de suero'],
  ['olive olives', 'aceituna aceitunas'],
  ['vinegar', 'vinagre'],
  ['mayonnaise', 'mayonesa'],
  ['mustard', 'mostaza'],
  ['ketchup catsup', 'catsup'],
  ['black', 'negro negra negros negras'],
  ['white', 'blanco blanca'],
  ['red', 'rojo roja rojos'],
  ['green', 'verde verdes'],
  ['yellow', 'amarillo amarilla'],
];

/** English phrases that read as one food in Spanish, matched anywhere in a name. */
export const FOOD_PHRASES_ES: readonly [string, string][] = [
  ['peanut butter', 'crema de cacahuate'],
  ['sweet potato', 'camote'],
  ['sour cream', 'crema agria'],
  ['ice cream', 'helado helados'],
  ['ice creams', 'helado helados'],
  ['french fries', 'papas fritas'],
  ['french fried', 'papas fritas'],
  ['hot dog', 'hot dog salchicha'],
  ['green beans', 'ejotes'],
  ['snap beans', 'ejotes'],
  ['orange juice', 'jugo de naranja'],
  ['pork skins', 'chicharron'],
  ['corn tortilla', 'tortilla de maiz'],
  ['flour tortilla', 'tortilla de harina'],
  ['soy sauce', 'salsa de soya'],
  ['soymilk', 'leche de soya'],
  ['almond milk', 'leche de almendra'],
];

const p = (label: string, grams: number): FoodPortion => ({ label, grams });

/** World dishes for a typical home or restaurant recipe, per 100 g. */
export const WORLD_FOODS: readonly WorldFood[] = [
  // Mexico, Central and South America, the Caribbean
  { id: 9100001, name: 'Arepa with cheese', nameEs: 'Arepa con queso', kcalPer100g: 265, proteinGPer100g: 9, portions: [p('1 arepa', 140)], words: 'arepa arepas arepa con queso' },
  { id: 9100002, name: 'Arepa with chicken and avocado (reina pepiada)', nameEs: 'Arepa reina pepiada', kcalPer100g: 210, proteinGPer100g: 10, portions: [p('1 arepa', 200)], words: 'arepa arepas reina pepiada arepa de pollo' },
  { id: 9100003, name: 'Tamale, chicken in green salsa', nameEs: 'Tamal verde de pollo', kcalPer100g: 180, proteinGPer100g: 8.5, portions: [p('1 tamale', 150)], words: 'tamal tamales tamal verde tamal de pollo' },
  { id: 9100004, name: 'Chilaquiles rojos with egg', nameEs: 'Chilaquiles rojos con huevo', kcalPer100g: 180, proteinGPer100g: 7, portions: [p('1 plate', 300), p('1 cup', 150)], words: 'chilaquiles chilaquiles rojos' },
  { id: 9100005, name: 'Chilaquiles verdes with chicken', nameEs: 'Chilaquiles verdes con pollo', kcalPer100g: 170, proteinGPer100g: 9, portions: [p('1 plate', 320), p('1 cup', 150)], words: 'chilaquiles chilaquiles verdes' },
  { id: 9100006, name: 'Pozole rojo with pork', nameEs: 'Pozole rojo de cerdo', kcalPer100g: 75, proteinGPer100g: 5.5, portions: [p('1 bowl', 450), p('1 cup', 240)], words: 'pozole posole pozole rojo' },
  { id: 9100007, name: 'Mole poblano with chicken', nameEs: 'Mole poblano con pollo', kcalPer100g: 185, proteinGPer100g: 14, portions: [p('1 plate', 300), p('1 cup', 240)], words: 'mole mole poblano pollo en mole' },
  { id: 9100008, name: 'Birria tacos (quesabirria)', nameEs: 'Tacos de birria (quesabirria)', kcalPer100g: 240, proteinGPer100g: 13, portions: [p('1 taco', 110)], words: 'birria quesabirria tacos de birria taco' },
  { id: 9100009, name: 'Birria, beef stew', nameEs: 'Birria de res', kcalPer100g: 150, proteinGPer100g: 15, portions: [p('1 bowl', 350), p('1 cup', 240)], words: 'birria birria de res consome' },
  { id: 9100010, name: 'Tacos al pastor', nameEs: 'Tacos al pastor', kcalPer100g: 215, proteinGPer100g: 11, portions: [p('1 taco', 85)], words: 'tacos al pastor taco al pastor pastor taco' },
  { id: 9100011, name: 'Carne asada tacos', nameEs: 'Tacos de carne asada', kcalPer100g: 200, proteinGPer100g: 13, portions: [p('1 taco', 90)], words: 'tacos de carne asada tacos de asada taco' },
  { id: 9100012, name: 'Carnitas', nameEs: 'Carnitas', kcalPer100g: 240, proteinGPer100g: 24, portions: [p('3 oz', 85), p('1 cup', 140)], words: 'carnitas' },
  { id: 9100013, name: 'Elote (Mexican street corn)', nameEs: 'Elote preparado', kcalPer100g: 190, proteinGPer100g: 5, portions: [p('1 ear', 170), p('1 cup', 150)], words: 'elote elote preparado esquites' },
  { id: 9100014, name: 'Ceviche, fish', nameEs: 'Ceviche de pescado', kcalPer100g: 90, proteinGPer100g: 13, portions: [p('1 cup', 180)], words: 'ceviche cebiche' },
  { id: 9100015, name: 'Lomo saltado', nameEs: 'Lomo saltado', kcalPer100g: 155, proteinGPer100g: 11, portions: [p('1 plate', 350), p('1 cup', 200)], words: 'lomo saltado' },
  { id: 9100016, name: 'Pollo a la brasa (Peruvian roast chicken)', nameEs: 'Pollo a la brasa', kcalPer100g: 215, proteinGPer100g: 25, portions: [p('1 quarter chicken', 220)], words: 'pollo a la brasa pollo rostizado pollo asado' },
  { id: 9100017, name: 'Feijoada', nameEs: 'Feijoada', kcalPer100g: 150, proteinGPer100g: 10, portions: [p('1 bowl', 300), p('1 cup', 240)], words: 'feijoada' },
  { id: 9100018, name: 'Brazilian cheese bread (pao de queijo)', nameEs: 'Pan de queso (pão de queijo)', kcalPer100g: 330, proteinGPer100g: 6, portions: [p('1 piece', 25)], words: 'pao de queijo pan de queso chipa pandebono' },
  { id: 9100019, name: 'Mangu (mashed plantains)', nameEs: 'Mangú', kcalPer100g: 140, proteinGPer100g: 1.2, portions: [p('1 cup', 200)], words: 'mangu pure de platano' },
  { id: 9100020, name: 'Ropa vieja', nameEs: 'Ropa vieja', kcalPer100g: 150, proteinGPer100g: 16, portions: [p('1 cup', 200)], words: 'ropa vieja carne deshebrada' },
  { id: 9100021, name: 'Picadillo', nameEs: 'Picadillo', kcalPer100g: 185, proteinGPer100g: 13, portions: [p('1 cup', 200)], words: 'picadillo' },
  { id: 9100022, name: 'Churros', nameEs: 'Churros', kcalPer100g: 450, proteinGPer100g: 5, portions: [p('1 churro', 30)], words: 'churro churros' },
  { id: 9100023, name: 'Tres leches cake', nameEs: 'Pastel de tres leches', kcalPer100g: 290, proteinGPer100g: 6, portions: [p('1 slice', 120)], words: 'tres leches pastel de tres leches' },
  { id: 9100024, name: 'Agua fresca, fruit', nameEs: 'Agua fresca de fruta', kcalPer100g: 40, proteinGPer100g: 0.1, portions: [p('1 glass', 350), p('1 cup', 240)], words: 'agua fresca aguas frescas agua de jamaica agua de sandia agua de melon' },
  { id: 9100025, name: 'Huevos rancheros', nameEs: 'Huevos rancheros', kcalPer100g: 150, proteinGPer100g: 7, portions: [p('1 plate', 300)], words: 'huevos rancheros' },
  { id: 9100026, name: 'Enchiladas verdes, chicken', nameEs: 'Enchiladas verdes de pollo', kcalPer100g: 170, proteinGPer100g: 10, portions: [p('1 enchilada', 130)], words: 'enchiladas verdes enchilada enchiladas de pollo' },
  { id: 9100027, name: 'Sopes, chicken', nameEs: 'Sopes de pollo', kcalPer100g: 210, proteinGPer100g: 9, portions: [p('1 sope', 120)], words: 'sope sopes' },
  { id: 9100028, name: 'Sancocho, chicken', nameEs: 'Sancocho de pollo', kcalPer100g: 75, proteinGPer100g: 6, portions: [p('1 bowl', 450), p('1 cup', 240)], words: 'sancocho' },
  { id: 9100029, name: 'Cuban sandwich', nameEs: 'Sándwich cubano', kcalPer100g: 260, proteinGPer100g: 15, portions: [p('1 sandwich', 250)], words: 'sandwich cubano cubano' },
  { id: 9100030, name: 'Empanada, chicken', nameEs: 'Empanada de pollo', kcalPer100g: 260, proteinGPer100g: 11, portions: [p('1 empanada', 100)], words: 'empanada empanadas empanada de pollo' },
  { id: 9100031, name: 'Mofongo', nameEs: 'Mofongo', kcalPer100g: 220, proteinGPer100g: 4, portions: [p('1 serving', 250)], words: 'mofongo' },
  { id: 9100032, name: 'Jerk chicken', nameEs: 'Pollo jerk', kcalPer100g: 190, proteinGPer100g: 24, portions: [p('1 piece', 150), p('1 cup', 140)], words: 'jerk pollo jerk pollo jamaicano' },
  { id: 9100033, name: 'Rice and peas (Jamaican)', nameEs: 'Arroz con frijoles rojos y coco', kcalPer100g: 165, proteinGPer100g: 4.5, portions: [p('1 cup', 200)], words: 'rice and peas arroz con frijoles rojos arroz con coco' },
  { id: 9100034, name: 'Curry goat', nameEs: 'Chivo al curry', kcalPer100g: 150, proteinGPer100g: 16, portions: [p('1 cup', 240)], words: 'chivo al curry curry de chivo' },
  { id: 9100140, name: 'Chicken tacos', nameEs: 'Tacos de pollo', kcalPer100g: 190, proteinGPer100g: 13, portions: [p('1 taco', 90)], words: 'tacos de pollo taco de pollo taco' },
  { id: 9100141, name: 'Fish tacos', nameEs: 'Tacos de pescado', kcalPer100g: 210, proteinGPer100g: 10, portions: [p('1 taco', 110)], words: 'tacos de pescado taco de pescado taco' },
  { id: 9100142, name: 'Chicken tinga', nameEs: 'Tinga de pollo', kcalPer100g: 150, proteinGPer100g: 15, portions: [p('1 cup', 200)], words: 'tinga tinga de pollo' },
  { id: 9100143, name: 'Flautas, chicken', nameEs: 'Flautas de pollo', kcalPer100g: 260, proteinGPer100g: 11, portions: [p('1 flauta', 60)], words: 'flautas flauta tacos dorados' },
  { id: 9100144, name: 'Molletes', nameEs: 'Molletes', kcalPer100g: 240, proteinGPer100g: 10, portions: [p('1 piece', 110)], words: 'molletes mollete' },
  { id: 9100145, name: 'Eggs with chorizo', nameEs: 'Huevos con chorizo', kcalPer100g: 230, proteinGPer100g: 14, portions: [p('1 cup', 150)], words: 'huevos con chorizo huevo con chorizo' },
  { id: 9100146, name: 'Cafe con leche', nameEs: 'Café con leche', kcalPer100g: 32, proteinGPer100g: 1.7, portions: [p('1 cup', 240)], words: 'cafe con leche cafe' },
  { id: 9100147, name: 'Banana smoothie with milk', nameEs: 'Licuado de plátano', kcalPer100g: 80, proteinGPer100g: 3, portions: [p('1 glass', 350), p('1 cup', 240)], words: 'licuado de platano licuado smoothie' },
  // East and Southeast Asia
  { id: 9100040, name: 'Pad thai with chicken', nameEs: 'Pad thai con pollo', kcalPer100g: 165, proteinGPer100g: 8.5, portions: [p('1 plate', 400), p('1 cup', 200)], words: 'pad thai' },
  { id: 9100041, name: 'Pho with beef', nameEs: 'Pho de res', kcalPer100g: 60, proteinGPer100g: 4.5, portions: [p('1 bowl', 650), p('1 cup', 240)], words: 'pho sopa pho' },
  { id: 9100042, name: 'Banh mi, pork', nameEs: 'Banh mi de cerdo', kcalPer100g: 230, proteinGPer100g: 11, portions: [p('1 sandwich', 250)], words: 'banh mi' },
  { id: 9100043, name: 'Fresh spring rolls, shrimp', nameEs: 'Rollitos frescos de camarón', kcalPer100g: 120, proteinGPer100g: 6, portions: [p('1 roll', 90)], words: 'rollitos frescos rollitos primavera goi cuon summer rolls' },
  { id: 9100044, name: 'Sushi, California roll', nameEs: 'Sushi, rollo California', kcalPer100g: 140, proteinGPer100g: 4.5, portions: [p('8 pieces', 225), p('1 piece', 28)], words: 'sushi california roll rollo california' },
  { id: 9100045, name: 'Sushi, salmon nigiri', nameEs: 'Sushi, nigiri de salmón', kcalPer100g: 170, proteinGPer100g: 8, portions: [p('1 piece', 35), p('2 pieces', 70)], words: 'sushi nigiri nigiri de salmon' },
  { id: 9100046, name: 'Sushi, spicy tuna roll', nameEs: 'Sushi, rollo de atún picante', kcalPer100g: 175, proteinGPer100g: 8, portions: [p('8 pieces', 225), p('1 piece', 28)], words: 'sushi spicy tuna rollo de atun picante' },
  { id: 9100047, name: 'Ramen, restaurant style', nameEs: 'Ramen de restaurante', kcalPer100g: 90, proteinGPer100g: 4, portions: [p('1 bowl', 650)], words: 'ramen tonkotsu ramen de restaurante' },
  { id: 9100048, name: 'Onigiri, salmon', nameEs: 'Onigiri de salmón', kcalPer100g: 180, proteinGPer100g: 5, portions: [p('1 piece', 110)], words: 'onigiri bola de arroz' },
  { id: 9100049, name: 'Miso soup', nameEs: 'Sopa de miso', kcalPer100g: 35, proteinGPer100g: 2.5, portions: [p('1 cup', 240)], words: 'sopa de miso miso' },
  { id: 9100050, name: 'Chicken teriyaki', nameEs: 'Pollo teriyaki', kcalPer100g: 175, proteinGPer100g: 20, portions: [p('1 cup', 150)], words: 'pollo teriyaki teriyaki' },
  { id: 9100051, name: 'Gyoza (pork dumplings)', nameEs: 'Gyoza de cerdo', kcalPer100g: 220, proteinGPer100g: 9, portions: [p('6 pieces', 150), p('1 piece', 25)], words: 'gyoza potstickers dumplings' },
  { id: 9100052, name: 'Bibimbap', nameEs: 'Bibimbap', kcalPer100g: 140, proteinGPer100g: 6.5, portions: [p('1 bowl', 500)], words: 'bibimbap' },
  { id: 9100053, name: 'Bulgogi, beef', nameEs: 'Bulgogi de res', kcalPer100g: 200, proteinGPer100g: 18, portions: [p('1 cup', 150)], words: 'bulgogi' },
  { id: 9100054, name: 'Korean fried chicken', nameEs: 'Pollo frito coreano', kcalPer100g: 290, proteinGPer100g: 17, portions: [p('1 piece', 60)], words: 'pollo frito coreano yangnyeom' },
  { id: 9100055, name: 'Japchae', nameEs: 'Japchae', kcalPer100g: 150, proteinGPer100g: 4, portions: [p('1 cup', 150)], words: 'japchae' },
  { id: 9100056, name: 'Tteokbokki', nameEs: 'Tteokbokki', kcalPer100g: 180, proteinGPer100g: 3, portions: [p('1 cup', 200)], words: 'tteokbokki topokki' },
  { id: 9100057, name: 'Siu mai', nameEs: 'Siu mai', kcalPer100g: 200, proteinGPer100g: 10, portions: [p('1 piece', 25), p('4 pieces', 100)], words: 'siu mai shumai dim sum' },
  { id: 9100058, name: 'Char siu bao (pork bun)', nameEs: 'Bao de cerdo (char siu bao)', kcalPer100g: 255, proteinGPer100g: 8, portions: [p('1 bun', 75)], words: 'bao char siu bao pan al vapor' },
  { id: 9100059, name: 'Mapo tofu', nameEs: 'Mapo tofu', kcalPer100g: 120, proteinGPer100g: 8, portions: [p('1 cup', 220)], words: 'mapo tofu' },
  { id: 9100060, name: 'Congee with chicken', nameEs: 'Congee de pollo', kcalPer100g: 60, proteinGPer100g: 4, portions: [p('1 bowl', 350)], words: 'congee jook arroz caldoso' },
  { id: 9100061, name: "General Tso's chicken", nameEs: 'Pollo General Tso', kcalPer100g: 270, proteinGPer100g: 13, portions: [p('1 cup', 145)], words: 'general tso pollo general tso' },
  { id: 9100062, name: 'Beef and broccoli', nameEs: 'Res con brócoli', kcalPer100g: 115, proteinGPer100g: 9, portions: [p('1 cup', 220)], words: 'res con brocoli carne con brocoli' },
  { id: 9100063, name: 'Tom yum soup', nameEs: 'Sopa tom yum', kcalPer100g: 40, proteinGPer100g: 4, portions: [p('1 bowl', 350)], words: 'tom yum sopa tom yum' },
  { id: 9100064, name: 'Thai green curry with chicken', nameEs: 'Curry verde tailandés con pollo', kcalPer100g: 135, proteinGPer100g: 9, portions: [p('1 cup', 240)], words: 'curry verde curry tailandes' },
  { id: 9100065, name: 'Larb, chicken', nameEs: 'Larb de pollo', kcalPer100g: 140, proteinGPer100g: 17, portions: [p('1 cup', 150)], words: 'larb laab' },
  { id: 9100066, name: 'Thai basil chicken (pad krapow)', nameEs: 'Pollo con albahaca tailandesa', kcalPer100g: 160, proteinGPer100g: 15, portions: [p('1 cup', 180)], words: 'pad krapow pollo con albahaca' },
  { id: 9100067, name: 'Chicken adobo', nameEs: 'Adobo de pollo', kcalPer100g: 190, proteinGPer100g: 18, portions: [p('1 cup', 200)], words: 'adobo adobo de pollo' },
  { id: 9100068, name: 'Pancit', nameEs: 'Pancit', kcalPer100g: 140, proteinGPer100g: 7, portions: [p('1 cup', 160)], words: 'pancit pancit bihon pancit canton' },
  { id: 9100069, name: 'Lumpia', nameEs: 'Lumpia', kcalPer100g: 250, proteinGPer100g: 8, portions: [p('1 piece', 40)], words: 'lumpia lumpias' },
  { id: 9100070, name: 'Poke bowl, tuna', nameEs: 'Poke de atún', kcalPer100g: 140, proteinGPer100g: 9, portions: [p('1 bowl', 450)], words: 'poke poke bowl tazon de poke' },
  { id: 9100071, name: 'Acai bowl', nameEs: 'Tazón de açaí', kcalPer100g: 110, proteinGPer100g: 1.5, portions: [p('1 bowl', 350)], words: 'acai tazon de acai acai bowl' },
  // South Asia
  { id: 9100080, name: 'Chicken tikka masala', nameEs: 'Pollo tikka masala', kcalPer100g: 150, proteinGPer100g: 12, portions: [p('1 cup', 240)], words: 'tikka masala pollo tikka' },
  { id: 9100081, name: 'Butter chicken', nameEs: 'Pollo a la mantequilla (butter chicken)', kcalPer100g: 165, proteinGPer100g: 13, portions: [p('1 cup', 240)], words: 'pollo a la mantequilla murgh makhani' },
  { id: 9100082, name: 'Chana masala', nameEs: 'Chana masala', kcalPer100g: 130, proteinGPer100g: 5.5, portions: [p('1 cup', 240)], words: 'chana masala garbanzos al curry' },
  { id: 9100083, name: 'Dal (lentil curry)', nameEs: 'Dal de lentejas', kcalPer100g: 115, proteinGPer100g: 6, portions: [p('1 cup', 240)], words: 'dal daal dhal dal tadka lentejas al curry' },
  { id: 9100084, name: 'Palak paneer', nameEs: 'Palak paneer', kcalPer100g: 145, proteinGPer100g: 7, portions: [p('1 cup', 240)], words: 'palak paneer' },
  { id: 9100085, name: 'Paneer', nameEs: 'Queso paneer', kcalPer100g: 300, proteinGPer100g: 20, portions: [p('1 oz', 28), p('1 cup, cubed', 130)], words: 'paneer queso paneer' },
  { id: 9100086, name: 'Chicken biryani', nameEs: 'Biryani de pollo', kcalPer100g: 170, proteinGPer100g: 9, portions: [p('1 cup', 200), p('1 plate', 350)], words: 'biryani biriyani' },
  { id: 9100087, name: 'Samosa', nameEs: 'Samosa', kcalPer100g: 260, proteinGPer100g: 5, portions: [p('1 piece', 80)], words: 'samosa samosas' },
  { id: 9100088, name: 'Masala dosa', nameEs: 'Masala dosa', kcalPer100g: 165, proteinGPer100g: 4, portions: [p('1 dosa', 200)], words: 'dosa masala dosa' },
  { id: 9100089, name: 'Idli', nameEs: 'Idli', kcalPer100g: 100, proteinGPer100g: 3, portions: [p('1 piece', 40)], words: 'idli' },
  { id: 9100090, name: 'Raita', nameEs: 'Raita', kcalPer100g: 60, proteinGPer100g: 3, portions: [p('0.5 cup', 120)], words: 'raita' },
  { id: 9100091, name: 'Tandoori chicken', nameEs: 'Pollo tandoori', kcalPer100g: 155, proteinGPer100g: 22, portions: [p('1 piece', 150)], words: 'tandoori pollo tandoori' },
  { id: 9100092, name: 'Chapati (roti)', nameEs: 'Chapati (roti)', kcalPer100g: 297, proteinGPer100g: 9.5, portions: [p('1 piece', 40)], words: 'chapati roti' },
  // The Middle East, Africa and the Mediterranean
  { id: 9100100, name: 'Chicken shawarma wrap', nameEs: 'Shawarma de pollo', kcalPer100g: 210, proteinGPer100g: 13, portions: [p('1 wrap', 280)], words: 'shawarma shawarma de pollo' },
  { id: 9100101, name: 'Chicken shawarma plate with rice', nameEs: 'Plato de shawarma de pollo con arroz', kcalPer100g: 165, proteinGPer100g: 12, portions: [p('1 plate', 450)], words: 'shawarma plato de shawarma' },
  { id: 9100102, name: 'Shakshuka', nameEs: 'Shakshuka', kcalPer100g: 100, proteinGPer100g: 6, portions: [p('1 serving', 250)], words: 'shakshuka huevos en salsa de tomate' },
  { id: 9100103, name: 'Tabbouleh', nameEs: 'Tabule', kcalPer100g: 120, proteinGPer100g: 2.5, portions: [p('1 cup', 160)], words: 'tabule tabbouleh tabouleh' },
  { id: 9100104, name: 'Chicken kebab', nameEs: 'Brocheta de pollo (kebab)', kcalPer100g: 170, proteinGPer100g: 25, portions: [p('1 skewer', 100)], words: 'kebab kabob shish tawook brocheta de pollo' },
  { id: 9100105, name: 'Gyro', nameEs: 'Gyro', kcalPer100g: 220, proteinGPer100g: 11, portions: [p('1 gyro', 260)], words: 'gyro gyros' },
  { id: 9100106, name: 'Baba ghanoush', nameEs: 'Baba ganoush', kcalPer100g: 130, proteinGPer100g: 2, portions: [p('2 tbsp', 30), p('0.5 cup', 120)], words: 'baba ganoush baba ghanoush' },
  { id: 9100107, name: 'Jollof rice', nameEs: 'Arroz jollof', kcalPer100g: 160, proteinGPer100g: 3, portions: [p('1 cup', 200)], words: 'jollof arroz jollof' },
  { id: 9100108, name: 'Injera', nameEs: 'Injera', kcalPer100g: 145, proteinGPer100g: 4, portions: [p('1 piece', 125)], words: 'injera' },
  { id: 9100109, name: 'Doro wat (chicken stew)', nameEs: 'Doro wat', kcalPer100g: 150, proteinGPer100g: 13, portions: [p('1 cup', 240)], words: 'doro wat guiso de pollo etiope' },
  { id: 9100110, name: 'Misir wat (red lentil stew)', nameEs: 'Misir wat (lentejas rojas)', kcalPer100g: 125, proteinGPer100g: 6, portions: [p('1 cup', 240)], words: 'misir wat lentejas rojas' },
  { id: 9100111, name: 'Egusi soup', nameEs: 'Sopa egusi', kcalPer100g: 210, proteinGPer100g: 9, portions: [p('1 cup', 240)], words: 'egusi sopa egusi' },
  { id: 9100112, name: 'Fufu', nameEs: 'Fufu', kcalPer100g: 160, proteinGPer100g: 1, portions: [p('1 cup', 240)], words: 'fufu foofoo' },
  { id: 9100113, name: 'Chicken tagine', nameEs: 'Tajín de pollo marroquí', kcalPer100g: 130, proteinGPer100g: 12, portions: [p('1 cup', 240)], words: 'tagine tajine tajin marroqui' },
  { id: 9100114, name: 'Greek salad', nameEs: 'Ensalada griega', kcalPer100g: 110, proteinGPer100g: 3.5, portions: [p('1 bowl', 250)], words: 'ensalada griega' },
  { id: 9100115, name: 'Spanakopita', nameEs: 'Spanakopita (pay de espinaca)', kcalPer100g: 270, proteinGPer100g: 8, portions: [p('1 piece', 100)], words: 'spanakopita pay de espinaca' },
  { id: 9100116, name: 'Moussaka', nameEs: 'Musaca', kcalPer100g: 140, proteinGPer100g: 7, portions: [p('1 piece', 250)], words: 'musaca moussaka' },
  // Europe
  { id: 9100130, name: 'Paella', nameEs: 'Paella', kcalPer100g: 160, proteinGPer100g: 10, portions: [p('1 plate', 350), p('1 cup', 200)], words: 'paella' },
  { id: 9100131, name: 'Spanish omelette (tortilla espanola)', nameEs: 'Tortilla española', kcalPer100g: 150, proteinGPer100g: 6, portions: [p('1 slice', 120)], words: 'tortilla espanola tortilla de papa' },
  { id: 9100132, name: 'Borscht', nameEs: 'Borsch', kcalPer100g: 45, proteinGPer100g: 1.5, portions: [p('1 bowl', 350)], words: 'borsch borscht' },
  { id: 9100133, name: 'Goulash, beef', nameEs: 'Gulash de res', kcalPer100g: 100, proteinGPer100g: 9, portions: [p('1 bowl', 350)], words: 'gulash goulash' },
  { id: 9100134, name: 'Risotto', nameEs: 'Risotto', kcalPer100g: 150, proteinGPer100g: 4, portions: [p('1 cup', 240)], words: 'risotto' },
  { id: 9100135, name: 'Gnocchi', nameEs: 'Ñoquis', kcalPer100g: 135, proteinGPer100g: 3, portions: [p('1 cup', 190)], words: 'noquis gnocchi' },
];

// ---------- SQL ----------

function sql(value: string): string {
  return `'${value.replace(/'/g, "''")}'`;
}

/** Every word once, in order. */
function uniqueWords(...parts: string[]): string {
  return [...new Set(parts.join(' ').split(/\s+/).filter(Boolean))].join(' ');
}

export function worldFoodsSql(): string {
  const out: string[] = [
    `-- Stage 53 part 3: more of the world's food, and the food list in Spanish.
-- Generated by scripts/build-world-foods.ts from scripts/foods/world.ts.
--
-- Search folds accents and case ("Plátano" is "platano"), skips little words
-- ("de", "con", "with"), and finds plurals both ways. Everyday foods get a
-- Spanish name (name_es) the phone shows in Spanish, and every USDA food gets
-- Spanish words for the English words in its name. World dishes the USDA list
-- doesn't have are added with values for a typical recipe (data source
-- ${WORLD_DATA_SOURCE}: estimates).`,
    '',
    'alter table public.foods add column if not exists name_es text;',
    '',
    '-- The search index is built once at the end, not row by row.',
    'drop index if exists public.foods_search_text_trgm_idx;',
    '',
    `create or replace function public.fold_text(t text)
returns text
language sql immutable parallel safe as $$
  select translate(lower(t), 'áàâäãéèêëíìîïóòôöõúùûüñç', 'aaaaaeeeeiiiiooooouuuunc')
$$;`,
    '',
    'update public.foods set search_text = public.fold_text(search_text) where search_text <> public.fold_text(search_text);',
    '',
    '-- Everyday foods in Spanish.',
    'update public.foods as f',
    "   set name_es = v.name_es, search_text = f.search_text || ' ' || v.words",
    '  from (values',
    Object.entries(EVERYDAY_ES)
      .map(([id, food]) => `    (${id}, ${sql(food.nameEs)}, ${sql(uniqueWords(fold(food.nameEs), food.words))})`)
      .join(',\n'),
    '  ) as v(id, name_es, words)',
    ' where f.id = v.id and f.name_es is null;',
    '',
    '-- More everyday foods: a name people use, and near the top of search.',
    'update public.foods as f',
    "   set name = v.name, name_es = v.name_es, search_rank = least(f.search_rank, 0), search_text = f.search_text || ' ' || v.words",
    '  from (values',
    Object.entries(MORE_EVERYDAY)
      .map(([id, food]) => `    (${id}, ${sql(food.name)}, ${sql(food.nameEs)}, ${sql(uniqueWords(fold(food.name), fold(food.nameEs), food.words))})`)
      .join(',\n'),
    '  ) as v(id, name, name_es, words)',
    ' where f.id = v.id and f.name_es is null;',
    '',
    '-- Spanish words for the English words in every USDA name.',
    'with es(en, words) as (values',
    FOOD_WORDS_ES.flatMap(([en, es]) => en.split(' ').map((word) => `    (${sql(word)}, ${sql(es)})`)).join(',\n'),
    '),',
    'phrases(en, words) as (values',
    FOOD_PHRASES_ES.map(([en, es]) => `    (${sql(en)}, ${sql(es)})`).join(',\n'),
    '),',
    'names as materialized (',
    '  select id, public.fold_text(name) as name from public.foods',
    `   where data_source = 'usda_sr_legacy'`,
    '),',
    'found as (',
    '  select n.id, es.words',
    "    from names n, regexp_split_to_table(n.name, '[^a-z0-9]+') as w(word), es",
    '   where es.en = w.word',
    '  union',
    '  select n.id, phrases.words',
    '    from names n, phrases',
    '   where strpos(n.name, phrases.en) > 0',
    '),',
    'added as (',
    "  select id, string_agg(distinct words, ' ') as words from found group by id",
    ')',
    'update public.foods as f',
    "   set search_text = f.search_text || ' | ' || added.words",
    '  from added',
    " where f.id = added.id and strpos(f.search_text, ' | ') = 0;",
    '',
    '-- World dishes.',
    'insert into public.foods (id, name, name_es, kcal_per_100g, protein_g_per_100g, portions, data_source, search_rank, search_text) values',
    WORLD_FOODS.map((food) => {
      const portions = [...food.portions, { label: '100 g', grams: 100 }];
      const text = uniqueWords(fold(food.name), fold(food.nameEs), food.words);
      return `  (${food.id}, ${sql(food.name)}, ${sql(food.nameEs)}, ${food.kcalPer100g}, ${food.proteinGPer100g}, ${sql(JSON.stringify(portions))}::jsonb, '${WORLD_DATA_SOURCE}', 0, ${sql(text)})`;
    }).join(',\n'),
    'on conflict (id) do nothing;',
    '',
    'create index if not exists foods_search_text_trgm_idx on public.foods using gin (search_text extensions.gin_trgm_ops);',
    '',
    SEARCH_FUNCTION,
  ];
  return `${out.join('\n')}\n`;
}

/** Words too small to look for: Spanish and English. */
export const SEARCH_SKIP_WORDS = ['de', 'del', 'con', 'la', 'el', 'los', 'las', 'y', 'en', 'al', 'un', 'una', 'unos', 'unas', 'o', 'a', 'of', 'the', 'and', 'with', 'an'];

const SEARCH_FUNCTION = `-- Search: every word (or its singular) in search_text, whole words first, then
-- everyday and whole foods first; typo matches after, closest first. Returns
-- name_es too, for the phone to show in Spanish.
create or replace function public.search_foods(q text, max_results integer default 20)
returns setof public.foods
language sql stable set search_path = public, extensions as $$
  with term as (
    select public.fold_text(trim(q)) as raw
  ),
  split as (
    select replace(replace(replace(w, '\\', '\\\\'), '%', '\\%'), '_', '\\_') as w
      from term, regexp_split_to_table(term.raw, '\\s+') as w
     where w <> '' and w not in (${SEARCH_SKIP_WORDS.map(sql).join(', ')})
  ),
  words as (
    select coalesce(array_agg(w), '{}') as ws,
           coalesce(array_agg(case when char_length(w) > 4 then regexp_replace(w, 'e?s$', '') else w end), '{}') as stems
      from split
  ),
  matched as (
    select f.*,
           (select bool_and(f.search_text like '%' || x.w || '%' or f.search_text like '%' || x.s || '%')
              from unnest(words.ws, words.stems) as x(w, s)) as all_words,
           (select bool_and(b.text like '% ' || x.w || ' %' or b.text like '% ' || x.s || ' %')
              from unnest(words.ws, words.stems) as x(w, s),
                   (select ' ' || regexp_replace(f.search_text, '[^a-z0-9%-]+', ' ', 'g') || ' ' as text) as b) as whole_words
      from public.foods f, term t, words
     where char_length(t.raw) >= 2
       and cardinality(words.ws) > 0
       and (
         (select bool_and(f.search_text like '%' || x.w || '%' or f.search_text like '%' || x.s || '%')
            from unnest(words.ws, words.stems) as x(w, s))
         or f.search_text % t.raw
         or word_similarity(t.raw, f.search_text) >= 0.5
       )
  )
  select m.id, m.name, m.kcal_per_100g, m.protein_g_per_100g, m.portions, m.data_source, m.search_rank, m.search_text, m.name_es
    from matched m, term t, words
   order by
     coalesce(m.all_words, false) desc,
     coalesce(m.all_words and m.whole_words, false) desc,
     -- Exact-word matches: everyday and whole foods first. Typo matches: closest first.
     case when m.all_words then m.search_rank::real
          else 0.05 * m.search_rank - greatest(similarity(m.name, t.raw), word_similarity(t.raw, m.search_text)) end,
     (public.fold_text(split_part(m.name, ',', 1)) in (t.raw, t.raw || 's', t.raw || 'es', rtrim(t.raw, 's'))
       or public.fold_text(split_part(coalesce(m.name_es, ''), ',', 1)) in (t.raw, t.raw || 's', t.raw || 'es', rtrim(t.raw, 's'))) desc,
     (public.fold_text(m.name) like (words.ws[1] || '%') or public.fold_text(coalesce(m.name_es, '')) like (words.ws[1] || '%')) desc,
     greatest(similarity(m.name, t.raw), word_similarity(t.raw, m.search_text)) desc,
     char_length(m.name)
   limit least(greatest(max_results, 1), 50);
$$;

revoke execute on function public.search_foods(text, integer) from public, anon;
grant execute on function public.search_foods(text, integer) to authenticated;`;
