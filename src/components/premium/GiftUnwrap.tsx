import { GIFT_BOW } from "@/components/premium/giftBow";

// Papier cadeau qui s'ouvre sur la page des prix (23/12, Nathan : « une
// animation d'une demi-seconde, qu'il n'y ait pas de friction »). Purement
// décoratif et en CSS (globals.css, .gift-*) : rendu par le serveur, il est là
// dès la première image, ne bloque aucun clic et disparaît sans JavaScript.
// Rien si la personne a demandé moins d'animations.
export function GiftUnwrap() {
  return (
    <div className="gift-wrap" aria-hidden>
      <div className="gift-half gift-left" />
      <div className="gift-half gift-right" />
      <div className="gift-ribbon-v" />
      {/* eslint-disable-next-line @next/next/no-img-element -- image en ligne (data:), rien à optimiser */}
      <img className="gift-bow" src={GIFT_BOW} width={260} height={202} alt="" />
    </div>
  );
}
