import Link from "next/link";
import { splitInlineLinks } from "@/lib/guides/inlineLinks";

export function GuideText({ text }: { text: string }) {
  return splitInlineLinks(text).map((part, i) =>
    typeof part === "string" ? (
      part
    ) : (
      <Link key={i} href={part.href}>
        {part.label}
      </Link>
    ),
  );
}
