"use client";

import { useEffect, useRef, useState } from "react";
import "./hero-climb.css";

/**
 * Decorative home-page hero animation: a person climbs a mint peak and plants the CARVIO flag.
 * Loops while visible: the picture fades out after the flag is planted, then the climb restarts and fades in.
 * Reduced motion shows the final still only. The media box has a fixed aspect ratio and is absolutely
 * positioned, so nothing shifts while it loads. Its height is aligned to the green headline line, so the
 * climber and flag sit at the same place relative to the text in English and Hebrew, on desktop and mobile.
 */
// Where the climber and flag sit in the final frame, as a fraction of the frame height.
const FLAG_CENTER = 0.27;
const FADE_SECONDS = 0.6;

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
    const box = boxRef.current;
    const copy = box?.closest(".welcome-copy") as HTMLElement | null;
    if (!box || !copy) return;
    const align = () => {
      const line = copy.querySelector("h1 span") as HTMLElement | null;
      if (!line) return;
      const copyRect = copy.getBoundingClientRect();
      const lineRect = line.getBoundingClientRect();
      if (!lineRect.height) return;
      const center = lineRect.top - copyRect.top + lineRect.height / 2;
      box.style.setProperty("--hero-top", `${Math.round(center - box.offsetHeight * FLAG_CENTER)}px`);
    };
    align();
    window.addEventListener("resize", align);
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(align);
    observer?.observe(copy);
    void document.fonts?.ready.then(align);
    return () => {
      window.removeEventListener("resize", align);
      observer?.disconnect();
    };
  }, [language, reduced]);

  useEffect(() => {
    const video = videoRef.current;
    const box = boxRef.current;
    if (reduced || !video || !box) return;
    let visible = false;
    const fadeStart = () => {
      if (video.duration && video.duration - video.currentTime < FADE_SECONDS) box.dataset.fade = "1";
    };
    const restart = () => {
      video.currentTime = 0;
      void video.play().catch(() => undefined);
      window.setTimeout(() => {
        delete box.dataset.fade;
      }, 120);
    };
    video.addEventListener("timeupdate", fadeStart);
    video.addEventListener("ended", restart);
    const observer = typeof IntersectionObserver === "undefined" ? null : new IntersectionObserver(([entry]) => {
      visible = Boolean(entry?.isIntersecting);
      if (visible) void video.play().catch(() => undefined);
      else video.pause();
    }, { threshold: 0.35 });
    observer?.observe(video);
    if (!observer) void video.play().catch(() => undefined);
    return () => {
      video.removeEventListener("timeupdate", fadeStart);
      video.removeEventListener("ended", restart);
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

