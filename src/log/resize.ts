// Photos are resized on the phone to at most 1024 px on their longest side
// (JPEG) before upload. A page of a menu keeps more, so its small print can be read.

export const MAX_UPLOAD_EDGE_PX = 1024;
export const UPLOAD_JPEG_QUALITY = 0.7;

export interface UploadSize {
  edge: number;
  quality: number;
}
export const MEAL_UPLOAD: UploadSize = { edge: MAX_UPLOAD_EDGE_PX, quality: UPLOAD_JPEG_QUALITY };
export const MENU_UPLOAD: UploadSize = { edge: 1568, quality: 0.8 };

/**
 * The resize to ask for, or null when the photo is already small enough. Only the
 * long side is named, and the other one isn't there at all: the web version of
 * expo-image-manipulator reads a null side as 0 and fails.
 */
export function fitWithin(
  width: number,
  height: number,
  max: number = MAX_UPLOAD_EDGE_PX,
): { width: number } | { height: number } | null {
  if (width <= max && height <= max) return null;
  return width >= height ? { width: max } : { height: max };
}
