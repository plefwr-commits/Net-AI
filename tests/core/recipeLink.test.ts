import type { RecipeLinkResult } from '@core/aiSchemas.ts';
import {
  cleanPasted,
  decodeEntities,
  EMPTY_READ,
  findLink,
  findRecipeNode,
  hasSomething,
  isOpenableLink,
  isoMinutes,
  isPrivateAddress,
  isPublicHost,
  type LinkRecipe,
  linkRecipeFromAi,
  metaContent,
  oembedUrl,
  pageFallback,
  pageText,
  parseLink,
  parseLinkRecipe,
  parseOembed,
  proteinPacked,
  readPage,
  resolveLocation,
  siteOf,
  SOURCE_TEXT_MAX,
  sourceText,
  withPowerUps,
  youtubeDescription,
} from '@core/recipeLink.ts';

const BLOG = `<!doctype html><html><head>
<title>Crispy Chicken Tacos | Sam Cooks</title>
<meta property="og:title" content="Crispy Chicken Tacos &amp; Lime Crema">
<meta name="description" content="Weeknight tacos.">
<script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"WebPage","name":"x"},
{"@type":["Recipe"],"name":"Crispy Chicken Tacos","author":{"@type":"Person","name":"Sam Cooks"},
"recipeYield":["4","4 servings"],"prepTime":"PT15M","cookTime":"PT20M",
"recipeIngredient":["1 lb chicken thighs","8 corn tortillas","1/2 cup sour cream","1 lime"],
"recipeInstructions":[{"@type":"HowToSection","name":"Chicken","itemListElement":[{"@type":"HowToStep","text":"Season the chicken."},{"@type":"HowToStep","text":"Sear 6 minutes a side."}]},{"@type":"HowToStep","text":"Fill the tortillas &amp; serve."}],
"nutrition":{"@type":"NutritionInformation","calories":"410 kcal","proteinContent":"31 g"}}]}</script>
</head><body><nav>Home Recipes</nav><p>A long story about tacos.</p></body></html>`;

const powerTacos: LinkRecipe = {
  found: 'recipe',
  name: 'Crispy chicken tacos',
  servings: 4,
  minutes: 35,
  ingredients: ['1 lb chicken thighs', '8 corn tortillas', '1/2 cup sour cream', '1 lime'],
  steps: ['Season the chicken.', 'Sear 6 minutes a side.', 'Fill the tortillas.'],
  proteinG: 31,
  calories: 410,
  hook: '31g protein, ready in 35 minutes',
  headsUp: null,
  powerUps: [
    { key: 'up-0', name: 'Greek yogurt for sour cream', ingredient: '1/2 cup plain Greek yogurt', replaces: 2, how: 'Use Greek yogurt in the crema.', proteinG: 4, calories: -20 },
    { key: 'up-1', name: 'Add black beans', ingredient: '1 can black beans, rinsed', replaces: null, how: 'Warm the beans and add to each taco.', proteinG: 7, calories: 110 },
  ],
  source: { site: 'web', url: 'https://samcooks.com/tacos', author: 'Sam Cooks' },
  via: 'ai',
};

describe('finding the link', () => {
  it('finds the link in a share or a paste, without the punctuation around it', () => {
    expect(findLink('So good!! https://vm.tiktok.com/ZMabc123/ #dinner')).toBe('https://vm.tiktok.com/ZMabc123/');
    expect(findLink('(see https://www.allrecipes.com/recipe/123/tacos/).')).toBe('https://www.allrecipes.com/recipe/123/tacos/');
    expect(findLink('instagram.com/reel/Cxyz/?igsh=1')).toBe('https://instagram.com/reel/Cxyz/?igsh=1');
    expect(findLink('www.seriouseats.com/best-chili')).toBe('https://www.seriouseats.com/best-chili');
    expect(findLink('allrecipes.com/recipe/123/tacos')).toBe('https://allrecipes.com/recipe/123/tacos');
    expect(findLink('1.5/2 cups flour, e.g./or sam@site.com/x')).toBeNull();
    expect(findLink('just some words about tacos')).toBeNull();
    expect(findLink(42)).toBeNull();
    expect(findLink(`https://x.com/${'a'.repeat(600)}`)).toBeNull();
  });

  it('only takes plain web links on the usual ports, never with a name or password in them', () => {
    expect(parseLink('https://www.TikTok.com/@chef/video/1?x=1')).toEqual({ href: 'https://www.tiktok.com/@chef/video/1?x=1', host: 'www.tiktok.com' });
    expect(parseLink('https://example.com')).toEqual({ href: 'https://example.com/', host: 'example.com' });
    expect(parseLink('https://site.com:443/a')?.host).toBe('site.com');
    expect(parseLink('https://site.com:8080/a')).toBeNull();
    expect(parseLink('https://user:pass@site.com/a')).toBeNull();
    expect(parseLink('https://site.com@127.0.0.1/a')).toBeNull();
    expect(parseLink('ftp://site.com/a')).toBeNull();
    expect(parseLink('javascript:alert(1)')).toBeNull();
  });

  it('never opens addresses inside a network or written as numbers', () => {
    for (const host of ['allrecipes.com', 'www.tiktok.com', 'cooking.nytimes.com', 'xn--caf-dma.fr']) expect(isPublicHost(host)).toBe(true);
    for (const host of ['localhost', 'router.local', 'db.internal', '127.0.0.1', '10.0.0.8', '0x7f.0.0.1', '2130706433', 'metadata', 'a..b.com', '-bad.com', 'x.test']) {
      expect(isPublicHost(host)).toBe(false);
    }
    expect(isOpenableLink('https://samcooks.com/tacos')).toBe(true);
    expect(isOpenableLink('http://169.254.169.254/latest')).toBe(false);
  });

  it('follows redirects only to web links', () => {
    const from = parseLink('https://vm.tiktok.com/abc/')!;
    expect(resolveLocation(from, 'https://www.tiktok.com/@chef/video/1')?.host).toBe('www.tiktok.com');
    expect(resolveLocation(from, '/next?a=1')?.href).toBe('https://vm.tiktok.com/next?a=1');
    expect(resolveLocation(from, '//cdn.tiktok.com/x')?.href).toBe('https://cdn.tiktok.com/x');
    expect(resolveLocation(from, 'file:///etc/passwd')).toBeNull();
    expect(resolveLocation(from, null)).toBeNull();
  });

  it('knows the sites and their preview addresses', () => {
    expect(siteOf('vm.tiktok.com')).toBe('tiktok');
    expect(siteOf('www.instagram.com')).toBe('instagram');
    expect(siteOf('youtu.be')).toBe('youtube');
    expect(siteOf('m.youtube.com')).toBe('youtube');
    expect(siteOf('pin.it')).toBe('pinterest');
    expect(siteOf('www.pinterest.co.uk')).toBe('pinterest');
    expect(siteOf('notyoutube.com')).toBe('web');
    expect(oembedUrl('tiktok', 'https://www.tiktok.com/@a/video/1')).toBe('https://www.tiktok.com/oembed?url=https%3A%2F%2Fwww.tiktok.com%2F%40a%2Fvideo%2F1');
    expect(oembedUrl('youtube', 'https://youtu.be/x')).toContain('https://www.youtube.com/oembed?format=json&url=');
    expect(oembedUrl('web', 'https://a.com/')).toBeNull();
    expect(parseOembed('{"title":"Protein pasta bake #mealprep","author_name":"Chef Maya"}')).toEqual({ title: 'Protein pasta bake #mealprep', author: 'Chef Maya' });
    expect(parseOembed('not json')).toEqual({ title: null, author: null });
  });

  it('tells private IP addresses from public ones', () => {
    for (const ip of ['10.1.2.3', '127.0.0.1', '172.20.0.1', '192.168.1.1', '169.254.169.254', '100.64.0.1', '0.0.0.0', '::1', 'fd00::1', 'fe80::1', '::ffff:10.0.0.1']) expect(isPrivateAddress(ip)).toBe(true);
    for (const ip of ['8.8.8.8', '151.101.1.69', '2606:4700::6810:84e5']) expect(isPrivateAddress(ip)).toBe(false);
  });
});

describe('reading a page', () => {
  it("reads a recipe site's schema.org recipe: sections, servings, time and its nutrition", () => {
    const read = readPage(BLOG, 'web');
    expect(read.recipe).toEqual({
      name: 'Crispy Chicken Tacos',
      ingredients: ['1 lb chicken thighs', '8 corn tortillas', '1/2 cup sour cream', '1 lime'],
      steps: ['Season the chicken.', 'Sear 6 minutes a side.', 'Fill the tortillas & serve.'],
      servings: 4,
      minutes: 35,
      proteinG: 31,
      calories: 410,
      author: 'Sam Cooks',
      description: null,
    });
    expect(read.title).toBe('Crispy Chicken Tacos & Lime Crema');
    expect(read.author).toBe('Sam Cooks');
    // With recipe data, the page's other words aren't needed.
    expect(read.text).toBeNull();
    expect(hasSomething(read)).toBe(true);
  });

  it('finds a recipe nested in lists and @graph, and skips broken blocks', () => {
    const html = `<script type="application/ld+json">{oops</script><script type='application/ld+json'>[{"@type":"Organization"},{"mainEntity":{"@type":"Recipe","name":"Egg bites","recipeInstructions":"Whisk the eggs.\\nBake 20 minutes."}}]</script>`;
    const read = readPage(html, 'web');
    expect(read.recipe?.name).toBe('Egg bites');
    expect(read.recipe?.steps).toEqual(['Whisk the eggs.', 'Bake 20 minutes.']);
    expect(findRecipeNode({ '@type': 'Thing' })).toBeNull();
  });

  it('reads durations, entities and meta tags in any order', () => {
    expect(isoMinutes('PT1H30M')).toBe(90);
    expect(isoMinutes('P0DT0H20M')).toBe(20);
    expect(isoMinutes('PT45S')).toBe(1);
    expect(isoMinutes('PT')).toBeNull();
    expect(isoMinutes('20 minutes')).toBeNull();
    expect(decodeEntities('Mac &amp; cheese &#8211; &#x2764; &frac12; cup &bogus;')).toBe('Mac & cheese – ❤ 1/2 cup &bogus;');
    expect(metaContent(`<meta content="A caption" property="og:description">`, 'og:description')).toBe('A caption');
  });

  it("uses a post's caption and a video's description, never the site's login page title", () => {
    const yt = `<title>YouTube</title><script>var x = {"shortDescription":"High protein pasta\\n\\nIngredients:\\n200g pasta \\u0026 chicken"};</script>`;
    const read = readPage(yt, 'youtube');
    expect(read.title).toBeNull();
    expect(read.description).toBe('High protein pasta\nIngredients:\n200g pasta & chicken');
    expect(youtubeDescription('<p>none</p>')).toBeNull();
    const insta = `<title>Instagram</title><meta property="og:description" content="1,204 likes - chef.maya: &quot;Cottage cheese bagels, 30g protein each!&quot;">`;
    expect(readPage(insta, 'instagram')).toMatchObject({ title: null, description: '1,204 likes - chef.maya: "Cottage cheese bagels, 30g protein each!"', text: null });
    expect(hasSomething(readPage('<title>Instagram</title>', 'instagram'))).toBe(false);
  });

  it("takes a page's own words from near its ingredients when it has no recipe data", () => {
    const story = 'Long story. '.repeat(400);
    const html = `<html><body><header>Menu</header><p>${story}</p><h2>Ingredients</h2><ul><li>2 eggs</li><li>1 cup oats</li></ul><script>junk()</script><footer>Footer</footer></body></html>`;
    const text = pageText(html, 800);
    expect(text).toContain('Ingredients\n2 eggs\n1 cup oats');
    expect(text).not.toContain('junk');
    expect(text).not.toContain('Menu');
    expect(text.length).toBeLessThanOrEqual(800);
  });

  it("gives the coach where it's from, the caption and the page's recipe, and never too much", () => {
    const text = sourceText('web', readPage(BLOG, 'web'), null);
    expect(text).toContain('From: a web page');
    expect(text).toContain('Ingredients:\n- 1 lb chicken thighs');
    expect(text).toContain('2. Sear 6 minutes a side.');
    expect(text).toContain("The page's nutrition for one serving: 410 calories, 31 g protein");
    const long = sourceText('tiktok', { ...EMPTY_READ, description: 'x'.repeat(20000) }, 'pasted '.repeat(2000));
    expect(long.length).toBeLessThanOrEqual(SOURCE_TEXT_MAX);
    expect(cleanPasted('  a  ')).toBeNull();
    expect(cleanPasted('2 eggs\n\n\n  1 cup   oats ')).toBe('2 eggs\n1 cup oats');
  });
});

describe('the recipe', () => {
  it("shows a page's own recipe when it publishes its numbers, and nothing when it doesn't", () => {
    const source = { site: 'web' as const, url: 'https://samcooks.com/tacos', author: 'Sam Cooks' };
    expect(pageFallback(readPage(BLOG, 'web'), source)).toMatchObject({ name: 'Crispy Chicken Tacos', servings: 4, proteinG: 31, calories: 410, powerUps: [], via: 'page', source });
    const noNumbers = readPage(BLOG.replace(/"nutrition":\{[^}]*\}/, '"x":1'), 'web');
    expect(pageFallback(noNumbers, source)).toBeNull();
    expect(pageFallback(EMPTY_READ, source)).toBeNull();
  });

  it('swaps and adds power-up ingredients, counts their protein, and puts their steps first', () => {
    const none = withPowerUps(powerTacos, [], (how) => `Power-up: ${how}`);
    expect(none.proteinG).toBe(31);
    expect(none.lines.every((l) => !l.powered)).toBe(true);
    const both = withPowerUps(powerTacos, ['up-0', 'up-1'], (how) => `Power-up: ${how}`);
    expect(both.proteinG).toBe(42);
    expect(both.calories).toBe(500);
    expect(both.lines).toEqual([
      { text: '1 lb chicken thighs', powered: false },
      { text: '8 corn tortillas', powered: false },
      { text: '1/2 cup plain Greek yogurt', powered: true },
      { text: '1 lime', powered: false },
      { text: '1 can black beans, rinsed', powered: true },
    ]);
    expect(both.steps.slice(0, 3)).toEqual(['Power-up: Use Greek yogurt in the crema.', 'Power-up: Warm the beans and add to each taco.', 'Season the chicken.']);
  });

  it("turns the coach's answer into the app's recipe, and checks what the phone receives", () => {
    const ai: RecipeLinkResult = {
      found: 'dish',
      name: 'Cottage cheese bagels',
      servings: 4,
      minutes: 30,
      ingredients: ['1 cup cottage cheese', '1 1/4 cups flour'],
      steps: ['Mix.', 'Bake 25 minutes.'],
      calories: 210,
      protein_g: 14.4,
      hook: ' ',
      heads_up: 'Has dairy',
      power_ups: [{ name: 'Egg wash', ingredient: '1 egg', replaces: -1, how: 'Brush with egg.', protein_g: 1.6, calories: 18 }],
    };
    const recipe = linkRecipeFromAi(ai, null)!;
    expect(recipe).toMatchObject({ found: 'dish', proteinG: 14, hook: null, headsUp: 'Has dairy', via: 'ai' });
    expect(recipe.powerUps[0]).toEqual({ key: 'up-0', name: 'Egg wash', ingredient: '1 egg', replaces: null, how: 'Brush with egg.', proteinG: 2, calories: 18 });
    expect(linkRecipeFromAi({ ...ai, found: 'none' }, null)).toBeNull();

    expect(parseLinkRecipe(JSON.parse(JSON.stringify(powerTacos)))).toEqual(powerTacos);
    expect(parseLinkRecipe({ ...powerTacos, steps: [] })).toBeNull();
    expect(parseLinkRecipe({ ...powerTacos, servings: 99 })).toBeNull();
    expect(parseLinkRecipe({ ...powerTacos, source: { site: 'web', url: 'http://10.0.0.1/x', author: null } })?.source).toBeNull();
    const badUp = parseLinkRecipe({ ...powerTacos, powerUps: [{ ...powerTacos.powerUps[0], proteinG: 0 }, { ...powerTacos.powerUps[1], replaces: 99 }] });
    expect(badUp?.powerUps).toEqual([{ ...powerTacos.powerUps[1], replaces: null }]);
  });

  it('calls a dish protein packed only on the way up', () => {
    expect(proteinPacked(31, 410)).toBe(true);
    expect(proteinPacked(18, 220)).toBe(true);
    expect(proteinPacked(10, 600)).toBe(false);
    expect(proteinPacked(12, 100)).toBe(false);
  });
});
