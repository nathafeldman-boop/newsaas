import Image from "next/image";

// Logo en tête de chaque écran d'inscription (24/12, Nathan : « on a un beau
// logo, il faut vraiment le mettre plus en avant »).
export function BrandBar() {
  return (
    <div style={{ background: "linear-gradient(130deg,#0b7a43,var(--color-accent),#2fb06a)", borderRadius: "0 0 28px 28px", padding: "18px 20px 16px", marginBottom: 18, display: "flex", justifyContent: "center", boxShadow: "0 12px 30px color-mix(in srgb, var(--color-accent) 26%, transparent)" }}>
      <Image src="/logo-fond-sombre.svg" alt="Stageio" width={156} height={45} priority unoptimized />
    </div>
  );
}
