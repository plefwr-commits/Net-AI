// Photos are resized on the phone to at most 1024 px on their longest side
// (JPEG) before upload.

export const MAX_UPLOAD_EDGE_PX = 1024;
export const UPLOAD_JPEG_QUALITY = 0.7;

/** The resize to ask for, or null when the photo is already small enough. */
export function fitWithin(
  width: number,
  height: number,
  max: number = MAX_UPLOAD_EDGE_PX,
): { width: number; height: null } | { width: null; height: number } | null {
  if (width <= max && height <= max) return null;
  return width >= height ? { width: max, height: null } : { width: null, height: max };
}
