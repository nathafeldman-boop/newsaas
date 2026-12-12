import assert from "node:assert/strict";
import { schoolStageLabel, stripGenderMark } from "../src/lib/seo/offerTitleParts";

assert.equal(stripGenderMark("Secrétaire Médicale - Alternance (H/F)"), "Secrétaire Médicale - Alternance");
assert.equal(stripGenderMark("Stage Assistant(e) de recrutement (F/H)"), "Stage Assistant(e) de recrutement");
assert.equal(stripGenderMark("Stage - Ingénieur/e Cybersécurité - Le Plessis-Robinson / Rungis H/F"), "Stage - Ingénieur/e Cybersécurité - Le Plessis-Robinson / Rungis");
assert.equal(stripGenderMark("Auxiliaire de vie (H/F)"), "Auxiliaire de vie");
assert.equal(stripGenderMark("Boulanger / Boulangère H/F/X"), "Boulanger / Boulangère");
assert.equal(stripGenderMark("Chargé(e) de développement RH F/H (H/F)"), "Chargé(e) de développement RH");
assert.equal(stripGenderMark("Ingénieur/e Cybersécurité"), "Ingénieur/e Cybersécurité", "ne touche pas aux autres barres obliques");
assert.equal(stripGenderMark("(H/F)"), "(H/F)", "jamais de titre vide");
assert.equal(schoolStageLabel(["3e"]), "Stage de 3e");
assert.equal(schoolStageLabel(["seconde"]), "Stage de seconde");
assert.equal(schoolStageLabel(["3e", "seconde", "premiere", "bac_pro"]), "Stage de 3e ou de seconde");
assert.equal(schoolStageLabel(null), "Stage d'observation");
console.log("offer-title-parts ok");
