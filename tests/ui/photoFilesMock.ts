// The phone's photo folder, for screen tests: what's kept, by name.

export const photoFolder = {
  kept: new Map<string, string>(),
  /** Temporary pictures thrown away. */
  dropped: [] as string[],
  /** Set to make storing fail (a full phone). */
  full: false,
  reset() {
    photoFolder.kept.clear();
    photoFolder.dropped = [];
    photoFolder.full = false;
  },
};
