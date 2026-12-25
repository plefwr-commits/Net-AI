// Photos sent to Claude (photo scan, Menu Scan): JPEGs the phone resized, a meal
// to at most 1024 px and a page of a menu to 1568 px, as base64. Never stored.

/** Either is well under this; anything bigger was not resized. */
export const MAX_IMAGE_BASE64_CHARS = 3_000_000;
/** Every JPEG starts with FF D8 FF, which is "/9j/" in base64. */
const JPEG_BASE64_PREFIX = '/9j/';

export function isUsableJpeg(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length > 100 &&
    value.length <= MAX_IMAGE_BASE64_CHARS &&
    value.startsWith(JPEG_BASE64_PREFIX) &&
    /^[A-Za-z0-9+/]+={0,2}$/.test(value)
  );
}
