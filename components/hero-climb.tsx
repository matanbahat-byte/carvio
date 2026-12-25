"use client";

import { useEffect, useRef, useState } from "react";
import "./hero-climb.css";

/**
 * Decorative home-page hero animation: a person climbs a mint peak and plants the CARVIO flag.
 * Loops while visible: the picture fades out after the flag is planted, then the climb restarts and fades in.
 * Reduced motion shows the final still only. A fixed aspect ratio reserves space between the
 * signup button and headline, with the same placement in Hebrew and English.
 */
const HOLD_MS = 1300;
const FADE_MS = 650;

export function HeroClimb({ language }: { language: "he" | "en" }) {
  const boxRef = useRef<HTMLDivElement>(null);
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
    const box = boxRef.current;
    if (reduced || !video || !box) return;
    let visible = false;
    const timers: number[] = [];
    const restart = () => {
      video.currentTime = 0;
      if (visible) void video.play().catch(() => undefined);
      timers.push(window.setTimeout(() => {
        delete box.dataset.fade;
      }, 120));
    };
    // Hold on the planted flag, fade out, then restart the climb from the bottom.
    const ended = () => {
      timers.push(window.setTimeout(() => {
        box.dataset.fade = "1";
        timers.push(window.setTimeout(restart, FADE_MS));
      }, HOLD_MS));
    };
    video.addEventListener("ended", ended);
    const observer = typeof IntersectionObserver === "undefined" ? null : new IntersectionObserver(([entry]) => {
      visible = Boolean(entry?.isIntersecting);
      if (visible) void video.play().catch(() => undefined);
      else video.pause();
    }, { threshold: 0.35 });
    observer?.observe(video);
    if (!observer) void video.play().catch(() => undefined);
    return () => {
      video.removeEventListener("ended", ended);
      timers.forEach((t) => window.clearTimeout(t));
      observer?.disconnect();
      void visible;
    };
  }, [reduced]);

  const label = language === "he" ? "אדם מטפס על פסגה ונועץ בה דגל CARVIO" : "A person climbs a peak and plants the CARVIO flag";
  return (
    <div ref={boxRef} className="hero-climb" role="img" aria-label={label}>
      {reduced ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src="/carvio-hero-climb-poster.jpg" alt="" width={1600} height={900} decoding="async" />
      ) : (
        <video ref={videoRef} muted playsInline preload="none" poster="/carvio-hero-climb-poster.jpg" width={1600} height={900} aria-hidden="true" tabIndex={-1}>
          <source src="/carvio-hero-climb.webm" type="video/webm" />
          <source src="/carvio-hero-climb.mp4" type="video/mp4" />
        </video>
      )}
    </div>
  );
}

