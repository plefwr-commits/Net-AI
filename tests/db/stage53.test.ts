// Stage 53 database change: picking a language is an allowed event, and every
// event the app sends still is.

import type { PGlite } from '@electric-sql/pglite';

import { ANALYTICS_EVENTS } from '@core/events.ts';

import { as, freshDb, newUserId } from './pg.ts';

let db: PGlite;

beforeAll(async () => {
  db = await freshDb();
}, 120_000);

afterAll(async () => {
  await db?.close();
});

const insert = (me: string, event: string) =>
  as(db, 'authenticated', me, (tx) => tx.query(`insert into public.events (user_id, event, props, occurred_at) values ($1, $2, '{}', now())`, [me, event]));

describe('the language event', () => {
  it('is allowed, and every event the app sends still is', async () => {
    const me = newUserId();
    await db.query('insert into auth.users (id) values ($1)', [me]);
    expect(ANALYTICS_EVENTS).toContain('language_set');
    for (const event of ANALYTICS_EVENTS) await expect(insert(me, event)).resolves.toBeDefined();
    await expect(insert(me, 'language_changed')).rejects.toThrow(/events_event_check/);
  });
});

describe('the food list in Spanish, and more of the world', () => {
  type Row = { name: string; name_es: string | null; data_source: string };
  let me: string;
  beforeAll(async () => {
    me = newUserId();
    await db.query('insert into auth.users (id) values ($1)', [me]);
  });
  const search = async (q: string) =>
    (await as(db, 'authenticated', me, (tx) => tx.query<Row>('select name, name_es, data_source from public.search_foods($1, 5)', [q]))).rows;
  const first = async (q: string) => (await search(q))[0];

  it('finds everyday foods by their Spanish names, accents or not', async () => {
    expect(await first('pechuga de pollo')).toMatchObject({ name: 'Chicken breast, roasted', name_es: 'Pechuga de pollo asada' });
    expect((await first('plátano')).name_es).toBe('Plátano');
    expect((await first('platano')).name_es).toBe('Plátano');
    expect((await first('frijoles negros')).name_es).toBe('Frijoles negros cocidos');
    expect((await first('tortilla de maíz')).name_es).toBe('Tortilla de maíz');
    expect((await first('huevos revueltos')).name_es).toBe('Huevos revueltos');
    expect((await first('Jugo de Naranja')).name_es).toBe('Jugo de naranja');
  });

  it('finds the plain food first for one Spanish word, singular or plural', async () => {
    expect((await first('tomates')).name_es).toBe('Tomate, crudo');
    expect((await first('cebolla')).name_es).toBe('Cebolla, cruda');
    expect((await first('arroz')).name_es).toMatch(/^Arroz (blanco|integral) cocido$/);
    expect((await first('leche')).name_es).toMatch(/^Leche/);
    expect((await first('pan')).name_es).toMatch(/^Pan (blanco|integral)$/);
  });

  it('gives every USDA food Spanish words for its English ones', async () => {
    const pollo = await search('pollo crudo');
    expect(pollo.length).toBeGreaterThan(0);
    expect(pollo.every((r) => /chicken/i.test(r.name) && /raw/i.test(r.name))).toBe(true);
  });

  it('has world dishes, marked as estimates', async () => {
    for (const [q, name] of [
      ['pupusa', /^Pupusa/],
      ['tacos al pastor', /^Tacos al pastor$/],
      ['chilaquiles', /^Chilaquiles/],
      ['pad thai', /^Pad thai/],
      ['pho', /^Pho/],
      ['bibimbap', /^Bibimbap$/],
      ['butter chicken', /^Butter chicken$/],
      ['jollof', /^Jollof rice$/],
      ['injera', /^Injera$/],
      ['ñoquis', /^Gnocchi$/],
    ] as const) {
      expect((await first(q)).name).toMatch(name);
    }
    expect((await first('ceviche')).data_source).toBe('net_ai_world');
  });

  it('still puts English everyday foods first and forgives typos', async () => {
    expect((await first('banana')).name).toBe('Banana');
    expect((await first('tomato')).name).toBe('Tomato, raw');
    expect((await first('fried chicken')).name).toMatch(/^Fried chicken/);
    expect((await first('bannana')).name).toBe('Banana');
    expect(await search('de')).toEqual([]);
  });
});

describe('the kitchens they love', () => {
  async function userWithProfile(): Promise<string> {
    const id = newUserId();
    await db.query('insert into auth.users (id) values ($1)', [id]);
    await as(db, 'authenticated', id, (tx) =>
      tx.query(
        `insert into public.profiles (id, goal, sex, birth_date, height_cm, weight_kg)
         values ($1, 'lose', 'female', '1990-05-05', 165, 70)`,
        [id],
      ),
    );
    return id;
  }
  const update = (id: string, set: string) => as(db, 'authenticated', id, (tx) => tx.query(`update public.profiles set ${set} where id = $1`, [id]));

  it('starts with none, saves any of them, and refuses made-up ones', async () => {
    const id = await userWithProfile();
    const read = async () => (await db.query<{ kitchens: string[] }>('select kitchens from public.profiles where id = $1', [id])).rows[0].kitchens;
    expect(await read()).toEqual([]);
    await update(id, `kitchens = array['mexican', 'korean', 'southeast_asian']`);
    expect(await read()).toEqual(['mexican', 'korean', 'southeast_asian']);
    await expect(update(id, `kitchens = array['mexican', 'martian']`)).rejects.toThrow(/kitchens_check/);
    await expect(update(id, `kitchens = null`)).rejects.toThrow(/null/);
  });

  it("can't be changed for someone else", async () => {
    const me = await userWithProfile();
    const them = await userWithProfile();
    await as(db, 'authenticated', me, (tx) => tx.query(`update public.profiles set kitchens = array['italian'] where id = $1`, [them]));
    const { rows } = await db.query<{ kitchens: string[] }>('select kitchens from public.profiles where id = $1', [them]);
    expect(rows[0].kitchens).toEqual([]);
  });
});
