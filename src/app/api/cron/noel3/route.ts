import { NextResponse, type NextRequest } from "next/server";
import { runNoel3, sendEveningTest, sendNoel3Test } from "@/lib/campaigns/noel3";
import { runPassageVie } from "@/lib/campaigns/passageVie";
import { runMotPerso } from "@/lib/campaigns/motPerso";

// Email de Noël à 3 € (24/12) : test à Nathan avant 8 h, puis salves (voir NOEL3_STEPS).
export const maxDuration = 300;

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (secret && request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  }
  try {
    const test = await sendNoel3Test();
    // Le test ne doit jamais empêcher la salve.
    const eveningTest = await sendEveningTest().catch(() => "echec" as const);
    if (eveningTest === "envoye" || eveningTest === "echec") console.log("noel3 test du soir", eveningTest);
    const mot = await runMotPerso().catch((e) => `echec: ${e instanceof Error ? e.message : e}`);
    if (mot.startsWith("envoye") || mot.startsWith("echec")) console.log("noel3 mot perso", mot);
    const passage = await runPassageVie().catch((e) => `echec: ${e instanceof Error ? e.message : e}`);
    if (passage.startsWith("envoye") || passage.startsWith("echec")) console.log("noel3 passage a vie", passage);
    const result = await runNoel3();
    if (test === "envoye" || test === "echec" || result.kind === "sent" || result.reason.startsWith("frein")) console.log("noel3", JSON.stringify({ test, ...result }));
    return NextResponse.json({ test, ...result });
  } catch (e) {
    console.error("noel3: erreur, rien envoyé", e instanceof Error ? e.message : e);
    return NextResponse.json({ kind: "skipped", reason: "erreur" }, { status: 503 });
  }
}
