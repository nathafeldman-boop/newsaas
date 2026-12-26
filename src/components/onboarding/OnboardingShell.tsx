import Image from "next/image";
import { BrandBar } from "@/components/onboarding/BrandBar";

// Cadre de l'inscription (26/12, Nathan : « sur PC ça prend pas tout l'écran »).
// Téléphone : comme avant, logo en tête puis les questions. À partir de
// 1024 px : l'écran entier, panneau vert à gauche et questions à droite.
export function OnboardingShell({ activeOffers, children }: { activeOffers: number | null; children: React.ReactNode }) {
  const offers = activeOffers && activeOffers >= 1000 ? (Math.floor(activeOffers / 1000) * 1000).toLocaleString("fr-FR") : null;
  return (
    <div className="flex flex-1 flex-col lg:flex-row">
      <aside
        className="hidden lg:sticky lg:top-0 lg:flex lg:h-dvh lg:w-[40%] lg:max-w-[720px] lg:shrink-0 lg:flex-col lg:justify-between lg:overflow-hidden lg:p-12 xl:p-16"
        style={{ background: "linear-gradient(150deg,var(--color-accent-800),var(--color-accent-700) 45%,var(--color-accent))", color: "#fff" }}
      >
        <Image src="/logo-fond-sombre.svg" alt="Stageio" width={190} height={55} priority unoptimized style={{ alignSelf: "flex-start" }} />
        <div>
          <p style={{ margin: 0, fontFamily: "var(--font-heading)", fontWeight: 800, fontSize: "clamp(32px, 3.2vw, 52px)", lineHeight: 1.08, letterSpacing: "-0.03em", textWrap: "balance" }}>
            Dis-nous ce que tu cherches, on trie les offres.
          </p>
          <p style={{ margin: "20px 0 0", fontSize: 18, lineHeight: 1.5, maxWidth: "36ch", color: "var(--color-accent-100)" }}>
            {offers ? `Plus de ${offers} offres sont en ligne. ` : ""}Tes réponses servent à te montrer d&apos;abord celles qui te vont.
          </p>
        </div>
        <Image src="/icon-mascotte.svg" alt="" width={150} height={150} unoptimized style={{ alignSelf: "flex-end", transform: "rotate(-6deg)" }} />
      </aside>
      <div className="flex flex-1 flex-col px-5 pb-6 lg:min-h-dvh lg:min-w-0 lg:px-12 lg:py-10 xl:px-20">
        <div className="mx-auto flex w-full max-w-lg flex-1 flex-col lg:max-w-3xl">
          <div className="lg:hidden">
            <BrandBar />
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}
