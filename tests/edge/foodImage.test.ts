import { cleanDishName, FOOD_IMAGE_LIMITS, foodImagePath, foodImagePrompt, foodImageSlug, foodImageUrl } from '@core/foodImage.ts';
import { type FoodImageDeps, handleFoodImage } from '../../supabase/functions/food-image/handler.ts';

class MemoryBucket {
  files = new Map<string, { bytes: Uint8Array; contentType: string }>();
  async exists(path: string) {
    return this.files.has(path);
  }
  async upload(path: string, bytes: Uint8Array, contentType: string) {
    this.files.set(path, { bytes, contentType });
  }
  publicUrl(path: string) {
    return `https://proj.supabase.co/storage/v1/object/public/food-images/${path}`;
  }
}

function setup(over: Partial<FoodImageDeps> = {}) {
  const bucket = new MemoryBucket();
  const counts = new Map<string, number>();
  const prompts: string[] = [];
  const deps: FoodImageDeps = {
    authenticate: async (req) => (req.headers.get('Authorization') ? { userId: 'user-1', isGuest: false } : null),
    store: bucket,
    claim: async (userId, day, limits) => {
      const key = `${userId}/${day}`;
      const mine = counts.get(key) ?? 0;
      if (mine >= limits.perUserPerDay) return false;
      counts.set(key, mine + 1);
      return true;
    },
    generate: async (prompt) => {
      prompts.push(prompt);
      return { bytes: new Uint8Array([82, 73, 70, 70]), contentType: 'image/webp' };
    },
    nowMs: () => Date.parse('2026-12-02T18:00:00Z'),
    ...over,
  };
  const call = (body: Record<string, unknown>, auth = true) =>
    handleFoodImage(
      new Request('https://x/food-image', {
        method: 'POST',
        headers: auth ? { Authorization: 'Bearer t', 'Content-Type': 'application/json' } : { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }),
      deps,
    ).then(async (r) => ({ status: r.status, body: await r.json() }));
  return { call, bucket, prompts, counts };
}

describe('food pictures: names, files and the prompt', () => {
  it('names a picture after the dish, the same for everyone', () => {
    expect(foodImageSlug('Chicken pesto flatbread pizza')).toBe('chicken-pesto-flatbread-pizza');
    expect(foodImageSlug('  Mac & Cheese (Protein)  ')).toBe('mac-and-cheese-protein');
    expect(foodImageSlug('Crème brûlée')).toBe('creme-brulee');
    expect(foodImageSlug('!!')).toBeNull();
    expect(foodImagePath('greek-yogurt-bowl')).toBe('v1/greek-yogurt-bowl.webp');
    expect(foodImageUrl('https://proj.supabase.co/', 'greek-yogurt-bowl')).toBe(
      'https://proj.supabase.co/storage/v1/object/public/food-images/v1/greek-yogurt-bowl.webp',
    );
  });

  it('only draws plain dish names', () => {
    expect(cleanDishName('  Tofu   ricotta pizza ')).toBe('Tofu ricotta pizza');
    expect(cleanDishName('Pizza <script>')).toBeNull();
    expect(cleanDishName(42)).toBeNull();
    expect(cleanDishName('x')).toBeNull();
    expect(cleanDishName('a'.repeat(200))).toHaveLength(80);
  });

  it('asks for an appetizing photo of the dish, with no people or text', () => {
    const prompt = foodImagePrompt('Protein nice cream');
    expect(prompt).toContain('Protein nice cream');
    expect(prompt).toMatch(/no text/i);
    expect(prompt).toMatch(/no people/i);
  });
});

describe('food-image (Edge Function)', () => {
  it('draws a new dish once, stores it, then answers from the store', async () => {
    const { call, bucket, prompts } = setup();
    const first = await call({ name: 'Protein nice cream' });
    expect(first).toEqual({
      status: 200,
      body: { status: 'ok', url: 'https://proj.supabase.co/storage/v1/object/public/food-images/v1/protein-nice-cream.webp', cached: false },
    });
    expect(bucket.files.get('v1/protein-nice-cream.webp')?.contentType).toBe('image/webp');
    expect(prompts).toHaveLength(1);
    const again = await call({ name: 'protein  nice cream' });
    expect(again.body).toEqual(expect.objectContaining({ status: 'ok', cached: true }));
    expect(prompts).toHaveLength(1);
  });

  it('says unavailable with no image model set up, and never counts it', async () => {
    const { call, counts } = setup({ generate: null });
    expect((await call({ name: 'Greek yogurt bowl' })).body).toEqual({ status: 'unavailable' });
    expect(counts.size).toBe(0);
  });

  it('stops at the daily limit', async () => {
    const { call } = setup();
    for (let i = 0; i < FOOD_IMAGE_LIMITS.perUserPerDay; i++) expect((await call({ name: `Dish number ${i}` })).body.status).toBe('ok');
    expect((await call({ name: 'One dish too many' })).body).toEqual({ status: 'limit' });
  });

  it('says unavailable when the model fails, storing nothing', async () => {
    const { call, bucket } = setup({
      generate: async () => {
        throw new Error('image api 500');
      },
    });
    expect((await call({ name: 'Greek yogurt bowl' })).body).toEqual({ status: 'unavailable' });
    expect(bucket.files.size).toBe(0);
  });

  it('needs a signed-in caller and a dish name', async () => {
    const { call } = setup();
    expect((await call({ name: 'Greek yogurt bowl' }, false)).status).toBe(401);
    expect((await call({ name: '<b>' })).status).toBe(400);
    expect((await call({})).status).toBe(400);
  });
});
