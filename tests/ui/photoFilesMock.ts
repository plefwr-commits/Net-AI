// The phone's photo folder, for screen tests: what's kept, by name.

export const photoFolder = {
  kept: new Map<string, string>(),
  /** Temporary pictures thrown away. */
  dropped: [] as string[],
  /** Set to make storing fail (a full phone). */
  full: false,
  /** What fresh light makes of the next photo; null when it can't. */
  fresh: null as string | null,
  reset() {
    photoFolder.kept.clear();
    photoFolder.dropped = [];
    photoFolder.full = false;
    photoFolder.fresh = null;
  },
};
