export const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** Text to a URL slug. Empty when the text has no Latin letters or digits, such as a Hindi title. */
export function slugify(text: string) {
  return text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f'’]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 80)
    .replace(/^-+|-+$/g, "");
}

export function slugOrRandom(text: string, prefix: string) {
  return slugify(text) || `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}
