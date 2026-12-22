// A dish's own short name: "Chicken pesto flatbread pizza" and "chicken pesto
// flatbread pizza " are the same dish. The cookbook files its recipes under it,
// and the phone uses it to show your photo of a dish wherever that dish turns up.

const NAME_MAX = 80;

/** "chicken-pesto-flatbread-pizza" (accents dropped, lower case), or null when there's nothing to name. */
export function dishSlug(name: string): string | null {
  const slug = name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, NAME_MAX)
    .replace(/-+$/g, '');
  return slug.length >= 2 ? slug : null;
}
