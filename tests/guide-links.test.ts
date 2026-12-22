import assert from "node:assert/strict";
import { GUIDES } from "../src/lib/guides/guidesData";
import { absoluteInlineLinks, splitInlineLinks } from "../src/lib/guides/inlineLinks";

assert.deepEqual(splitInlineLinks("a [b](/c) d"), ["a ", { label: "b", href: "/c" }, " d"]);
assert.deepEqual(splitInlineLinks("sans lien"), ["sans lien"]);
// Jamais de lien vers l'extérieur.
assert.deepEqual(splitInlineLinks("[x](https://a.fr) [y](//a.fr)"), ["[x](https://a.fr) [y](//a.fr)"]);
assert.equal(absoluteInlineLinks("[b](/c)", "https://s.fr"), "[b](https://s.fr/c)");

// Chaque lien vers un guide mène à un guide qui existe, jamais à lui-même ; et un lien n'est écrit que là où il est affiché.
const slugs = new Set(GUIDES.map((g) => g.slug));
const received = new Map<string, number>();
for (const g of GUIDES) {
  for (const r of g.related ?? []) assert.ok(slugs.has(r) && r !== g.slug, `${g.slug} -> ${r}`);
  for (const text of g.sections.flatMap((s) => [...(s.paragraphs ?? []), ...(s.list ?? [])])) {
    for (const part of splitInlineLinks(text)) {
      if (typeof part === "string") {
        assert.ok(!part.includes("](/"), `lien mal écrit : ${g.slug}`);
        continue;
      }
      const target = part.href.match(/^\/guides\/([^/]+)$/)?.[1];
      if (!target) continue;
      assert.ok(slugs.has(target) && target !== g.slug, `${g.slug} -> ${part.href}`);
      received.set(target, (received.get(target) ?? 0) + 1);
    }
  }
  const plain = [g.title, g.metaDescription, ...g.intro, ...g.sections.flatMap((s) => [s.heading, ...(s.table?.rows.flat() ?? [])]), ...(g.faq ?? []).flatMap((f) => [f.q, f.a])];
  assert.ok(plain.every((t) => !t.includes("](/")), `lien hors du texte : ${g.slug}`);
}
// Les 3 guides poussés le 23/12 restent reliés aux autres.
for (const slug of ["alternance-a-distance", "temps-de-travail-apprenti", "quand-chercher-son-alternance"]) assert.ok((received.get(slug) ?? 0) >= 2, slug);

console.log("guide-links: ok");
