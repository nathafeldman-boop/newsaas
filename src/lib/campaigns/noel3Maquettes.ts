import { unsubscribeUrlFor } from "@/lib/resend/unsubscribe";
import { goLink } from "@/lib/premium/goLink";
import { escapeHtml, firstName, type CampaignProfile, type RenderedEmail } from "@/lib/campaigns/relanceOffres";
import { NOEL3_OFFERS, NOEL3_PERCENT, type Noel3Plan } from "@/lib/campaigns/noel3Offer";
import { SITE_URL } from "@/lib/site";

// Soir du 24/12 (Nathan : « sélectionne 3 maquettes, 1000 pour chacune ») :
// les maquettes 1, 14 et 17, mêmes prix que l'email du matin. Une personne sur
// trois reçoit chacune, pour comparer les ventes (utm_campaign par maquette).
export type EveningDesign = "calendrier" | "piege" | "avie";
export const EVENING_DESIGNS: readonly EveningDesign[] = ["calendrier", "piege", "avie"];

type Copy = { subject: string; preheader: string; image: string; alt: string; title: string; paragraphs: string[]; plans: readonly Noel3Plan[] };

function copyOf(design: EveningDesign, name: string | null): Copy {
  if (design === "calendrier") {
    return {
      subject: name ? `${name}, il te reste une case à ouvrir` : "Il te reste une case à ouvrir",
      preheader: "La 24. Et cette fois, c'est pas du chocolat.",
      image: "noel-calendrier.jpg",
      alt: "Calendrier de l'avent, la dernière case à 3 €",
      title: name ? `Il reste une case, ${name}.` : "Il te reste une case.",
      paragraphs: ["Les autres cases, c'était du chocolat. La tienne vaut mieux que ça.", "Ce soir à table, quelqu'un va te demander : **« Alors, t'as trouvé ? »**", "Cette année, offre-toi de quoi trouver ton taf."],
      plans: ["monthly", "quarterly", "lifetime"],
    };
  }
  if (design === "piege") {
    return {
      subject: "3 €, il est où le piège ?",
      preheader: "On t'écrit tout, même le prix d'après.",
      image: "noel-biscuit.jpg",
      alt: "3 € en biscuits de Noël",
      title: "3 €, et zéro ingrédient caché.",
      paragraphs: ["À 3 €, c'est normal de chercher le piège.", "**Voilà la recette complète : 3 € le premier mois, puis 9,99 € par mois.**", "Tu arrêtes quand tu veux, depuis ton profil."],
      plans: ["monthly", "quarterly", "lifetime"],
    };
  }
  // Envoyée le 24/12 à 56 €, image comprise ; ne repart plus. Le bouton ouvre Stripe à 32 €.
  return {
    subject: "Stageio à vie, payé une seule fois",
    preheader: "56 €, un seul paiement, aucun renouvellement.",
    image: "noel-carte.jpg",
    alt: "Carte cadeau Stageio, accès à vie à 56 €",
    title: "C'est Noël toute la vie.",
    paragraphs: ["Le stage, puis l'alternance, puis le premier CDI : tu vas chercher plus d'une fois.", "**Là, tu paies 56 € une fois, et tu gardes Stageio à vie.**", "Pas d'abonnement, pas de prélèvement surprise."],
    plans: ["lifetime", "monthly", "quarterly"],
  };
}

const PLAN: Record<Noel3Plan, { name: string; line: string; then: string; button: string }> = {
  monthly: { name: "1 mois", line: "C'est Noël jusqu'en janvier.", then: `puis ${NOEL3_OFFERS.monthly.full}/mois, sans engagement`, button: "Je prends mon mois à 3 €" },
  quarterly: { name: "3 mois", line: "C'est Noël pendant 3 mois.", then: `puis ${NOEL3_OFFERS.quarterly.full} tous les 3 mois`, button: "Je prends 3 mois à 6 €" },
  lifetime: { name: "À vie", line: "C'est Noël toute la vie.", then: "un seul paiement, et plus rien après", button: "Je prends l'accès à vie" },
};

const BG = "#f4ece2";
const SERIF = "font-family:Fraunces,Georgia,'Times New Roman',serif;";
const SANS = "font-family:Inter,Arial,Helvetica,sans-serif;";
const nb = (s: string) => escapeHtml(s).replace(/« /g, "«&nbsp;").replace(/ (€|%|:|\?|!|»)/g, "&nbsp;$1");
const rich = (s: string) => nb(s).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");

function card(plan: Noel3Plan, first: boolean, link: string): string {
  const o = NOEL3_OFFERS[plan];
  const p = PLAN[plan];
  const button = first ? "background:#a50d1f;color:#ffffff" : "background:#ffffff;color:#a50d1f";
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:separate"><tr><td bgcolor="#ffffff" style="background:#ffffff;border:${first ? "2px solid #a50d1f" : "1px solid #e6dac9"};border-radius:18px;padding:18px">
<div style="${SERIF}font-size:20px;font-weight:600;line-height:1.2;color:#1c2a24">${p.name}</div>
<div style="${SERIF}font-size:${first ? 46 : 36}px;font-weight:600;line-height:1.15;color:#a50d1f">${nb(o.first)}${o.coupon ? ` <s style="${SANS}font-size:17px;font-weight:normal;color:#68746d">${nb(o.full)}</s> <span style="${SANS}font-size:14px;font-weight:bold;color:#a50d1f">-${NOEL3_PERCENT}&nbsp;%</span>` : ""}</div>
<div style="${SANS}font-size:15.5px;font-weight:bold;line-height:1.45;color:#1c2a24">${escapeHtml(p.line)}</div>
<div style="${SANS}font-size:15px;line-height:1.45;color:#55625b;margin-bottom:14px">${nb(p.then)}</div>
<a href="${escapeHtml(link)}" style="${SANS}display:block;${button};border:1px solid #a50d1f;border-radius:12px;padding:15px 8px;font-size:16px;font-weight:bold;line-height:1.3;text-align:center;text-decoration:none">${nb(p.button)}</a>
</td></tr></table><div style="height:12px;line-height:12px;font-size:12px">&nbsp;</div>`;
}

export function renderEveningEmail(design: EveningDesign, p: Pick<CampaignProfile, "id" | "full_name">, now: number): RenderedEmail {
  const c = copyOf(design, firstName(p.full_name));
  const unsubscribeUrl = unsubscribeUrlFor(p.id);
  const link = (plan: Noel3Plan) => goLink(p.id, plan, `utm_source=email&utm_medium=relance&utm_campaign=noel3-soir-${design}&auto=1`, now);
  const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(c.subject)}</title></head>
<body style="margin:0;padding:0;background:${BG}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${escapeHtml(c.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${BG}" style="background:${BG}"><tr><td align="center">
<!--[if mso]><table role="presentation" width="480" cellpadding="0" cellspacing="0"><tr><td><![endif]-->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;margin:0 auto">
<tr><td><img src="${SITE_URL}/emails/${c.image}" width="480" alt="${escapeHtml(c.alt)}" style="display:block;width:100%;height:auto;border:0;${SERIF}font-size:24px;color:#1c2a24"></td></tr>
<tr><td align="center" style="padding:8px 24px 0">
<h1 style="${SERIF}font-size:32px;font-weight:600;line-height:1.15;color:#1c2a24;margin:0 0 16px">${nb(c.title)}</h1>
${c.paragraphs.map((t) => `<p style="${SANS}font-size:17px;line-height:1.5;color:#1c2a24;margin:0 0 12px">${rich(t)}</p>`).join("\n")}
</td></tr>
<tr><td align="center" style="padding:18px 24px 16px"><div style="${SERIF}font-size:26px;font-weight:600;line-height:1.2;color:#1c2a24">Choisis ton cadeau</div><div style="${SANS}font-size:15px;line-height:1.5;color:#55625b;margin-top:4px">Jusqu'au 31 décembre à minuit</div></td></tr>
<tr><td style="padding:0 16px">${c.plans.map((plan, i) => card(plan, i === 0, link(plan))).join("\n")}</td></tr>
<tr><td align="center" style="padding:8px 24px 34px">
<div style="${SANS}font-size:14.5px;line-height:1.5;color:#55625b">Le bon prix est déjà appliqué quand tu cliques.</div>
<div style="${SANS}font-size:17px;line-height:1.5;color:#1c2a24;margin:22px 0">Joyeux Noël,<br>Nathan, de Stageio</div>
<div style="${SANS}font-size:12.5px;line-height:1.6;color:#55625b">Paiement sécurisé par Stripe. Tu reçois cet email parce que tu as un compte sur stageio.fr.<br><a href="${escapeHtml(unsubscribeUrl)}" style="color:#55625b;text-decoration:underline">Ne plus recevoir ces emails</a></div>
</td></tr></table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table></body></html>`;
  const text = [
    c.title,
    "",
    ...c.paragraphs.map((t) => t.replaceAll("**", "")),
    "",
    "Choisis ton cadeau, jusqu'au 31 décembre à minuit :",
    "",
    ...c.plans.flatMap((plan) => [`${PLAN[plan].name} : ${NOEL3_OFFERS[plan].first}, ${PLAN[plan].then}.`, link(plan), ""]),
    "Le bon prix est déjà appliqué quand tu cliques.",
    "",
    "Joyeux Noël,",
    "Nathan, de Stageio",
    "",
    "Tu reçois cet email parce que tu as un compte sur stageio.fr.",
    `Ne plus recevoir ces emails : ${unsubscribeUrl}`,
  ].join("\n");
  return { subject: c.subject, html, text };
}
