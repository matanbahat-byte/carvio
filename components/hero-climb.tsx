"use client";

import { useEffect, useRef, useState } from "react";
import "./hero-climb.css";

/**
 * Decorative home-page hero animation: a person climbs a mint peak and plants the CARVIO flag.
 * Plays once when visible, stays on the final frame. Reduced motion shows the final still only.
 * The media box has a fixed aspect ratio, so nothing shifts while it loads.
 */
export function HeroClimb({ language }: { language: "he" | "en" }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (reduced || !video || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) {
        void video.play().catch(() => undefined);
        observer.disconnect();
      }
    }, { threshold: 0.35 });
    observer.observe(video);
    return () => observer.disconnect();
  }, [reduced]);

  const label = language === "he" ? "אדם מטפס על פסגה ונועץ בה דגל CARVIO" : "A person climbs a peak and plants the CARVIO flag";
  return (
    <div className="hero-climb" role="img" aria-label={label}>
      {reduced ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src="/7-carvio-hero-climb-poster.jpg" alt="" width={1600} height={900} decoding="async" />
      ) : (
        <video ref={videoRef} muted playsInline preload="none" poster="/7-carvio-hero-climb-poster.jpg" width={1600} height={900} aria-hidden="true" tabIndex={-1}>
          <source src="/8-carvio-hero-climb.webm" type="video/webm" />
          <source src="/9-carvio-hero-climb.mp4" type="video/mp4" />
        </video>
      )}
    </div>
  );
}
