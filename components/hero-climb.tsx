"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import "./hero-climb.css";

/**
 * Decorative home-page hero animation: a person climbs a mint peak and plants the CARVIO flag.
 * Loops while visible: the picture fades out after the flag is planted, then the climb restarts and fades in.
 * Reduced motion shows the final still only. The media box has a fixed aspect ratio and is absolutely
 * positioned, so nothing shifts while it loads. Its height is aligned to the green headline line, so the
 * climber and flag sit at the same place relative to the text in English and Hebrew, on desktop and mobile.
 */
// The planted flag cloth ends at this fraction of the frame height. The picture is placed so that line sits
// just above the headline block (above the small kicker pill when it is shown), so the CARVIO lettering on the
// flag is not hidden behind the headline text.
// The frame is anchored with its bottom edge just above the headline block (above the small kicker pill
// when it is shown), so the climb never overlaps the headline text in either language.
const FRAME_BOTTOM = 1;
const FLAG_GAP_PX = 12;
const HOLD_MS = 1300;
const FADE_MS = 650;

export function HeroClimb({ language, pausable = false, summit = false }: { language: "he" | "en"; pausable?: boolean; summit?: boolean }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [reduced, setReduced] = useState(false);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (summit) return;
    const box = boxRef.current;
    const copy = box?.closest(".welcome-copy") as HTMLElement | null;
    if (!box || !copy) return;
    const align = () => {
      const heading = copy.querySelector("h1") as HTMLElement | null;
      if (!heading) return;
      const kicker = heading.previousElementSibling as HTMLElement | null;
      const anchor = kicker && kicker !== box && kicker.getBoundingClientRect().height > 0 ? kicker : heading;
      const copyRect = copy.getBoundingClientRect();
      const anchorRect = anchor.getBoundingClientRect();
      if (!anchorRect.height) return;
      const top = anchorRect.top - copyRect.top - FLAG_GAP_PX - box.offsetHeight * FRAME_BOTTOM;
      box.style.setProperty("--hero-top", `${Math.round(top)}px`);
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
  }, [language, reduced, summit]);

  useEffect(() => {
    const video = videoRef.current;
    const box = boxRef.current;
    if (reduced || !video || !box) return;
    if (paused) { video.pause(); return; }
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
      delete box.dataset.fade;
    };
  }, [reduced, paused]);

  const poster = summit ? "/carvio-summit.webp" : "/carvio-hero-climb-poster.jpg";
  const asset = summit ? "/carvio-summit" : "/carvio-hero-climb";
  const width = summit ? 1008 : 1600;
  const height = summit ? 364 : 900;
  const label = language === "he" ? "אדם מטפס על פסגה ונועץ בה דגל CARVIO" : "A person climbs a peak and plants the CARVIO flag";
  const action = paused ? (language === "he" ? "הפעלת האנימציה" : "Play animation") : (language === "he" ? "השהיית האנימציה" : "Pause animation");
  return (<>
    <div ref={boxRef} className="hero-climb" role="img" aria-label={label}>
      {reduced ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={poster} alt="" width={width} height={height} decoding="async" />
      ) : (
        <video ref={videoRef} muted playsInline preload="none" poster={poster} width={width} height={height} aria-hidden="true" tabIndex={-1}>
          <source src={`${asset}.webm`} type="video/webm" />
          <source src={`${asset}.mp4`} type="video/mp4" />
        </video>
      )}
    </div>
    {pausable && !reduced && <button className="home-climb-motion" type="button" aria-label={action} onClick={() => setPaused(value => !value)}>{paused ? <Play aria-hidden="true" size={10} /> : <Pause aria-hidden="true" size={10} />}</button>}
  </>);
}

