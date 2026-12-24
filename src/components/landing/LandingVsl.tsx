"use client";

import { useEffect, useRef, useState } from "react";

// Film de présentation (24/12, Nathan : « une VSL ultra spectaculaire, droit
// au but »). Démarre sans le son quand il entre à l'écran ; un appui remet le
// film au début avec le son. Rien n'est téléchargé tant qu'il n'est pas proche.
export function LandingVsl({ src, poster }: { src: string; poster: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [near, setNear] = useState(false);
  const [sound, setSound] = useState(false);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const loader = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: "400px" });
    const player = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting && !still) void video.play().catch(() => {});
        else if (!e.isIntersecting) video.pause();
      },
      { threshold: 0.45 },
    );
    loader.observe(video);
    player.observe(video);
    return () => {
      loader.disconnect();
      player.disconnect();
    };
  }, [near]);

  function withSound() {
    const video = ref.current;
    if (!video) return;
    setNear(true);
    video.muted = false;
    video.currentTime = 0;
    setSound(true);
    void video.play().catch(() => {});
  }

  return (
    <section aria-label="Stageio en vidéo" style={{ maxWidth: 1120, margin: "0 auto", padding: "40px 14px 0" }}>
      <div style={{ position: "relative", borderRadius: 24, overflow: "hidden", aspectRatio: "16 / 9", background: "#07120d", boxShadow: "0 30px 70px rgba(11,122,67,.28)" }}>
        <video ref={ref} src={near ? src : undefined} poster={poster} muted={!sound} loop={!sound} playsInline controls={sound} preload="none" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
        {!sound && (
          <button type="button" onClick={withSound} aria-label="Regarder le film avec le son" style={{ position: "absolute", inset: 0, width: "100%", border: 0, background: "transparent", cursor: "pointer" }}>
            <span style={{ position: "absolute", right: 12, top: 12, display: "inline-flex", alignItems: "center", gap: 8, minHeight: 40, padding: "0 16px", borderRadius: 999, background: "#fff", color: "#132b33", fontWeight: 800, fontSize: 14 }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M11 5 6 9H3v6h3l5 4V5Z M15.5 9a4 4 0 0 1 0 6 M18.5 6.5a8 8 0 0 1 0 11" />
              </svg>
              Avec le son
            </span>
          </button>
        )}
      </div>
    </section>
  );
}
