// Stage 53: Spanish food words for the matchers that read what people log and
// buy: what the app learns from you, shopping aisles, Cart Run searches and
// protein per dollar. Words are lowercase without accents ("atún" is read as
// "atun"), since the text's accents are dropped before matching.

import type { Aisle } from '../shopping.ts';
import type { ProteinKey, StyleKey } from '../taste.ts';

/** Drops accents and lowercases, so Spanish reads the same however it's typed (NFD keeps "½" whole). */
export function fold(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
}

// ---- What the app learns from you

export const PROTEIN_WORDS_ES: Readonly<Record<ProteinKey, readonly string[]>> = {
  chicken: ['pollo', 'alitas'],
  beef: ['res', 'bistec', 'hamburguesa', 'hamburguesas', 'albondiga', 'albondigas', 'arrachera', 'carne asada', 'picadillo', 'barbacoa', 'suadero'],
  turkey: ['pavo'],
  pork: ['cerdo', 'puerco', 'jamon', 'tocino', 'chorizo', 'salchicha', 'salchichas', 'carnitas', 'al pastor', 'chicharron', 'cochinita'],
  salmon: ['salmon'],
  tuna: ['atun'],
  shrimp: ['camaron', 'camarones'],
  fish: ['pescado', 'tilapia', 'bacalao', 'sardina', 'sardinas', 'robalo', 'huachinango', 'merluza', 'mojarra', 'ceviche'],
  eggs: ['huevo', 'huevos', 'omelet', 'omelette', 'frittata', 'revueltos', 'chilaquiles con huevo'],
  greek_yogurt: ['yogur', 'yogurt', 'yogur griego', 'skyr', 'parfait'],
  cottage_cheese: ['queso cottage', 'requeson'],
  tofu: ['tofu', 'tempeh', 'edamame'],
  beans: ['frijol', 'frijoles', 'lenteja', 'lentejas', 'garbanzo', 'garbanzos', 'hummus', 'habas', 'alubias'],
  protein_shake: ['batido', 'licuado', 'licuado de proteina', 'batido de proteina', 'malteada de proteina', 'barra de proteina', 'smoothie'],
};

export const STYLE_WORDS_ES: Readonly<Record<StyleKey, readonly string[]>> = {
  mexican: [
    'burrito', 'taco', 'tacos', 'quesadilla', 'enchilada', 'enchiladas', 'fajita', 'fajitas', 'nachos', 'salsa', 'mexicano', 'mexicana', 'chilaquiles', 'tamal',
    'tamales', 'pozole', 'tostada', 'tostadas', 'sope', 'sopes', 'torta', 'molletes', 'enfrijoladas', 'mole', 'elote', 'esquites', 'birria', 'rancheros',
  ],
  asian: [
    'teriyaki', 'salteado', 'sushi', 'ramen', 'arroz frito', 'curry', 'pad thai', 'poke', 'tailandes', 'tailandesa', 'coreano', 'coreana', 'bibimbap', 'pho',
    'dumplings', 'gyozas', 'chino', 'china', 'japones', 'japonesa',
  ],
  italian: ['pasta', 'pizza', 'bolonesa', 'lasana', 'espagueti', 'risotto', 'pesto', 'parmesano', 'italiano', 'italiana', 'pan plano'],
  mediterranean: ['ensalada griega', 'pollo griego', 'gyro', 'falafel', 'hummus', 'mediterraneo', 'mediterranea', 'shawarma', 'tzatziki', 'pan pita'],
  american: ['hamburguesa', 'sandwich', 'wrap', 'bbq', 'macarrones con queso', 'hot dog', 'perro caliente', 'papas fritas', 'alitas'],
  breakfast: ['avena', 'panqueque', 'panqueques', 'hot cakes', 'waffle', 'waffles', 'pan tostado', 'cereal', 'granola', 'bagel', 'omelet', 'huevos revueltos', 'desayuno'],
  bowls: ['tazon', 'bowl'],
  salads: ['ensalada'],
  smoothies: ['smoothie', 'licuado', 'batido'],
};

// ---- Shopping aisles

/**
 * Spanish names put the thing first ("pechuga de pollo", "caldo de pollo"),
 * so a Spanish line's first aisle word wins. Write each word singular ("fruto
 * rojo"); plurals are read back to it.
 */
export const AISLE_WORDS_ES: Readonly<Record<Exclude<Aisle, 'other'>, readonly string[]>> = {
  produce: [
    'manzana', 'arugula', 'rucula', 'esparrago', 'aguacate', 'platano', 'albahaca', 'pimiento', 'pimiento morron', 'fruto rojo', 'zarzamora', 'mora', 'arandano',
    'brocoli', 'col de bruselas', 'col', 'repollo', 'zanahoria', 'coliflor', 'apio', 'cereza', 'tomate cherry', 'cilantro', 'elote', 'pepino', 'eneldo', 'berenjena',
    'fruta', 'ajo', 'jengibre', 'uva', 'ejote', 'cebollin', 'cebolla', 'cebolla morada', 'chile', 'jalapeno', 'kale', 'col rizada', 'kiwi', 'poro', 'limon',
    'lechuga', 'mango', 'melon', 'menta', 'hierbabuena', 'champinon', 'hongo', 'naranja', 'perejil', 'durazno', 'pera', 'pina', 'ciruela', 'papa', 'frambuesa',
    'ensalada', 'mezcla para ensalada', 'espinaca', 'calabaza', 'calabacita', 'fresa', 'camote', 'tomillo', 'tomate', 'jitomate', 'tomatillo', 'verdura', 'vegetal',
    'sandia', 'romero', 'betabel', 'rabano', 'chicharo', 'hoja verde', 'nopal', 'chayote', 'papaya', 'toronja', 'mandarina', 'hierba fresca', 'germinado',
  ],
  protein: [
    'tocino', 'res', 'carne', 'carne de res', 'carne molida', 'pollo', 'pechuga', 'muslo', 'bacalao', 'pescado', 'jamon', 'cordero', 'cerdo', 'puerco', 'camaron',
    'salmon', 'salchicha', 'seitan', 'bistec', 'arrachera', 'filete', 'tempeh', 'tilapia', 'tofu', 'atun', 'pavo', 'carne seca', 'chorizo', 'sardina',
  ],
  dairy: [
    'mantequilla', 'queso', 'queso cottage', 'requeson', 'crema', 'queso crema', 'huevo', 'clara', 'clara de huevo', 'yogur', 'yogurt', 'leche', 'mozzarella',
    'parmesano', 'ricotta', 'skyr', 'crema agria', 'kefir', 'feta', 'cheddar',
  ],
  grains: [
    'bagel', 'pan', 'bolillo', 'cereal', 'cuscus', 'galleta', 'galleta salada', 'pan plano', 'granola', 'naan', 'fideo', 'avena', 'pasta', 'pan pita', 'quinoa',
    'arroz', 'galleta de arroz', 'tortilla', 'wrap', 'espagueti', 'penne', 'macarron', 'cebada', 'pan tostado', 'pan integral', 'pan de caja', 'tostada', 'panko', 'totopo',
  ],
  frozen: ['helado', 'paleta', 'edamame'],
  pantry: [
    'almendra', 'crema de almendra', 'polvo para hornear', 'bicarbonato', 'frijol', 'frijol negro', 'pimienta', 'pimienta negra', 'caldo', 'consome', 'chia',
    'semilla', 'garbanzo', 'chile en hojuela', 'chile en polvo', 'chocolate', 'chispa de chocolate', 'canela', 'cacao', 'cacao en polvo', 'leche de coco', 'comino',
    'linaza', 'harina', 'fecula de maiz', 'miel', 'salsa picante', 'mermelada', 'catsup', 'lenteja', 'jarabe de maple', 'mayonesa', 'mostaza', 'nuez', 'aceite',
    'aceite de oliva', 'oregano', 'pimenton', 'paprika', 'cacahuate', 'mani', 'crema de cacahuate', 'mantequilla de mani', 'pesto', 'proteina en polvo',
    'proteina', 'whey', 'salsa', 'sal', 'ajonjoli', 'salsa de soya', 'especia', 'sriracha', 'azucar', 'jarabe', 'tahini', 'teriyaki', 'vainilla', 'vinagre',
    'pasa', 'pasita', 'sazonador', 'ajo en polvo', 'cebolla en polvo', 'pure de tomate', 'pasta de tomate', 'salsa de tomate', 'tomate triturado', 'marinara',
    'coco', 'aderezo', 'hummus', 'levadura nutricional', 'pepinillo', 'aceituna', 'alcaparra', 'cafe', 'te', 'curry en polvo',
  ],
};

/** Words that mark a Spanish shopping line as frozen. */
export const FROZEN_WORDS_ES: readonly string[] = ['congelado', 'congelada', 'congelados', 'congeladas'];

// ---- Cart Run searches

/** Amounts a Spanish line starts with ("2 tazas de", "1 lata de"). */
export const UNITS_ES: readonly string[] = (
  'taza tazas cda cdas cdta cdtas cucharada cucharadas cucharadita cucharaditas onza onzas libra libras gramo gramos gr kilo kilos kilogramo kilogramos ' +
  'litro litros mililitro mililitros lata latas frasco frascos paquete paquetes bolsa bolsas caja cajas manojo manojos diente dientes rebanada rebanadas ' +
  'pieza piezas pizca pizcas punado punados medida medidas tallo tallos filete filetes ramita ramitas envase envases botella botellas docena unidad unidades ' +
  'porcion porciones bloque bloques rodaja rodajas chorrito pinta pintas'
).split(' ');

/** Words that say how much or how it's cut ("picado", "en tiras"), never what to buy. */
export const FILLER_ES: readonly string[] = (
  'fresco fresca frescos frescas grande grandes chico chica chicos chicas mediano mediana medianos medianas picado picada picados picadas ' +
  'rebanado rebanados rallado rallada rallados ralladas cocido cocida cocidos cocidas crudo cruda crudos crudas pelado pelada pelados peladas ' +
  'maduro madura maduros maduras opcional escurrido escurrida escurridos escurridas enjuagado enjuagada enjuagados enjuagadas magro magra ' +
  'finamente aprox aproximadamente derretido derretida suavizado suavizada cubos tiras mitades bastones rodajas trozos gusto seco seca secos secas'
).split(' ');

/** Small words that only lead into the food ("de", "una"), dropped at either end of a search. */
export const LEAD_ES: readonly string[] = 'de del al la el los las un una unos unas en con para y o'.split(' ');

// ---- Protein per dollar

/** Spanish names for each food on the shelf and in the pantry, by its key. */
export const VALUE_WORDS_ES: Readonly<Record<string, readonly string[]>> = {
  split_peas: ['chicharos secos', 'arvejas partidas'],
  wheat_gluten: ['gluten de trigo'],
  lentils: ['lentejas', 'lenteja', 'lentejas secas', 'lentejas rojas'],
  dried_beans: ['frijoles secos', 'frijol seco'],
  peanuts: ['cacahuates', 'cacahuate', 'mani'],
  peanut_butter: ['crema de cacahuate', 'mantequilla de mani', 'mantequilla de cacahuate'],
  oats: ['avena', 'avena en hojuelas', 'hojuelas de avena'],
  milk: ['leche', 'leche descremada', 'leche entera', 'leche light', 'leche semidescremada'],
  pork_loin: ['lomo de cerdo', 'chuleta de cerdo', 'chuletas de cerdo', 'cerdo', 'puerco'],
  chicken_breast: ['pechuga de pollo', 'pechugas de pollo', 'pollo', 'tiras de pollo', 'pechuga'],
  chicken_thighs: ['muslo de pollo', 'muslos de pollo', 'muslos'],
  egg_whites: ['claras de huevo', 'clara de huevo', 'claras'],
  eggs: ['huevo', 'huevos', 'huevos duros', 'huevo duro', 'huevos cocidos'],
  whey: ['proteina whey', 'whey', 'proteina en polvo'],
  canned_beans: ['frijoles negros', 'frijoles pintos', 'frijoles blancos', 'frijoles rojos', 'frijoles de lata', 'frijoles refritos', 'frijoles', 'frijol'],
  cottage_cheese: ['queso cottage', 'requeson'],
  chickpeas: ['garbanzos', 'garbanzo'],
  tofu: ['tofu firme', 'tofu extra firme', 'tofu sedoso'],
  canned_salmon: ['salmon de lata', 'salmon en lata', 'salmon enlatado'],
  pea_protein: ['proteina de chicharo', 'proteina vegetal', 'proteina vegana'],
  canned_tuna: ['atun', 'atun de lata', 'atun en lata'],
  soy_milk: ['leche de soya', 'leche de soja'],
  greek_yogurt: ['aderezo ranch de yogur griego', 'yogur griego', 'yogurt griego', 'yogur', 'yogurt', 'yogur natural'],
  cheddar: ['queso cheddar', 'queso rallado', 'queso', 'queso mozzarella', 'queso oaxaca', 'queso panela', 'queso fresco', 'queso manchego', 'queso suizo'],
  ground_turkey: ['carne molida de pavo', 'pavo molido', 'pavo'],
  string_cheese: ['queso de hebra', 'palitos de queso', 'palito de queso'],
  edamame: ['edamame sin vaina'],
  ground_beef: ['carne molida de res', 'carne molida', 'res molida', 'res', 'carne de res'],
  sardines: ['sardinas', 'sardina'],
  shrimp: ['camaron', 'camarones'],
  deli_turkey: ['pechuga de pavo', 'jamon de pavo', 'pavo rebanado', 'carnes frias'],
  salmon: ['salmon', 'filete de salmon', 'filetes de salmon'],
  lentils_cooked: ['lentejas cocidas'],
  beans_cooked: ['frijoles cocidos', 'frijoles negros cocidos'],
  chicken_cooked: ['pollo cocido', 'pechuga de pollo cocida', 'pechuga cocida', 'pollo a la parrilla', 'pollo asado', 'pollo rostizado', 'pollo deshebrado', 'pechuga asada', 'pollo en tiras'],
  white_fish: ['pescado blanco', 'bacalao', 'filete de pescado', 'filetes de pescado', 'pescado', 'merluza', 'robalo'],
  steak: ['bistec', 'arrachera', 'filete de res', 'cordero', 'fajitas de res', 'carne asada', 'tiras de res'],
  smoked_salmon: ['salmon ahumado'],
  turkey_sausage: ['salchicha', 'salchichas', 'salchicha de pavo', 'salchicha de pollo', 'chorizo'],
  bacon: ['tocino', 'tocino de pavo'],
  ham: ['jamon', 'jamon rebanado'],
  feta: ['queso feta'],
  parmesan: ['parmesano', 'queso parmesano'],
  cream_cheese: ['queso crema'],
  ricotta: ['queso ricotta'],
  almond_milk: ['leche de almendra', 'leche de almendras', 'leche de avena', 'leche de coco'],
  nutritional_yeast: ['levadura nutricional'],
  chia: ['semillas de chia'],
  seeds: ['semillas de canamo', 'semillas de calabaza', 'pepitas', 'semillas de girasol', 'linaza', 'linaza molida', 'ajonjoli', 'semillas de ajonjoli'],
  nuts: ['almendras', 'nueces', 'nuez', 'nueces de la india', 'nuez pecana', 'pistaches', 'frutos secos', 'crema de almendra'],
  rice: ['arroz', 'arroz cocido', 'arroz integral', 'arroz blanco', 'arroz jazmin', 'arroz basmati'],
  quinoa: ['quinoa cocida'],
  pasta: ['espagueti', 'macarrones', 'pasta integral', 'fideos'],
  pasta_cooked: ['pasta cocida'],
  rice_noodles: ['fideos de arroz', 'fideos soba', 'fideos udon', 'fideos ramen'],
  bread: ['pan', 'pan tostado', 'pan integral', 'pan de caja', 'bolillo', 'muffin ingles'],
  tortilla: ['tortilla de harina', 'tortillas de harina', 'tortilla integral', 'tortillas integrales'],
  corn_tortilla: ['tortilla de maiz', 'tortillas de maiz', 'tostada', 'conchas para taco', 'totopos'],
  pita: ['pan pita', 'pan plano'],
  bagel_thin: ['bagel delgado', 'bagels delgados'],
  bagel: ['pan de hamburguesa', 'pan para hamburguesa', 'pan integral para hamburguesa', 'bollo', 'bollos'],
  potato: ['papa', 'papas', 'camote', 'camotes'],
  crackers: ['galletas saladas', 'galletas de arroz', 'galleta de arroz'],
  berries: ['frutos rojos', 'frutos rojos congelados', 'arandanos', 'fresas', 'frambuesas', 'moras', 'zarzamoras'],
  banana: ['platano', 'platanos'],
  apple: ['manzana', 'manzanas', 'pera', 'peras', 'durazno', 'naranja', 'naranjas'],
  mango: ['mango congelado', 'pina', 'uvas', 'cerezas'],
  spinach: ['espinaca', 'espinacas', 'espinaca baby', 'col rizada'],
  greens: ['mezcla de hojas verdes', 'hojas verdes', 'lechuga romana', 'mezcla de lechugas'],
  lettuce: ['lechuga', 'lechuga picada'],
  broccoli: ['brocoli', 'coliflor', 'ejotes', 'esparragos', 'coles de bruselas'],
  mixed_veg: ['verduras mixtas', 'verduras congeladas', 'verduras', 'verduras mixtas para saltear', 'chicharos', 'elote', 'maiz'],
  slaw: ['mezcla para ensalada de col', 'col rallada', 'col', 'repollo', 'verduras ralladas'],
  cucumber: ['pepino', 'pepinos', 'calabacita', 'calabacitas'],
  cherry_tomatoes: ['tomates cherry', 'tomate cherry'],
  tomato: ['tomate', 'tomates', 'jitomate', 'jitomates', 'tomate picado'],
  canned_tomatoes: ['tomate triturado', 'tomates de lata', 'pure de tomate', 'salsa de tomate'],
  marinara: ['salsa marinara', 'salsa para pasta', 'salsa para pizza'],
  onion: ['cebolla', 'cebollas', 'cebolla morada', 'cebollin', 'cebolla verde', 'chalota'],
  pepper_veg: ['pimiento', 'pimientos', 'pimiento morron', 'pimientos morrones', 'chile jalapeno', 'jalapeno', 'jalapenos'],
  mushrooms: ['champinones', 'champinon', 'hongos'],
  carrot: ['zanahoria', 'zanahorias', 'apio', 'rabanos'],
  avocado: ['aguacate', 'aguacates'],
  lemon: ['limon', 'limones', 'limon amarillo', 'limon verde'],
  garlic: ['ajo', 'ajo picado'],
  ginger: ['jengibre', 'jengibre rallado', 'jengibre fresco'],
  herbs: ['perejil', 'albahaca', 'eneldo', 'menta', 'hierbas frescas'],
  salsa: ['pico', 'salsa picante', 'salsa bufalo', 'salsa verde'],
  oil: ['aceite de oliva', 'aceite', 'aceite de ajonjoli', 'aceite de aguacate', 'mantequilla', 'aceite en aerosol'],
  soy_sauce: ['salsa de soya', 'salsa inglesa', 'salsa de pescado'],
  mayo: ['mayonesa', 'mayonesa light'],
  dressing: ['vinagreta', 'aderezo', 'aderezo ranch', 'vinagre', 'vinagre balsamico', 'salsa teriyaki', 'salsa bbq'],
  mustard: ['mostaza', 'catsup', 'alcaparras', 'pepinillos', 'aceitunas'],
  sweet: ['miel', 'jarabe de maple', 'mermelada', 'azucar', 'azucar morena', 'chispas de chocolate', 'cacao en polvo', 'cacao', 'azucar glas'],
  broth: ['caldo', 'caldo de pollo', 'caldo de verduras', 'consome'],
  flour: ['harina', 'harina con polvo para hornear', 'harina leudante', 'harina integral', 'harina de almendra', 'fecula de maiz', 'pan molido'],
  coconut: ['coco rallado', 'hojuelas de coco'],
  spice: [
    'sal', 'sal de mar', 'sal en hojuelas', 'pimienta', 'pimienta negra', 'ajo en polvo', 'cebolla en polvo', 'chile en polvo', 'comino', 'curcuma', 'pimenton',
    'canela', 'oregano', 'sazonador', 'sazonador para tacos', 'chile en hojuelas', 'curry en polvo', 'tomillo', 'romero', 'vainilla', 'extracto de vainilla',
    'polvo para hornear', 'bicarbonato', 'especias', 'jugo de limon', 'mostaza en polvo',
  ],
  free: ['agua', 'hielo', 'agua caliente', 'agua fria'],
};

/** Spanish amounts and units for reading a line. */
export const VALUE_NUMBERS_ES: Readonly<Record<string, number>> = { un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, medio: 0.5, media: 0.5, docena: 12 };
