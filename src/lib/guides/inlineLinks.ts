// Liens internes écrits dans le texte des guides : [libellé](/chemin).
// Uniquement vers une page du site (le chemin commence par un seul « / »).
const INLINE_LINK = /\[([^\]]+)\]\((\/(?!\/)[^)\s]*)\)/g;

export type TextPart = string | { label: string; href: string };

/** Découpe un texte en morceaux de texte et en liens (pur, testable). */
export function splitInlineLinks(text: string): TextPart[] {
  const parts: TextPart[] = [];
  let last = 0;
  for (const match of text.matchAll(INLINE_LINK)) {
    if (match.index > last) parts.push(text.slice(last, match.index));
    parts.push({ label: match[1], href: match[2] });
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

/** Même texte avec des adresses complètes, pour /llms-full.txt. */
export function absoluteInlineLinks(text: string, siteUrl: string): string {
  return text.replace(INLINE_LINK, (_, label: string, href: string) => `[${label}](${siteUrl}${href})`);
}
