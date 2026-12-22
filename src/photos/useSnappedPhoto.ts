// The picture a screen is holding before anything is logged. Whatever isn't
// kept is thrown away: a photo that's taken again, left out, or left behind
// when the screen closes, in both looks.

import { useCallback, useEffect, useRef, useState } from 'react';

import { dropPhoto, keepPhoto, type SnappedPhoto } from './mealPhotos.ts';

export interface SnappedPhotoHolder {
  photo: SnappedPhoto | null;
  setPhoto: (photo: SnappedPhoto | null) => void;
  /** The same picture with the restaurant finish, once it's ready. Dropped if that picture is no longer held. */
  setFresh: (uri: string, fresh: string | null) => void;
  /** Hands the picture over to a meal. */
  keep: (meal: { mealId: string | null; name: string; at?: string }) => void;
}

export function useSnappedPhoto(): SnappedPhotoHolder {
  const [photo, show] = useState<SnappedPhoto | null>(null);
  const held = useRef<SnappedPhoto | null>(null);
  const open = useRef(true);

  useEffect(() => {
    open.current = true;
    return () => {
      open.current = false;
      if (held.current) dropPhoto(held.current);
      held.current = null;
    };
  }, []);

  const setPhoto = useCallback((next: SnappedPhoto | null) => {
    if (!open.current) {
      if (next) dropPhoto(next);
      return;
    }
    if (held.current) dropPhoto(held.current);
    held.current = next;
    show(next);
  }, []);

  const setFresh = useCallback((uri: string, fresh: string | null) => {
    if (fresh === null) return;
    if (held.current?.uri !== uri) {
      dropPhoto({ uri: fresh });
      return;
    }
    held.current = { ...held.current, fresh };
    show(held.current);
  }, []);

  const keep = useCallback((meal: { mealId: string | null; name: string; at?: string }) => {
    const taken = held.current;
    if (!taken) return;
    held.current = null;
    void keepPhoto(taken, meal);
  }, []);

  return { photo, setPhoto, setFresh, keep };
}
