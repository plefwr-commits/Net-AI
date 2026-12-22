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

## Fresh light (Part 3b)

Phone photos of dinner are dim, yellow and half table. Each one is relit on the phone
the moment it is taken, while the scan reads the untouched photo:

- `src/photos/foodLook.ts` reads a 64 px copy: what white is (usually the plate, also
  under yellow bulbs or in blue shade), how much light is missing, where the food is.
- `src/photos/foodStudio.ts` draws it again on the graphics chip: more light with soft
  highlights, a clean white plate, crisper and richer food, fresher greens, a tighter
  crop (never less than about half of either side), and a soft, light table around it.
  A very dark, grainy photo is smoothed instead of sharpened.
- `src/photos/developPhoto.native.ts` (expo-gl) and `developPhoto.ts` (the browser)
  load and save the picture; `freshen.ts` gives up after 5 seconds and keeps the photo.
- The "Fresh light" chip on a new photo shows it as the camera took it, and the choice
  sticks. The same switch is on Your plates. An older photo gets "Give it fresh light",
  which shows the result first and swaps it only on "Keep it".

Only one look is kept. Nothing is drawn in or generated.

## A clean plate (Part 3c)

What a food photographer does with a cloth before the picture, done on the phone
(`src/photos/plateMap.ts` finds it, `foodStudio.ts` wipes it):

- **Crumbs, drips and stains** on the bare plate are covered with the plate's own color
  from right around them. A crumb is smaller than a pea. A slightly bigger bit counts only
  when it's the color of something far bigger on the plate, so a lone blueberry stays.
- **Lots of bits stay.** Seeds, sprinkles and chopped herbs are the dish.
- **The table** around the plate goes clean and warm, with the plate's soft shadow on it,
  and slivers of it are trimmed off the sides. A wooden table goes pale and out of focus,
  or stays as it is when it fills much of the photo. Food that hangs over the edge is never
  covered: the table is judged slice by slice around the plate, and a slice where food
  reaches the edge is left alone, with its neighbors. Small leftovers stay natural too, since
  a half-cleaned corner looks torn. A dark tray rim is trimmed off where no food is in the
  way, never painted over.
- **The crop** holds every bit of food that was in the photo, down to the last leaf. Part 3b
  could cut off what lay furthest out.
- **Dark food** near the side of a photo (berries, olives, black grapes) is no longer
  softened as if it were table. Part 3b could nibble at its edges.
- **The food** gets crisper (not the plate), pale food keeps its shape, and an orange yolk
  stays orange. A photo that was already well lit gets a light touch.

When it isn't sure, it leaves things alone. Checked by eye on 60 plates from Nutrition5k and 44
everyday photos from Open Images. It adds about a quarter of a second to the relighting
(measured on a computer with its fast compiler off, to be closer to a phone).

What it can't do is move food around the plate: that would mean redrawing the meal, and
then it wouldn't be the person's meal anymore.

## What was removed

The `food-image` Edge Function, its server code, the drawing counts table
(`food_image_usage`) and `claim_food_image`, and the OpenAI line in the privacy policy.

By hand, in Supabase: delete the old `food-image` function and the `OPENAI_API_KEY`
secret, and empty the public `food-images` bucket (dish pictures only, no one's name).
