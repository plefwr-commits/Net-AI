// Better help 3: "Is it safe to eat?" A list of foods people ask about, with a
// plain answer while pregnant and while breastfeeding. It's checked by hand
// against US advice: foodsafety.gov, the FDA and the CDC for germs, the FDA and
// EPA for fish, ACOG and the March of Dimes for caffeine, and the CDC and
// health.gov for breastfeeding. The words are in copy/safeFoodCopy.ts.
//
// It never guesses: a food that isn't here gets the few rules that hold for any
// food, and the advice to ask. When someone names two foods ("salmon sushi"), the
// more careful answer comes first. Pure, so it works offline. Nothing typed is sent.

export const SAFE_GROUPS = ['fish', 'meat', 'dairy', 'plants', 'drinks', 'more'] as const;
export type SafeGroup = (typeof SAFE_GROUPS)[number];

/**
 * `yes`: good to have. `care`: fine when it's cooked, washed or pasteurized the
 * way the line says. `hot`: only when it's steaming hot. `little`: fine up to an
 * amount. `ask`: a question for the doctor. `no`: leave it out for now.
 */
export const VERDICTS = ['yes', 'care', 'hot', 'little', 'ask', 'no'] as const;
export type Verdict = (typeof VERDICTS)[number];

export const EATING_FOR = ['pregnant', 'feeding'] as const;
export type EatingFor = (typeof EATING_FOR)[number];

interface FoodRule {
  key: string;
  group: SafeGroup;
  pregnant: Verdict;
  feeding: Verdict;
  /** What to do about having had some already: germs to watch for, or a word with the doctor. */
  had?: 'germs' | 'tell';
  /** Other names people type, English then Spanish, in small letters without accents. */
  words: readonly string[];
}

const RULES = [
  // ---- Fish and seafood
  { key: 'rawFish', group: 'fish', pregnant: 'no', feeding: 'care', had: 'germs', words: ['sushi', 'sashimi', 'nigiri', 'poke', 'poke bowl', 'raw fish', 'raw salmon', 'raw tuna', 'tuna roll', 'salmon roll', 'tuna tartare', 'pescado crudo', 'salmon crudo', 'atun crudo', 'raw sushi', 'hamachi', 'spicy tuna roll', 'caviar', 'fish roe', 'salmon roe', 'roe', 'ikura', 'tobiko', 'masago', 'huevas', 'fish crudo', 'fish eggs', 'seared tuna', 'seared ahi', 'tataki', 'atun sellado', 'tiradito'] },
  { key: 'cookedSushi', group: 'fish', pregnant: 'yes', feeding: 'yes', words: ['california roll', 'veggie roll', 'vegetable sushi', 'avocado roll', 'cucumber roll', 'cooked sushi', 'shrimp tempura roll', 'eel roll', 'rollo california', 'sushi cocido', 'sushi de verduras', 'imitation crab', 'surimi', 'shrimp tempura', 'vegan sushi', 'vegetarian sushi'] },
  { key: 'salmon', group: 'fish', pregnant: 'yes', feeding: 'yes', words: ['salmon', 'cooked salmon', 'grilled salmon', 'canned salmon', 'salmon cocido', 'salmon burger'] },
  { key: 'whiteFish', group: 'fish', pregnant: 'yes', feeding: 'yes', words: ['fish', 'cod', 'tilapia', 'catfish', 'pollock', 'haddock', 'flounder', 'sole', 'trout', 'fish sticks', 'fish tacos', 'sardines', 'anchovies', 'pescado', 'bacalao', 'trucha', 'lenguado', 'bagre', 'sardinas', 'anchoas', 'anchovy', 'perch', 'herring', 'whiting', 'fish and chips', 'fish sandwich', 'sardina', 'anchoa', 'arenque', 'mojarra', 'pescado frito', 'tacos de pescado', 'filete de pescado', 'atlantic mackerel', 'whitefish', 'hake', 'mullet', 'smelt', 'croaker', 'merluza', 'caballa del atlantico'] },
  { key: 'lightTuna', group: 'fish', pregnant: 'yes', feeding: 'yes', words: ['tuna', 'canned tuna', 'light tuna', 'tuna sandwich', 'tuna salad', 'skipjack', 'atun', 'atun en lata', 'atun claro', 'tuna melt', 'ensalada de atun'] },
  { key: 'whiteTuna', group: 'fish', pregnant: 'little', feeding: 'little', words: ['albacore tuna', 'white tuna', 'yellowfin tuna', 'ahi tuna', 'tuna steak', 'atun blanco', 'albacora', 'atun aleta amarilla', 'ahi', 'fresh tuna', 'grilled tuna', 'albacore', 'atun fresco', 'filete de atun'] },
  { key: 'onceAWeekFish', group: 'fish', pregnant: 'little', feeding: 'little', words: ['halibut', 'mahi mahi', 'snapper', 'grouper', 'huachinango', 'pargo', 'mero', 'dorado', 'fletan', 'sea bass', 'chilean sea bass', 'striped bass', 'monkfish', 'bluefish', 'rockfish', 'black cod', 'sablefish', 'carp', 'robalo', 'corvina', 'spanish mackerel', 'mahi'] },
  { key: 'mercuryFish', group: 'fish', pregnant: 'no', feeding: 'no', had: 'tell', words: ['shark', 'swordfish', 'king mackerel', 'marlin', 'orange roughy', 'bigeye tuna', 'tilefish', 'tiburon', 'pez espada', 'caballa gigante', 'macarela rey', 'atun ojo grande', 'patudo', 'mackerel', 'macarela', 'caballa', 'kingfish', 'bluefin tuna', 'bluefin', 'bigeye', 'atun rojo', 'big fish'] },
  { key: 'shrimp', group: 'fish', pregnant: 'yes', feeding: 'yes', words: ['shrimp', 'prawns', 'crab', 'lobster', 'scallops', 'clams', 'mussels', 'crawfish', 'shellfish', 'seafood', 'cooked oysters', 'camaron', 'camarones', 'cangrejo', 'jaiba', 'langosta', 'almejas', 'mejillones', 'mariscos', 'shrimp cocktail', 'crab cakes', 'lobster roll', 'clam chowder', 'squid', 'calamari', 'octopus', 'coctel de camaron', 'calamar', 'calamares', 'pulpo'] },
  { key: 'rawShellfish', group: 'fish', pregnant: 'no', feeding: 'care', had: 'germs', words: ['oysters', 'raw oysters', 'raw clams', 'ceviche', 'aguachile', 'shrimp ceviche', 'fish ceviche', 'ostras', 'ostiones', 'almejas crudas', 'ceviche de camaron', 'ceviche de pescado', 'raw shrimp', 'raw scallops', 'raw crab', 'camaron crudo', 'camarones crudos', 'mariscos crudos'] },
  { key: 'smokedFish', group: 'fish', pregnant: 'hot', feeding: 'yes', had: 'germs', words: ['smoked salmon', 'lox', 'smoked fish', 'smoked trout', 'bagel and lox', 'nova', 'salmon ahumado', 'pescado ahumado', 'trucha ahumada', 'gravlax', 'cured salmon', 'cured fish', 'smoked whitefish', 'salmon curado'] },
  // ---- Meat
  { key: 'deliMeat', group: 'meat', pregnant: 'hot', feeding: 'yes', had: 'germs', words: ['deli meat', 'lunch meat', 'cold cuts', 'sliced turkey', 'deli turkey', 'turkey sandwich', 'ham', 'ham sandwich', 'roast beef sandwich', 'bologna', 'sub', 'sub sandwich', 'italian sub', 'embutidos', 'carnes frias', 'jamon', 'pavo en rebanadas', 'mortadela', 'sandwich de jamon', 'sandwich de pavo', 'roast beef', 'corned beef', 'pastrami', 'turkey slices', 'blt', 'club sandwich', 'banh mi', 'torta de jamon', 'pechuga de pavo', 'jamon de pavo', 'smoked turkey', 'turkey wrap', 'ham wrap', 'italian wrap', 'turkey sub', 'torta de pavo'] },
  { key: 'hotDog', group: 'meat', pregnant: 'hot', feeding: 'yes', had: 'germs', words: ['hot dog', 'hot dogs', 'frankfurter', 'bratwurst', 'salchicha', 'perro caliente', 'jocho', 'corn dog', 'spam', 'vienna sausage', 'canned meat', 'salchichas', 'smoked sausage'] },
  { key: 'salami', group: 'meat', pregnant: 'hot', feeding: 'yes', had: 'germs', words: ['salami', 'pepperoni', 'prosciutto', 'dry sausage', 'charcuterie', 'serrano ham', 'dry chorizo', 'peperoni', 'jamon serrano', 'chorizo seco', 'tabla de quesos y embutidos', 'jerky', 'beef jerky', 'soppressata', 'salchichon', 'carne seca', 'cecina', 'machaca', 'summer sausage', 'cured meat', 'dried meat', 'carnes curadas'] },
  { key: 'beef', group: 'meat', pregnant: 'care', feeding: 'yes', words: ['beef', 'steak', 'burger', 'hamburger', 'cheeseburger', 'meatballs', 'ground beef', 'meat', 'lamb', 'carne', 'bistec', 'hamburguesa', 'albondigas', 'carne molida', 'carne asada', 'cordero', 'brisket', 'meatloaf', 'veal', 'goat', 'bison', 'gyro', 'kebab', 'shawarma', 'bulgogi', 'korean bbq', 'res', 'carne de res', 'ternera', 'chivo', 'cabrito', 'borrego', 'barbacoa', 'birria', 'lengua', 'tripas', 'picadillo', 'tacos de carne', 'venison', 'deer', 'elk', 'venado', 'bbq', 'barbecue'] },
  { key: 'rareMeat', group: 'meat', pregnant: 'no', feeding: 'care', had: 'germs', words: ['rare steak', 'medium rare steak', 'rare beef', 'medium rare', 'pink burger', 'rare burger', 'carpaccio', 'steak tartare', 'beef tartare', 'rare beef pho', 'raw meat', 'carne cruda', 'termino medio', 'carne poco hecha', 'carne tartara', 'raw beef', 'raw chicken', 'undercooked meat', 'undercooked chicken', 'pollo crudo', 'carne a medio cocer', 'pink chicken', 'pink pork', 'tartare'] },
  { key: 'chicken', group: 'meat', pregnant: 'yes', feeding: 'yes', words: ['chicken', 'turkey', 'fried chicken', 'chicken nuggets', 'chicken wings', 'rotisserie chicken', 'pollo', 'pavo', 'pollo frito', 'alitas', 'pollo rostizado', 'chicken sandwich', 'chicken tenders', 'chicken breast', 'roast turkey', 'duck', 'pechuga de pollo', 'pato', 'nuggets de pollo', 'general tso', 'chicken wrap', 'rotisserie'] },
  { key: 'pork', group: 'meat', pregnant: 'yes', feeding: 'yes', words: ['pork', 'bacon', 'sausage', 'pork chops', 'carnitas', 'ribs', 'fresh chorizo', 'cerdo', 'puerco', 'tocino', 'costillas', 'chuletas', 'chorizo', 'ham hock', 'pulled pork', 'pork belly', 'breakfast sausage', 'blood sausage', 'black pudding', 'al pastor', 'chicharron', 'longaniza', 'morcilla', 'moronga', 'lechon', 'pernil', 'lomo de cerdo'] },
  { key: 'liver', group: 'meat', pregnant: 'no', feeding: 'little', had: 'tell', words: ['liver', 'beef liver', 'chicken liver', 'cod liver oil', 'liverwurst', 'higado', 'higaditos', 'aceite de higado de bacalao'] },
  { key: 'pate', group: 'meat', pregnant: 'no', feeding: 'yes', had: 'germs', words: ['pate', 'meat spread', 'foie gras', 'pate de higado'] },
  { key: 'deliSalad', group: 'meat', pregnant: 'care', feeding: 'yes', had: 'germs', words: ['chicken salad', 'egg salad', 'potato salad', 'coleslaw', 'seafood salad', 'ham salad', 'pasta salad', 'deli salad', 'ensalada de pollo', 'ensalada de papa', 'ensalada de huevo', 'ensalada de col', 'salad bar', 'macaroni salad', 'premade salad', 'ensalada rusa', 'ensalada preparada'] },
  // ---- Milk, cheese and eggs
  { key: 'cheese', group: 'dairy', pregnant: 'care', feeding: 'yes', words: ['cheese', 'queso', 'cheese plate', 'cheese board', 'tabla de quesos'] },
  { key: 'milk', group: 'dairy', pregnant: 'yes', feeding: 'yes', words: ['milk', 'yogurt', 'greek yogurt', 'kefir', 'butter', 'sour cream', 'leche', 'yogur', 'mantequilla', 'crema', 'cream', 'heavy cream', 'whipped cream', 'half and half', 'coffee creamer', 'chocolate milk', 'almond milk', 'oat milk', 'soy milk', 'tzatziki', 'nata', 'crema mexicana', 'crema batida', 'leche de almendra', 'leche de avena', 'leche de soya', 'leche condensada', 'leche evaporada', 'horchata', 'atole', 'goat milk', 'leche de cabra', 'crema agria'] },
  { key: 'rawMilk', group: 'dairy', pregnant: 'no', feeding: 'care', had: 'germs', words: ['raw milk', 'unpasteurized milk', 'raw milk cheese', 'unpasteurized cheese', 'leche cruda', 'leche bronca', 'leche sin pasteurizar', 'queso sin pasteurizar'] },
  { key: 'hardCheese', group: 'dairy', pregnant: 'yes', feeding: 'yes', words: ['hard cheese', 'cheddar cheese', 'parmesan cheese', 'swiss cheese', 'string cheese', 'american cheese', 'grilled cheese', 'mac and cheese', 'queso duro', 'queso cheddar', 'queso parmesano', 'queso suizo', 'macarrones con queso', 'cheddar', 'parmesan', 'provolone', 'gouda', 'colby jack', 'monterey jack', 'pepper jack', 'cheese sauce', 'nacho cheese', 'queso dip', 'cheese dip', 'cheese crackers', 'queso amarillo', 'queso manchego', 'queso gouda', 'velveeta', 'laughing cow', 'processed cheese', 'cheese slices', 'gruyere', 'manchego', 'asiago', 'pecorino', 'queso procesado'] },
  { key: 'softCheese', group: 'dairy', pregnant: 'care', feeding: 'yes', had: 'germs', words: ['soft cheese', 'feta cheese', 'mozzarella cheese', 'cream cheese', 'cottage cheese', 'cheesecake', 'queso blando', 'queso feta', 'queso mozzarella', 'queso crema', 'queso cottage', 'pastel de queso', 'feta', 'mozzarella', 'ricotta', 'goat cheese', 'halloumi', 'paneer', 'burrata', 'oaxaca cheese', 'queso oaxaca', 'quesillo', 'queso asadero', 'queso de cabra', 'ricota', 'cannoli', 'mascarpone'] },
  { key: 'brie', group: 'dairy', pregnant: 'care', feeding: 'yes', had: 'germs', words: ['brie cheese', 'camembert cheese', 'blue cheese', 'roquefort', 'gorgonzola', 'queso brie', 'queso camembert', 'queso azul', 'brie', 'camembert'] },
  { key: 'quesoFresco', group: 'dairy', pregnant: 'hot', feeding: 'yes', had: 'germs', words: ['queso fresco', 'queso blanco', 'requeson', 'queso panela', 'panela cheese', 'fresh mexican cheese', 'queso ranchero', 'cuajada', 'cotija', 'cotija cheese', 'queso cotija', 'street corn', 'esquites', 'elote preparado', 'elote con queso', 'fresh cheese'] },
  { key: 'eggs', group: 'dairy', pregnant: 'yes', feeding: 'yes', words: ['eggs', 'egg', 'scrambled eggs', 'hard boiled eggs', 'omelet', 'huevo', 'huevos', 'huevos revueltos', 'huevo duro', 'huevo cocido', 'omelette', 'fried egg', 'deviled eggs', 'egg whites', 'quiche', 'frittata', 'egg sandwich', 'huevo frito', 'claras de huevo', 'tortilla de huevo', 'tortilla espanola'] },
  { key: 'runnyEggs', group: 'dairy', pregnant: 'no', feeding: 'care', had: 'germs', words: ['runny eggs', 'soft boiled eggs', 'poached eggs', 'sunny side up eggs', 'over easy eggs', 'raw eggs', 'eggs benedict', 'huevos tibios', 'huevos estrellados', 'huevos pochados', 'yema liquida', 'huevo crudo', 'raw egg', 'soft egg', 'jammy egg', 'ramen egg', 'poached egg', 'huevo tierno', 'huevo pasado por agua', 'runny yolk', 'soft yolk', 'over medium eggs', 'huevo con yema liquida', 'huevos rancheros', 'huevos benedictinos'] },
  { key: 'rawEggFoods', group: 'dairy', pregnant: 'care', feeding: 'care', had: 'germs', words: ['caesar dressing', 'caesar salad', 'homemade mayo', 'mayonnaise', 'mayo', 'aioli', 'hollandaise', 'eggnog', 'tiramisu', 'mousse', 'aderezo cesar', 'ensalada cesar', 'mayonesa', 'mayonesa casera', 'ponche de huevo', 'rompope', 'egg nog', 'ranch', 'ranch dressing', 'salad dressing', 'carbonara', 'chocolate mousse', 'meringue', 'aderezo', 'aderezo ranch'] },
  // ---- Fruit, vegetables, beans, bread
  { key: 'produce', group: 'plants', pregnant: 'yes', feeding: 'yes', words: ['fruit', 'vegetables', 'salad', 'lettuce', 'spinach', 'berries', 'strawberries', 'grapes', 'apple', 'banana', 'orange', 'mango', 'pineapple', 'avocado', 'guacamole', 'salsa', 'tomato', 'carrots', 'broccoli', 'fruta', 'verduras', 'ensalada', 'lechuga', 'espinaca', 'fresas', 'uvas', 'manzana', 'platano', 'naranja', 'pina', 'aguacate', 'jitomate', 'zanahoria', 'brocoli', 'brussels sprouts', 'blueberries', 'raspberries', 'blackberries', 'cherries', 'peach', 'pear', 'plum', 'kiwi', 'lemon', 'lime', 'grapefruit', 'dates', 'figs', 'raisins', 'dried fruit', 'pomegranate', 'coconut', 'fruit cocktail', 'kale', 'cabbage', 'onion', 'mushrooms', 'oyster mushrooms', 'corn', 'peas', 'green beans', 'asparagus', 'zucchini', 'cauliflower', 'eggplant', 'celery', 'beets', 'sweet potato', 'squash', 'pumpkin', 'peppers', 'bell pepper', 'cucumber', 'coles de bruselas', 'durazno', 'cereza', 'pera', 'ciruela', 'limon', 'toronja', 'datiles', 'higos', 'pasas', 'granada', 'coco', 'guayaba', 'maracuya', 'repollo', 'cebolla', 'champinones', 'hongos', 'elote', 'maiz', 'chicharos', 'ejotes', 'esparragos', 'calabacita', 'coliflor', 'berenjena', 'apio', 'betabel', 'camote', 'calabaza', 'nopales', 'chayote', 'jicama', 'pepino', 'pimiento', 'veggies', 'pico de gallo', 'nectarine', 'apricot', 'cranberries', 'artichoke', 'okra', 'radish', 'turnip', 'arugula', 'leek', 'chard', 'tomatillo', 'tomate', 'mandarina', 'tangerine', 'frambuesas', 'moras', 'arandanos', 'tejocote', 'prickly pear', 'rabano', 'poro', 'acelga', 'alcachofa', 'chabacano', 'onion rings', 'dragon fruit', 'pitaya', 'lychee', 'passion fruit', 'persimmon', 'salsa verde', 'platanos fritos', 'sun dried tomatoes', 'bagged salad', 'greens', 'leafy greens', 'collard greens', 'collards', 'bok choy', 'pak choi', 'watercress', 'fennel', 'parsnip', 'plantain', 'bamboo shoots', 'jackfruit', 'guava', 'scallions', 'green onions', 'spring onions', 'red onion', 'tomato sauce', 'coleslaw mix', 'slaw mix', 'romaine', 'cherry tomatoes', 'hojas verdes', 'col', 'col rizada', 'berza', 'col berza', 'berros', 'hinojo', 'platano macho', 'platano verde', 'platano maduro', 'brotes de bambu', 'jaca', 'yaca', 'cebollin', 'cebollines', 'cebolla morada', 'frutos rojos', 'limon verde', 'limon amarillo', 'salsa de tomate', 'butter lettuce', 'butternut squash', 'chirivia', 'nabo', 'zarzamoras', 'caqui', 'lichi'] },
  { key: 'melon', group: 'plants', pregnant: 'care', feeding: 'yes', had: 'germs', words: ['melon', 'watermelon', 'cantaloupe', 'honeydew', 'cut fruit', 'fruit salad', 'sandia', 'fruta picada', 'fruta cortada', 'ensalada de frutas', 'coctel de frutas'] },
  { key: 'papaya', group: 'plants', pregnant: 'care', feeding: 'yes', words: ['papaya', 'ripe papaya', 'green papaya', 'papaya salad', 'som tam', 'papaya verde', 'papaya madura', 'lechosa', 'fruta bomba'] },
  { key: 'sprouts', group: 'plants', pregnant: 'no', feeding: 'care', had: 'germs', words: ['sprouts', 'bean sprouts', 'alfalfa sprouts', 'raw sprouts', 'germinado', 'germinado de soya', 'brotes', 'germinado de alfalfa', 'alfalfa', 'mung bean sprouts', 'brotes de soya'] },
  { key: 'nuts', group: 'plants', pregnant: 'yes', feeding: 'yes', words: ['nuts', 'nuez', 'peanuts', 'peanut butter', 'almonds', 'cashews', 'walnuts', 'seeds', 'tahini', 'nueces', 'cacahuates', 'mani', 'crema de cacahuate', 'almendras', 'semillas', 'almond butter', 'pistachios', 'pecans', 'hazelnuts', 'macadamia', 'trail mix', 'nutella', 'chia', 'chia seeds', 'sunflower seeds', 'pumpkin seeds', 'mantequilla de mani', 'pistaches', 'avellanas', 'pepitas', 'ajonjoli', 'semillas de chia', 'brazil nuts', 'pine nuts', 'hemp seeds', 'hemp hearts', 'sesame', 'sesame seeds', 'nueces de la india', 'nuez de la india', 'marañon', 'nuez de brasil', 'nueces de brasil', 'piñones', 'semillas de cañamo', 'semillas de ajonjoli', 'semillas de girasol', 'semillas de calabaza', 'frutos secos'] },
  { key: 'beans', group: 'plants', pregnant: 'yes', feeding: 'yes', words: ['beans', 'lentils', 'chickpeas', 'hummus', 'tofu', 'edamame', 'soy', 'frijoles', 'lentejas', 'garbanzos', 'soya', 'black beans', 'refried beans', 'falafel', 'tempeh', 'seitan', 'veggie burger', 'plant based burger', 'impossible burger', 'beyond burger', 'frijoles refritos', 'habas', 'hamburguesa vegetariana', 'kidney beans', 'pinto beans', 'white beans', 'lima beans', 'navy beans', 'cannellini beans', 'mung beans', 'black eyed peas', 'split peas', 'frijoles negros', 'frijoles pintos', 'frijoles blancos', 'frijoles rojos', 'frijoles peruanos', 'alubias'] },
  { key: 'grains', group: 'plants', pregnant: 'yes', feeding: 'yes', words: ['rice', 'pasta', 'bread', 'tortillas', 'oatmeal', 'oats', 'cereal', 'noodles', 'ramen', 'potatoes', 'arroz', 'pan', 'avena', 'fideos', 'papas', 'arepas', 'bagel', 'toast', 'croissant', 'english muffin', 'crackers', 'oyster crackers', 'pretzels', 'popcorn', 'chips', 'fries', 'french fries', 'granola', 'granola bar', 'pancakes', 'waffles', 'french toast', 'crepes', 'quinoa', 'spaghetti', 'risotto', 'barra de granola', 'pan tostado', 'pan integral', 'bolillo', 'galletas saladas', 'palomitas', 'papitas', 'papas fritas', 'tortilla de maiz', 'tortilla de harina', 'hot cakes', 'yuca', 'tostones', 'mofongo', 'overnight oats', 'couscous', 'barley', 'grits', 'polenta', 'tortilla chips', 'soba', 'udon', 'cuscus', 'cebada', 'soft pretzel', 'protein pancakes', 'grains', 'whole grain', 'wheat', 'rye', 'buckwheat', 'millet', 'sorghum', 'amaranth', 'teff', 'farro', 'bulgur', 'cassava', 'taro', 'naan', 'pita', 'pita bread', 'flatbread', 'bun', 'burger buns', 'croutons', 'panko', 'breadcrumbs', 'macaroni', 'flour tortillas', 'corn tortillas', 'bran flakes', 'rice noodles', 'ramen noodles', 'soba noodles', 'granos', 'trigo', 'centeno', 'trigo sarraceno', 'mijo', 'sorgo', 'amaranto', 'malanga', 'pan pita', 'pan molido', 'totopos', 'macarrones', 'tortillas de harina', 'tortillas de maiz', 'fideos de arroz'] },
  { key: 'spices', group: 'plants', pregnant: 'yes', feeding: 'yes', words: ['spices', 'garlic', 'cinnamon', 'turmeric', 'cumin', 'basil', 'oregano', 'parsley', 'cilantro', 'rosemary', 'mint', 'especias', 'ajo', 'canela', 'curcuma', 'comino', 'albahaca', 'perejil', 'romero', 'menta', 'vanilla', 'vanilla extract', 'black pepper', 'paprika', 'thyme', 'vainilla', 'pimienta', 'tomillo', 'laurel', 'salt', 'sea salt', 'garlic powder', 'onion powder', 'chili powder', 'chili flakes', 'cayenne', 'curry powder', 'garam masala', 'bay leaf', 'dill', 'lemongrass', 'sage', 'saffron', 'nutmeg', 'cloves', 'cardamom', 'smoked paprika', 'seasoning', 'taco seasoning', 'nutritional yeast', 'baking powder', 'sal', 'sal de mar', 'ajo en polvo', 'cebolla en polvo', 'chile en polvo', 'curry en polvo', 'pimenton', 'pimenton ahumado', 'hoja de laurel', 'eneldo', 'hierba limon', 'azafran', 'nuez moscada', 'clavo', 'cardamomo', 'sazonador', 'sazon', 'achiote', 'levadura nutricional', 'polvo para hornear'] },
  { key: 'seaweed', group: 'plants', pregnant: 'little', feeding: 'little', words: ['seaweed', 'nori', 'kelp', 'kombu', 'wakame', 'algas', 'alga nori'] },
  // ---- Drinks
  { key: 'coffee', group: 'drinks', pregnant: 'little', feeding: 'little', words: ['coffee', 'caffeine', 'espresso', 'iced coffee', 'cold brew', 'cappuccino', 'latte', 'cafe', 'cafeina', 'cafe helado', 'americano', 'mocha', 'frappuccino', 'iced latte', 'yerba mate', 'mate', 'cafe con leche', 'cortado'] },
  { key: 'tea', group: 'drinks', pregnant: 'little', feeding: 'little', words: ['tea', 'black tea', 'green tea', 'matcha', 'iced tea', 'chai', 'te', 'te negro', 'te verde', 'te helado', 'boba', 'bubble tea', 'milk tea', 'thai tea', 'lemon tea', 'te con leche', 'white tea', 'oolong tea', 'earl grey', 'earl grey tea', 'jasmine tea', 'breakfast tea', 'sweet tea', 'peach tea', 'te blanco', 'te de jazmin'] },
  { key: 'soda', group: 'drinks', pregnant: 'little', feeding: 'little', words: ['soda', 'coke', 'cola', 'diet coke', 'pop', 'refresco', 'gaseosa', 'refresco de cola', 'root beer', 'tonic water', 'sprite', 'agua tonica', 'diet soda'] },
  { key: 'energyDrink', group: 'drinks', pregnant: 'no', feeding: 'ask', had: 'tell', words: ['energy drink', 'energy shot', 'pre workout', 'bebida energetica', 'preentreno', 'red bull', 'monster energy', 'celsius energy drink', '5 hour energy', 'prime energy', 'monster', 'celsius'] },
  { key: 'decaf', group: 'drinks', pregnant: 'yes', feeding: 'yes', words: ['decaf', 'decaf coffee', 'decaf tea', 'water', 'sparkling water', 'descafeinado', 'cafe descafeinado', 'agua', 'agua mineral', 'seltzer', 'club soda', 'coconut water', 'lemon water', 'agua de coco', 'agua con limon', 'la croix', 'tap water', 'bottled water'] },
  { key: 'ice', group: 'drinks', pregnant: 'yes', feeding: 'yes', words: ['ice', 'ice cubes', 'ice chips', 'crushed ice', 'hielo', 'cubos de hielo'] },
  { key: 'sportsDrink', group: 'drinks', pregnant: 'yes', feeding: 'yes', words: ['sports drink', 'gatorade', 'powerade', 'electrolytes', 'electrolyte powder', 'pedialyte', 'liquid iv', 'bebida deportiva', 'electrolitos', 'suero', 'suero oral'] },
  { key: 'gingerTea', group: 'drinks', pregnant: 'yes', feeding: 'yes', words: ['ginger tea', 'ginger', 'ginger ale', 'te de jengibre', 'jengibre', 'ginger beer', 'ginger candy'] },
  { key: 'herbalTea', group: 'drinks', pregnant: 'ask', feeding: 'ask', words: ['herbal tea', 'chamomile tea', 'raspberry leaf tea', 'peppermint tea', 'hibiscus tea', 'te de hierbas', 'manzanilla', 'te de manzanilla', 'jamaica', 'agua de jamaica', 'te de menta', 'hierbabuena', 'chamomile', 'mint tea', 'hibiscus', 'raspberry leaf', 'rooibos', 'rue', 'te de canela', 'te de ruda', 'ruda', 'epazote', 'te de tila', 'tila', 'te de limon', 'te de anis', 'te de boldo', 'boldo', 'te de moringa', 'licorice root', 'licorice tea', 'infusion', 'tisana', 'regaliz', 'te de regaliz', 'licorice'] },
  { key: 'juice', group: 'drinks', pregnant: 'care', feeding: 'yes', had: 'germs', words: ['juice', 'orange juice', 'fresh juice', 'apple cider', 'cider', 'smoothie', 'green juice', 'jugo', 'jugo de naranja', 'jugo verde', 'licuado', 'sidra de manzana', 'lemonade', 'mocktail', 'acai bowl', 'smoothie bowl', 'apple cider vinegar', 'limonada', 'agua fresca', 'aguas frescas', 'agua de fruta', 'vinagre de manzana', 'batido de frutas', 'ginger shot', 'wellness shot', 'fruit punch', 'ponche de frutas', 'green smoothie', 'acai'] },
  { key: 'kombucha', group: 'drinks', pregnant: 'no', feeding: 'no', had: 'tell', words: ['kombucha', 'kombucha tea', 'tepache'] },
  { key: 'alcohol', group: 'drinks', pregnant: 'no', feeding: 'care', had: 'tell', words: ['alcohol', 'wine', 'beer', 'champagne', 'cocktail', 'margarita', 'vino', 'cerveza', 'champana', 'coctel', 'liquor', 'vodka', 'whiskey', 'rum', 'tequila', 'mezcal', 'gin', 'sake', 'mimosa', 'prosecco', 'hard seltzer', 'hard cider', 'michelada', 'sangria', 'ron', 'pulque', 'licor', 'trago', 'mixed drinks'] },
  { key: 'alcoholFree', group: 'drinks', pregnant: 'ask', feeding: 'yes', words: ['non alcoholic beer', 'alcohol free beer', 'non alcoholic wine', 'alcohol free wine', 'na beer', 'cerveza sin alcohol', 'vino sin alcohol'] },
  // ---- Everything else
  { key: 'leftovers', group: 'more', pregnant: 'care', feeding: 'care', had: 'germs', words: ['leftovers', 'takeout', 'meal prep', 'buffet', 'sobras', 'comida para llevar', 'recalentado'] },
  { key: 'pizza', group: 'more', pregnant: 'yes', feeding: 'yes', words: ['pizza', 'pepperoni pizza', 'quesadilla', 'pizza de peperoni', 'cheese pizza', 'calzone', 'pizza de queso'] },
  { key: 'hotDishes', group: 'more', pregnant: 'care', feeding: 'yes', words: ['tacos', 'soup', 'stew', 'broth', 'bone broth', 'chili con carne', 'burrito', 'enchiladas', 'tamales', 'nachos', 'lasagna', 'casserole', 'fried rice', 'lo mein', 'pad thai', 'pho', 'dumplings', 'egg roll', 'spring rolls', 'dim sum', 'stir fry', 'bibimbap', 'hot pot', 'miso soup', 'teriyaki', 'tikka masala', 'sopa', 'caldo', 'consome', 'guiso', 'pozole', 'menudo', 'mole', 'chilaquiles', 'tostadas', 'sopes', 'gorditas', 'pupusas', 'empanadas', 'baleadas', 'chile relleno', 'gallo pinto', 'comida china'] },
  { key: 'spicy', group: 'more', pregnant: 'yes', feeding: 'yes', words: ['spicy food', 'hot sauce', 'chili', 'jalapeno', 'curry', 'picante', 'comida picante', 'salsa picante', 'chile', 'chile poblano', 'sriracha', 'gochujang', 'tabasco', 'buffalo sauce', 'tajin', 'salsa bufalo', 'salsa buffalo'] },
  { key: 'iceCream', group: 'more', pregnant: 'yes', feeding: 'yes', words: ['ice cream', 'frozen yogurt', 'milkshake', 'soft serve', 'helado', 'nieve', 'malteada', 'gelato', 'sorbet', 'popsicle', 'sundae', 'paleta', 'raspado'] },
  { key: 'chocolate', group: 'more', pregnant: 'yes', feeding: 'yes', words: ['chocolate', 'dark chocolate', 'hot chocolate', 'chocolate oscuro', 'chocolate caliente', 'cocoa', 'cacao', 'champurrado', 'chocolate de mesa'] },
  { key: 'sweets', group: 'more', pregnant: 'yes', feeding: 'yes', words: ['cake', 'cupcake', 'cookies', 'brownies', 'donut', 'doughnut', 'pie', 'muffin', 'pastries', 'coffee cake', 'gingerbread', 'candy', 'gummies', 'gum', 'gelatin', 'jello', 'marshmallow', 'pudding', 'custard', 'dessert', 'sugar', 'jam', 'syrup', 'pastel', 'galletas', 'bizcocho', 'dona', 'dulces', 'caramelos', 'chicle', 'gelatina', 'malvavisco', 'budin', 'flan', 'churros', 'pan dulce', 'conchas', 'arroz con leche', 'tres leches', 'postre', 'azucar', 'mermelada', 'cajeta', 'dulce de leche', 'cinnamon roll', 'chocolate chip cookies', 'danish', 'maple syrup', 'rol de canela', 'miel de maple', 'powdered sugar', 'brown sugar', 'graham crackers', 'jarabe de maple', 'azucar glas'] },
  { key: 'tamarindCandy', group: 'more', pregnant: 'care', feeding: 'care', words: ['tamarind candy', 'chili candy', 'mexican candy', 'tamarind', 'chamoy', 'tamarindo', 'dulce de tamarindo', 'dulces de tamarindo', 'dulces enchilados', 'dulces con chile', 'chamoyada'] },
  { key: 'rawDough', group: 'more', pregnant: 'no', feeding: 'care', had: 'germs', words: ['cookie dough', 'raw cookie dough', 'raw dough', 'cake batter', 'raw flour', 'masa cruda', 'masa de galletas', 'harina cruda'] },
  { key: 'honey', group: 'more', pregnant: 'yes', feeding: 'yes', words: ['honey', 'miel', 'miel de abeja', 'raw honey'] },
  { key: 'sweeteners', group: 'more', pregnant: 'little', feeding: 'little', words: ['artificial sweetener', 'sweetener', 'stevia', 'sucralose', 'aspartame', 'splenda', 'sugar free', 'edulcorante', 'endulzante', 'sucralosa', 'aspartamo', 'sin azucar', 'monk fruit', 'fruto del monje'] },
  { key: 'sauces', group: 'more', pregnant: 'yes', feeding: 'yes', words: ['ketchup', 'mustard', 'soy sauce', 'bbq sauce', 'fish sauce', 'oyster sauce', 'vinegar', 'wine vinegar', 'olive oil', 'pickles', 'olives', 'relish', 'catsup', 'mostaza', 'salsa de soya', 'salsa de pescado', 'salsa de ostras', 'vinagre', 'vinagre de vino', 'aceite de oliva', 'pepinillos', 'aceitunas', 'gravy', 'pasta sauce', 'marinara', 'pesto', 'capers', 'miso', 'miso paste', 'vinaigrette', 'tamari', 'hoisin sauce', 'teriyaki sauce', 'cocktail sauce', 'steak sauce', 'worcestershire sauce', 'cooking oil', 'cooking spray', 'vegetable oil', 'canola oil', 'avocado oil', 'coconut oil', 'sunflower oil', 'peanut oil', 'sesame oil', 'corn oil', 'alcaparras', 'vinagreta', 'salsa inglesa', 'salsa teriyaki', 'aceite vegetal', 'aceite para cocinar', 'aceite en aerosol', 'aceite de canola', 'aceite de aguacate', 'aceite de coco', 'aceite de girasol', 'aceite de maiz', 'aceite de ajonjoli'] },
  { key: 'proteinPowder', group: 'more', pregnant: 'care', feeding: 'care', words: ['protein powder', 'protein shake', 'whey protein', 'collagen', 'proteina en polvo', 'batido de proteina', 'colageno', 'protein bar', 'collagen peptides', 'barra de proteina', 'whey', 'pea protein', 'soy protein', 'vegan protein', 'plant protein', 'proteina whey', 'proteina de chicharo', 'proteina de soya', 'proteina de suero', 'proteina vegetal'] },
  { key: 'supplements', group: 'more', pregnant: 'ask', feeding: 'ask', words: ['vitamins', 'supplements', 'herbs', 'melatonin', 'fish oil', 'vitaminas', 'suplementos', 'hierbas', 'melatonina', 'aceite de pescado', 'prenatal vitamin', 'folic acid', 'iron pills', 'magnesium', 'probiotics', 'creatine', 'bcaa', 'flaxseed', 'linseed', 'aloe vera', 'ashwagandha', 'fenugreek', 'castor oil', 'spirulina', 'moringa', 'kava', 'essential oils', 'kelp pills', 'vitaminas prenatales', 'acido folico', 'pastillas de hierro', 'magnesio', 'probioticos', 'creatina', 'linaza', 'sabila', 'fenogreco', 'aceite de ricino', 'espirulina', 'aloe', 'aloe juice', 'pills', 'capsules', 'tablets', 'extract', 'tincture', 'elderberry', 'oregano oil', 'ginseng', 'echinacea', 'st john s wort', 'evening primrose oil', 'black cohosh', 'blue cohosh', 'dong quai', 'mushroom gummies', 'mushroom coffee', 'mushroom powder', 'kratom', 'betel nut', 'diet pills', 'fat burner', 'detox', 'pastillas', 'capsulas', 'extracto', 'tintura', 'sauco', 'equinacea', 'hierba de san juan', 'bitter melon', 'bitter gourd', 'melon amargo', 'cundeamor'] },
  { key: 'medicine', group: 'more', pregnant: 'ask', feeding: 'ask', words: ['medicine', 'ibuprofen', 'tylenol', 'acetaminophen', 'aspirin', 'tums', 'antacid', 'laxative', 'cold medicine', 'allergy medicine', 'medicina', 'medicamento', 'ibuprofeno', 'paracetamol', 'aspirina', 'antiacido', 'laxante', 'cough syrup', 'cough drops', 'advil', 'motrin', 'aleve', 'naproxen', 'benadryl', 'pepto bismol', 'sudafed', 'nyquil', 'ozempic', 'wegovy', 'mounjaro', 'zepbound', 'jarabe para la tos', 'naproxeno', 'antibiotics', 'antibioticos', 'baking soda', 'bicarbonato', 'bicarbonate', 'alka seltzer'] },
  { key: 'notFood', group: 'more', pregnant: 'no', feeding: 'no', had: 'tell', words: ['clay', 'dirt', 'chalk', 'laundry starch', 'ashes', 'barro', 'tierra', 'arcilla', 'gis', 'tiza', 'ceniza'] },
  { key: 'cannabis', group: 'more', pregnant: 'no', feeding: 'no', had: 'tell', words: ['cannabis', 'marijuana', 'weed', 'edibles', 'thc', 'cbd', 'cbd oil', 'cbd gummies', 'marihuana', 'mota', 'aceite de cbd', 'hemp oil', 'hemp gummies', 'delta 8', 'delta 9', 'pot brownies'] },
] as const satisfies readonly FoodRule[];

export type SafeFoodKey = (typeof RULES)[number]['key'];
export interface SafeFood extends Omit<FoodRule, 'key'> {
  key: SafeFoodKey;
}

export const SAFE_FOODS: readonly SafeFood[] = RULES;

export function safeFood(key: SafeFoodKey): SafeFood {
  return SAFE_FOODS.find((f) => f.key === key) as SafeFood;
}

/** The ones offered before anything is typed: what people ask about most. */
export const ASKED_MOST: readonly SafeFoodKey[] = ['coffee', 'rawFish', 'deliMeat', 'cheese', 'lightTuna', 'runnyEggs'];

/** Small letters, no accents or punctuation, and one space between words. */
export function plainWords(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f'’]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** One and many read the same: "peach" and "peaches", "berry" and "berries", "nopal" and "nopales". */
function stem(word: string): string {
  if (word.length <= 3 || word.endsWith('ss')) return word;
  const one = word.endsWith('s') ? word.slice(0, -1) : word;
  if (one.length <= 4) return one;
  return one.endsWith('ie') ? `${one.slice(0, -2)}y` : one.endsWith('e') ? one.slice(0, -1) : one;
}

const wordsIn = (text: string): string[] => plainWords(text).split(' ').filter(Boolean);
const stems = (words: readonly string[]): string => words.map(stem).join(' ');
/** "Sword fish" and "swordfish", "hot dog" and "hotdog". */
const squeezed = (words: readonly string[]): string => stem(words.join(''));

const NAMES = SAFE_FOODS.flatMap((food) => food.words.map((name) => ({ food, words: wordsIn(name), name: stems(wordsIn(name)) })));
const BY_NAME = new Map(NAMES.map((n) => [n.name, n.food]));
const BY_SQUEEZED = new Map(NAMES.map((n) => [squeezed(n.words), n.food]));
const LONGEST = NAMES.reduce((most, n) => Math.max(most, n.words.length), 0);

/** How it's made can change the answer: raw salmon is sushi, and smoked trout is lox. Raw fruit and nuts stay what they are. */
const MADE: readonly { said: RegExp; turns: Partial<Record<SafeFoodKey, SafeFoodKey>> }[] = [
  {
    said: /^(raw|rare|undercooked|uncooked|tartare?|tartar[ao]|runny|unpasteurized|crud[ao]s?|cocer|pasteurizar)$/,
    turns: {
      salmon: 'rawFish', whiteFish: 'rawFish', lightTuna: 'rawFish', whiteTuna: 'rawFish', onceAWeekFish: 'rawFish', cookedSushi: 'rawFish', shrimp: 'rawShellfish',
      beef: 'rareMeat', chicken: 'rareMeat', pork: 'rareMeat', eggs: 'runnyEggs', milk: 'rawMilk', cheese: 'rawMilk', hardCheese: 'rawMilk', softCheese: 'rawMilk', brie: 'rawMilk',
      sweets: 'rawDough', produce: 'produce', nuts: 'nuts',
    },
  },
  {
    said: /^(smoked|cured|ahumad[ao]s?|curad[ao]s?)$/,
    turns: { salmon: 'smokedFish', whiteFish: 'smokedFish', lightTuna: 'smokedFish', whiteTuna: 'smokedFish', onceAWeekFish: 'smokedFish', shrimp: 'smokedFish', chicken: 'deliMeat' },
  },
];

/**
 * Words that don't change what the food is: how someone asks, how much, when, and
 * plain cooking. Any other word next to a food might ("elderberry syrup"), and
 * then the answer is only the closest one.
 */
const PLAIN = new Set(
  wordsIn(`
    a an the and or but of in on at to from for with if when while during after before about
    i im ive me my we our you your it its is are was were am be been do does did can could should would will
    eat eats eating ate eaten have having had has drink drinking drank try take taking get use make
    ok okay safe bad good fine dangerous harmful allowed worry worried not no any some more much many lot lots bit just only still also too very really
    this that these those what which how
    pregnant pregnancy trimester first second third week weeks month months day days daily today tonight tomorrow yesterday now again once twice every
    morning night breakfast lunch dinner snack baby breastfeeding breastfeed nursing breast feeding
    cup cups glass bottle bowl plate slice slices piece pieces bite small big large
    cooked grilled baked fried roasted steamed boiled broiled sauteed toasted mashed canned frozen fresh homemade home made store bought organic natural plain whole warm hot sweet salted crispy creamy pasteurized well done washed
    mixed rolled ground brown lean light low fat nonfat reduced sodium free gluten vegan fortified chopped shredded grated crumbled diced minced crushed peeled shelled extra firm thick thin bones cage range grass fed
    oz ounce ounces tbsp tablespoon tablespoons tsp teaspoon teaspoons gram grams lb pound
    puedo puede podemos se que es son era fue comer comi comio tomar tome beber bebi cenar cene desayunar desayune almorzar almorce probar probe como
    un una unos unas el la los las lo al del de con sin y o en para por si mi tu este esta esto eso esa algo mucho mucha muchos poco poca mas muy ya aun todavia
    cuando mientras durante despues antes hoy ayer manana noche dia dias semana semanas mes meses cada vez veces
    embarazada embarazo trimestre primer segundo tercer bebe pecho dando doy dar lactancia amamantando estoy
    seguro segura seguros seguras malo mala bueno buena dano hace hay problema pasa nada me preocupa debo deberia evitar
    taza tazas vaso plato pedazo rebanada porcion
    cocido cocida cocidos cocidas asado asada horno plancha horneado horneada hervido hervida frito frita caliente calientes fresco fresca casero casera hecho hecha casa congelado congelada lata tienda dulce medio pasteurizado pasteurizada bien lavado lavada
    picado picada picados picadas rallado rallada molido molida magro magra integral integrales mixto mixta mixtos mixtas congelados congeladas trozos cubos tiras bajo grasa descremado descremada fortificado fortificada espinas u cda cdas cdta cdtas gramos onzas
  `),
);

interface Reading {
  /** Every food a text names in full, the one to be most careful with first. */
  foods: SafeFood[];
  /** Nothing else in the text could change the answer. */
  sure: boolean;
}

/** A longer name wins over the words inside it: "smoked salmon" isn't salmon, "ice cream" isn't ice. */
function readFoods(text: string, who: EatingFor): Reading {
  const words = wordsIn(text);
  const foods: SafeFood[] = [];
  const known = words.map((w) => PLAIN.has(w) || /^\d/.test(w));
  const taken = words.map(() => false);
  const take = (food: SafeFood, from: number, to: number) => {
    let meant = food;
    for (const { said, turns } of MADE) {
      const turn = turns[food.key];
      const at = turn ? words.findIndex((w) => said.test(w)) : -1;
      if (!turn || at < 0) continue;
      meant = safeFood(turn);
      known[at] = true;
    }
    for (let i = from; i < to; i += 1) taken[i] = known[i] = true;
    if (!foods.includes(meant)) foods.push(meant);
  };
  for (let count = Math.min(LONGEST, words.length); count > 0; count -= 1) {
    for (let from = 0; from + count <= words.length; from += 1) {
      const to = from + count;
      const span = words.slice(from, to);
      if (taken.slice(from, to).includes(true)) continue;
      // "Te" is tea in Spanish, and also "you": it only counts where a food goes.
      if (span.join('').length < 3 && to < words.length) continue;
      const food = BY_NAME.get(stems(span)) ?? (span.join('').length > 5 ? BY_SQUEEZED.get(squeezed(span)) : undefined);
      // A plant that isn't tea, in a tea, is an herb to ask about: "parsley tea", "té de perejil".
      const herb = !food && ((count === 2 && /^teas?$/.test(span[1]) && !PLAIN.has(span[0])) || (count === 3 && span[0] === 'te' && span[1] === 'de'));
      if (food || herb) take(food ?? safeFood('herbalTea'), from, to);
    }
  }
  const careful = (f: SafeFood) => VERDICTS.indexOf(f[who]);
  return { foods: foods.sort((a, b) => careful(b) - careful(a)), sure: foods.length > 0 && !known.includes(false) };
}

/**
 * The food a question is about, for Coach: the one to be most careful with. When
 * there's a word next to it that could change the answer, a "yes" isn't given.
 */
export function safeFoodNamed(text: string, who: EatingFor): SafeFood | null {
  const { foods, sure } = readFoods(text, who);
  const first = foods[0];
  return first && (sure || !['yes', 'care'].includes(first[who])) ? first : null;
}

/** One letter wrong, missing, extra or swapped with the next; two of those in a long word. */
function misspelt(a: string, b: string): boolean {
  const allow = Math.max(a.length, b.length) >= 8 ? 2 : 1;
  if (Math.min(a.length, b.length) < 4 || Math.abs(a.length - b.length) > allow) return false;
  const d = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
  for (let i = 1; i <= a.length; i += 1) {
    for (let j = 1; j <= b.length; j += 1) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length] <= allow;
}

export interface FoodSearch {
  foods: SafeFood[];
  /** `sure`: the first one is the answer. `close`: the nearest we have. `guess`: nothing matched, and these are spelled almost like it. */
  how: 'sure' | 'close' | 'guess';
}

/** The foods a few typed words are about, the best answer first. Whole questions work too. */
export function findSafeFoods(text: string, who: EatingFor = 'pregnant', count = 6): FoodSearch {
  const typed = stems(wordsIn(text));
  if (typed.length < 2) return { foods: [], how: 'close' };
  const { foods: named, sure } = readFoods(text, who);
  const near = (test: (name: string) => boolean) => SAFE_FOODS.filter((food) => !named.includes(food) && NAMES.some((n) => n.food === food && test(n.name)));
  const starts = near((name) => name.startsWith(typed));
  const inside = typed.length < 3 ? [] : near((name) => name.includes(` ${typed}`)).filter((food) => !starts.includes(food));
  const foods = [...named, ...starts, ...inside];
  if (foods.length > 0) return { foods: foods.slice(0, count), how: sure ? 'sure' : 'close' };
  return { foods: near((name) => misspelt(name, typed)).slice(0, count), how: 'guess' };
}

// "What can I eat with chicken?" wants ideas, not whether chicken is safe. "What cheese can I eat?" does.
const ASKS = /\b((?<!\bwhat )can i (still )?(eat|have|drink)|(?<!\bwhat )can you (eat|have|drink)|(is|was) (it|that|this) (ok|okay|safe|bad|dangerous)|should i (be )?worr\w*|am i (ok|okay)|(is|are) .{2,40} (safe|ok|okay|bad)|(?<!\bwhat )should i (eat|avoid|drink)|safe to (eat|drink)|allowed to (eat|have|drink))\b/i;
const ASKS_ES = /(me preocup|preocuparme|pasa algo|hay problema|estuvo mal|(?<!\bque )puedo (comer|tomar|beber)|(?<!\bque )se puede (comer|tomar|beber)|es seguro|es segura|son seguros|son seguras|es malo|es mala|hace dano|debo evitar)/i;

/** Who a question is about, when it says so: "Can I have wine while breastfeeding?" */
export function eatingForIn(text: string): EatingFor | null {
  const t = plainWords(text);
  if (/\b(breast ?feed\w*|breast ?milk|nursing|lactancia|amamant\w*|(dando|doy|dar) (el )?pecho)\b/.test(t)) return 'feeding';
  return /\b(pregnan\w*|embaraz\w*|trimest\w*)\b/.test(t) ? 'pregnant' : null;
}

/** "Can I eat sushi?" */
export function asksIfSafe(text: string): boolean {
  return ASKS.test(text) || ASKS_ES.test(text.normalize('NFD').replace(/[\u0300-\u036f]/g, ''));
}

/** "I ate brie yesterday, is that bad?": it's done, so what to watch for matters more than what to leave out. */
export function alreadyHad(text: string): boolean {
  return /\b(ate|eaten|had|drank|drunk)\b/i.test(text) || /\b(comi|tome|bebi|cene|desayune|almorce|probe)\b/.test(plainWords(text));
}

/**
 * A dish that isn't one to suggest while pregnant, by its words: raw or barely
 * cooked fish, meat and eggs, cold deli meat and smoked fish, fresh cheeses,
 * raw sprouts, high-mercury fish, liver and alcohol. The app's own lists are
 * picked by hand; this is the check on them, and on what the AI suggests.
 */
const RISKY =
  /\b(sushi|sashimi|nigiri|poke|ceviche|aguachile|crudo|carpaccio|tartare?|tataki|smoked (salmon|trout|fish)|lox|gravlax|raw|rare|deli|cold cuts?|sliced (turkey|ham)|rolled turkey|(turkey|ham|italian|club|blt|tuna) (sub|hoagie)|prosciutto|salami|soppressata|mortadella|(tuna|salmon|yellowtail) (roll|nigiri)|ahi|queso (fresco|blanco)|panela cheese|cotija|brie|camembert|gorgonzola|blue cheese|runny|(soft|jammy)[- ](boiled )?eggs?|soft-boiled|poached eggs?|sunny[- ]side|over[- ]easy|(bean|alfalfa) sprouts|swordfish|shark|king mackerel|marlin|orange roughy|bigeye|unpasteurized|(raw |fresh )?oysters|liver|pate|kombucha|energy drink|beer|wine(?! vinegar)|cocktail)\b/i;
const RISKY_ES =
  /\b(pescado crudo|atun crudo|salmon crudo|carne cruda|salmon ahumado|trucha ahumada|embutidos?|carnes frias|jamon (serrano|iberico|de pavo)|pavo en rebanadas|rebanadas de pavo|mortadela|queso (fresco|blanco|panela|cotija|azul)|requeson|huevos? (tibio|estrellado|pochado|suave)s?|yema liquida|germinado|pez espada|tiburon|marlin|ostras|ostiones|higado|cerveza|(?<!vinagre de )vino|poco hech[ao]|termino medio)\b/i;

export function riskyWhilePregnant(text: string): boolean {
  return RISKY.test(text.replace(/brussels sprouts/gi, '')) || RISKY_ES.test(text.normalize('NFD').replace(/[\u0300-\u036f]/g, ''));
}

/** The same for a whole dish. "Raw" in a list of ingredients is only how it's bought ("raw shrimp"), so there it doesn't count. */
export function riskyDish(dish: { name: string; portion?: string; ingredients?: readonly string[] }): boolean {
  if (riskyWhilePregnant(`${dish.name}. ${dish.portion ?? ''}`)) return true;
  return (dish.ingredients ?? []).some((line) => riskyWhilePregnant(line.replace(/\braw\b/gi, '')));
}
