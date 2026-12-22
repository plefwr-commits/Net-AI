// Your meal photos: the real ones you take, kept only on your phone. Plain
// strings and small functions, no imports.

const photos = (n: number) => (n === 1 ? '1 photo' : `${n} photos`);

export const photosCopy = {
  // ---------- The wall of plates, from Settings and Progress
  title: 'Your plates',
  subtitle: 'Every meal you snapped. They live on this phone and nowhere else.',
  openDetail: (n: number) => (n === 0 ? 'Snap a meal and it shows up here.' : `${photos(n)}, only on this phone`),
  seeAll: 'See them all',
  emptyTitle: 'Your wall starts with one plate',
  emptyBody: 'Snap your next meal. Its photo goes on your day, in your cookbook and up here.',
  snapMeal: 'Snap a meal',
  back: 'Back',
  keep: 'Keep my meal photos',
  keepDetail: 'On: a photo you take stays with its meal, only on this phone. Off: it is read once, then dropped.',
  keepsLatest: (n: number) => `Net AI keeps your latest ${n}.`,
  removeAll: 'Delete all my photos',
  removeAllConfirm: (n: number) => `Tap again to delete ${photos(n)}`,

  // ---------- Restaurant finish: the person's own food on fine ceramic, in soft light
  freshLight: 'Restaurant finish',
  freshToggle: 'Restaurant finish on my photos',
  freshDetail: 'Your own food on a fine white plate, in soft light. Only stray crumbs go, and nothing is added. When it is hard to tell where the food ends, your own plate stays, just cleaner. All on this phone.',
  relight: 'Give it the restaurant finish',
  relightLeave: 'Leave it as it was',
  relightFailed: 'This one stays as it is.',

  // ---------- One photo
  of: (name: string) => `Your photo of ${name}`,
  see: 'See the photo',
  remove: 'Delete this photo',
  removeConfirm: 'Tap again to delete it',

  // ---------- While logging
  onlyHere: 'Stays on this phone',
  leaveOut: "Don't keep this photo",
  carried: 'Your photo goes with whatever you pick.',
  another: 'Take another photo',
  fromLibrary: 'Choose a photo you took',
  flashOn: 'Turn the flash on',
  flashOff: 'Turn the flash off',

  // ---------- A photo for a meal or a dish that has none
  add: 'Add a photo',
  change: 'Change the photo',
  snapTitle: 'Snap your plate',
  snapDetail: 'It stays on this phone, and no AI looks at it.',
  snap: 'Snap',
  keepIt: 'Keep it',
  failed: "That photo didn't work. Try once more.",
  chefTitle: 'Snap your plate',
  chefDetail: 'You made it. Give it a spot in your cookbook.',
};
