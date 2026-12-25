// The three ways in: photo scan (Edge Function, one AI action), text search
// (foods table, unlimited) and barcode (Open Food Facts from the phone,
// unlimited).

import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import type { PhotoGuess } from '@core/aiSchemas.ts';
import type { AiLimitScope } from '@core/aiLimits.ts';
import { type BarcodeFood, isBarcode, parseOpenFoodFacts } from '@core/openFoodFacts.ts';

import { config } from '@/config.ts';
import { AI_WAIT_MS } from '@/lib/aiWait.ts';
import { getSupabase } from '@/lib/supabase.ts';
import { deviceTimeZone } from '@/lib/time.ts';

import { foodFromSearchRow, type FoodSearchResult } from './foods.ts';
import { fitWithin, MEAL_UPLOAD, type UploadSize } from './resize.ts';
import { currentLanguage } from '@/copy/languageState.ts';

/** The food list's matches, or null when it couldn't be reached (which is not the same as no matches). */
export async function searchFoods(query: string): Promise<FoodSearchResult[] | null> {
  const q = query.trim();
  if (q.length < 2) return [];
  const { data, error } = await getSupabase().rpc('search_foods', { q, max_results: 20 });
  if (error || !Array.isArray(data)) return null;
  // Stage 53: in Spanish, the Spanish name when the food list has one.
  const spanish = currentLanguage() === 'es';
  return data.map((row: Record<string, unknown>) => foodFromSearchRow(row, spanish));
}

/** Resizes to at most 1024 px (JPEG), or `upload`'s size: base64 for the scan, and the small picture's own address in temporary storage. */
export async function preparePhoto(uri: string, width: number, height: number, upload: UploadSize = MEAL_UPLOAD): Promise<{ base64: string; uri: string }> {
  const context = ImageManipulator.manipulate(uri);
  const resize = fitWithin(width, height, upload.edge);
  if (resize) context.resize(resize);
  const image = await context.renderAsync();
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: upload.quality, base64: true });
  if (!saved.base64) throw new Error('No image data');
  return { base64: saved.base64, uri: saved.uri };
}

export type ScanResult =
  | { status: 'ok'; confident: boolean; guesses: PhotoGuess[] }
  | { status: 'limit'; scope: AiLimitScope }
  | { status: 'fallback' };

export async function scanPhoto(imageBase64: string): Promise<ScanResult> {
  try {
    const { data, error } = await getSupabase().functions.invoke('scan-photo', {
      timeout: AI_WAIT_MS['scan-photo'],
      body: { tz: deviceTimeZone(), lang: currentLanguage(), image_base64: imageBase64 },
    });
    if (error || !data) return { status: 'fallback' };
    if (data.status === 'ok') return { status: 'ok', confident: data.confident === true, guesses: (data.guesses ?? []) as PhotoGuess[] };
    if (data.status === 'limit') return { status: 'limit', scope: data.scope as AiLimitScope };
    return { status: 'fallback' };
  } catch {
    return { status: 'fallback' };
  }
}

export type BarcodeLookup = { status: 'found'; food: BarcodeFood } | { status: 'not_found' } | { status: 'error' };

const OFF_TIMEOUT_MS = 6000;

export async function lookupBarcode(code: string): Promise<BarcodeLookup> {
  if (!isBarcode(code)) return { status: 'not_found' };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), OFF_TIMEOUT_MS);
  try {
    const response = await fetch(
      `https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=product_name,generic_name,brands,serving_size,serving_quantity,nutriments`,
      { headers: { 'User-Agent': config.openFoodFactsUserAgent }, signal: controller.signal },
    );
    if (response.status === 404) return { status: 'not_found' };
    if (!response.ok) return { status: 'error' };
    const food = parseOpenFoodFacts(await response.json());
    return food ? { status: 'found', food } : { status: 'not_found' };
  } catch {
    return { status: 'error' };
  } finally {
    clearTimeout(timer);
  }
}
