# Premium Part 3: your own meal photos

December 22, 2026. Net AI showed pictures of food drawn by an AI. They are gone. A
meal shows the photo the person took, and a dish they have snapped before shows that
photo everywhere it turns up. Nothing is generated.

## Where photos live

Only on the person's own phone (on the web link, in that browser's own storage).

- `src/photos/photoIndex.ts`: the list and its rules. One photo per meal, the latest
  500, newest first. A dish is matched by its name, however it is typed.
- `src/photos/photoFiles.native.ts` / `photoFiles.ts`: the files, in the app's own
  folder on a phone or in IndexedDB on the web.
- `src/photos/mealPhotos.ts`: the store and the hooks screens use (`useMealPhoto`,
  `useDishPhoto`, `useMealPhotos`).

A photo is never uploaded to keep, never in a share picture, a report or a crew, and
never counted in usage events. A scan still sends a shrunk copy to be read once, as
before; the server never stores it. The camera's full-size original, a photo that is
left out, and a menu photo are all thrown away.

Photos go when their meal is deleted, when one or all are deleted from Your plates, and
with Delete account. A guest who signs in keeps theirs. "Keep my meal photos" (on by
default) turns the whole thing off.

## Where they show

- **Logging:** the photo freezes while it is read, sits on top of the confirm step
  ("Stays on this phone", with a close button to leave it out), and follows along to a
  search or a barcode if the guess was wrong.
- **Home and the day sheet:** each meal starts with its photo. Tap it to see it big,
  tap the meal to change the portion or add a photo later (no AI looks at that one).
- **Your usuals, day recap, Week Wrapped, cookbook, Chef mode, Next stop, meal ideas,
  Craving Flip, tonight's plan:** the person's photo of that dish, when there is one.
  Without one, each card is laid out around the dish's name and numbers.
- **Chef mode, plated:** an empty frame, "Snap your plate".
- **Your plates** (Settings and Progress): every photo by month.

## What was removed

The `food-image` Edge Function, its server code, the drawing counts table
(`food_image_usage`) and `claim_food_image`, and the OpenAI line in the privacy policy.

By hand, in Supabase: delete the old `food-image` function and the `OPENAI_API_KEY`
secret, and empty the public `food-images` bucket (dish pictures only, no one's name).
