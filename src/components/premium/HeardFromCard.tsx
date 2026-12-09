"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { HEARD_FROM_OPTIONS } from "@/lib/onboarding/options";

// « Tu nous as connus comment ? » (9/12, Nathan : à poser après le paywall,
// plus dans l'onboarding). Même événement heard_from qu'avant, lu par
// l'admin (Canaux).
export function HeardFromCard({ userId }: { userId: string }) {
  const [picked, setPicked] = useState<string | null>(null);

  async function pick(source: string) {
    setPicked(source);
    const { error } = await createClient().from("user_events").insert({ user_id: userId, event_type: "heard_from", metadata: { source } });
    if (error) console.error("heard_from après paiement non noté", error.message);
  }

  return (
    <section className="card" style={{ marginTop: 20, padding: "14px 16px" }}>
      <p style={{ margin: 0, fontSize: 14.5, fontWeight: 700 }}>{picked ? "Merci !" : "Une dernière question : tu nous as connus comment ?"}</p>
      {!picked && (
        <div className="flex flex-wrap gap-2" style={{ marginTop: 10 }}>
          {HEARD_FROM_OPTIONS.map((o) => (
            <button
              key={o.value}
              type="button"
              onClick={() => void pick(o.value)}
              style={{ minHeight: 40, padding: "8px 12px", borderRadius: 999, border: "1px solid var(--color-divider)", background: "var(--color-bg)", fontSize: 13, fontWeight: 600, cursor: "pointer", color: "inherit" }}
            >
              {o.icon} {o.value}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
