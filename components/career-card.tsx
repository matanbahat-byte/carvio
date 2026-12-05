"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import "./career-card.css";
import { cardNumber, decodeCard, encodeCard, generateCard, nicknameFor, safeHttpUrl, shareLinks, splitList, type CardLang, type CareerCardData } from "@/lib/career-card";

const STORE = "carvio-career-card-v1";
type Step = "form" | "making" | "card" | "view";

const copy = {
  he: {
    kicker: "כרטיס קריירה", title: "הכרטיס שלך. בכמה שניות.", sub: "ספרו לנו כמה דברים, ו-CARVIO ייצור כרטיס שאפשר לשתף. אפשר לערוך הכול אחר כך.",
    photo: "תמונה (לא חובה)", addPhoto: "הוספת תמונה", name: "איך קוראים לך?", role: "איזה תפקיד מחפשים?", roleHint: "אפשר עד 3, מופרדים בפסיק",
    about: "קצת עליך", aboutHint: "שורה-שתיים: ניסיון, כוחות, מה חשוב לך", city: "עיר (לא חובה)", make: "צרו לי כרטיס",
    making: "בונים את הכרטיס שלך...", makingSub: "בוחרים כינוי, מסדרים כוחות, מלטשים",
    open: "פתוח/ה להצעות", seeking: "מחפש/ת תפקיד", powers: "כוחות על", cardNo: "כרטיס מס'", footer: "איזה ארכיטיפ אתם? צרו כרטיס ב-CARVIO",
    edit: "עריכה", done: "סיום עריכה", otherType: "ארכיטיפ אחר", design: "עיצוב", trading: "כרטיס אספנות", poster: "פוסטר",
    nick: "כינוי", skills: "כוחות על (מופרדים בפסיק)", cv: "קישור לקורות חיים", cvToggle: "הצגת קישור לקורות חיים בכרטיס המשותף", cvOff: "כבוי כברירת מחדל. הקישור לא ישותף אלא אם הפעלתם.", cvBad: "הקישור לא תקין",
    share: "שיתוף", linkedin: "LinkedIn", whatsapp: "WhatsApp", email: "אימייל", copyLink: "העתקת קישור", copied: "הקישור הועתק", nativeShare: "שיתוף מהמכשיר",
    privacy: "הכרטיס נשמר רק במכשיר הזה. בקישור המשותף יש רק מה שמופיע בכרטיס.", startOver: "כרטיס חדש", viewCta: "יצירת כרטיס משלך", viewBad: "הקישור לכרטיס לא תקין.",
    needRole: "כתבו לפחות תפקיד אחד", aiNote: "ה-AI כותב את הכרטיס ממה שמילאתם. הטקסט נשלח למודל חיצוני ולא נשמר אצלנו.", aiBadge: "נוצר עם AI, שום דבר לא נשמר", aiBusy: "ה-AI עמוס כרגע, אז הכרטיס נוצר בגרסה הפשוטה. אפשר לערוך הכול.", headlineLabel: "כותרת", photoErr: "לא הצלחנו לקרוא את התמונה", cvLink: "קורות חיים", home: "לדף הבית",
  },
  en: {
    kicker: "Career card", title: "Your card. In seconds.", sub: "Tell us a few things and CARVIO builds a card you can share. You can edit everything afterwards.",
    photo: "Photo (optional)", addPhoto: "Add a photo", name: "What's your name?", role: "Which role are you after?", roleHint: "Up to 3, separated by commas",
    about: "A bit about you", aboutHint: "A line or two: experience, strengths, what matters", city: "City (optional)", make: "Make my card",
    making: "Building your card...", makingSub: "Picking a nickname, lining up strengths, polishing",
    open: "Open to offers", seeking: "Looking for", powers: "Superpowers", cardNo: "Card No.", footer: "What's your archetype? Make one on CARVIO",
    edit: "Edit", done: "Done editing", otherType: "Another archetype", design: "Design", trading: "Trading card", poster: "Poster",
    nick: "Nickname", skills: "Superpowers (comma separated)", cv: "CV link", cvToggle: "Show a CV link on the shared card", cvOff: "Off by default. The link is not shared unless you switch it on.", cvBad: "That link doesn't look valid",
    share: "Share", linkedin: "LinkedIn", whatsapp: "WhatsApp", email: "Email", copyLink: "Copy link", copied: "Link copied", nativeShare: "Share from device",
    privacy: "Your card is saved on this device only. A shared link contains only what's on the card.", startOver: "New card", viewCta: "Make your own card", viewBad: "This card link isn't valid.",
    needRole: "Add at least one role", aiNote: "AI writes your card from what you enter. Your text is sent to an outside AI model and is not saved by us.", aiBadge: "Generated with AI, nothing is saved", aiBusy: "The AI is busy right now, so this card was built with our simple generator. You can edit everything.", headlineLabel: "Headline", photoErr: "Couldn't read that photo", cvLink: "CV", home: "Home",
  },
} as const;

function resizePhoto(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const size = 144;
      const canvas = document.createElement("canvas");
      canvas.width = size; canvas.height = size;
      const ctx = canvas.getContext("2d");
      if (!ctx) { URL.revokeObjectURL(url); reject(new Error("canvas")); return; }
      const side = Math.min(img.width, img.height);
      ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", 0.6));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("image")); };
    img.src = url;
  });
}

function CardFace({ card, lang }: { card: CareerCardData; lang: CardLang }) {
  const t = copy[lang];
  const cv = card.cvShared ? safeHttpUrl(card.cvUrl) : "";
  const initial = (card.name || "C").trim().slice(0, 1).toUpperCase();
  return <article className={`cc-card cc-${card.theme} cc-pop`} dir={lang === "he" ? "rtl" : "ltr"} lang={lang} data-testid="career-card">
    <div className="cc-hero">
      <span className="cc-tag">{t.cardNo} {cardNumber(card.name)}</span>
      <span className="cc-sticker"><b>{t.open}</b></span>
      <h2 className="cc-nick">{card.nickname}</h2>
    </div>
    <div className="cc-ticker" aria-hidden="true"><span>{Array.from({ length: 6 }).map((_, i) => <em key={i}>{t.open} ✦ {t.seeking} ✦ </em>)}</span></div>
    <div className="cc-avatar" aria-hidden={!card.photo}>
      {card.photo ? <img src={card.photo} alt={card.name} /> : <span>{initial}</span>}
    </div>
    <div className="cc-body">
      <p className="cc-name">{card.name || (lang === "he" ? "השם שלך" : "Your name")}</p>
      {card.headline && <p className="cc-headline">{card.headline}</p>}
      {card.city && <p className="cc-city">{card.city}</p>}
      <p className="cc-label">{t.seeking}</p>
      <ul className="cc-chips cc-roles">{card.roles.map(r => <li key={r}>{r}</li>)}</ul>
      {card.about && <p className="cc-about">{card.about}</p>}
      <p className="cc-label">{t.powers}</p>
      <ul className="cc-chips cc-skills">{card.skills.map(s => <li key={s}>{s}</li>)}</ul>
      {cv && <a className="cc-cv" href={cv} target="_blank" rel="noopener noreferrer nofollow">{t.cvLink} ↗</a>}
    </div>
    <p className="cc-footer">{t.footer}</p>
  </article>;
}

export function CareerCard({ language }: { language: CardLang }) {
  const t = copy[language];
  const dir = language === "he" ? "rtl" : "ltr";
  const [step, setStep] = useState<Step>("form");
  const [form, setForm] = useState({ name: "", roles: "", about: "", city: "", photo: "" });
  const [card, setCard] = useState<CareerCardData | null>(null);
  const [editing, setEditing] = useState(false);
  const [message, setMessage] = useState("");
  const [aiNotice, setAiNotice] = useState("");
  const [regen, setRegen] = useState(false);
  const [error, setError] = useState("");
  const [skillsText, setSkillsText] = useState("");
  const [rolesText, setRolesText] = useState("");
  const [origin, setOrigin] = useState("");
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    const id = window.setTimeout(() => {
      setOrigin(window.location.origin);
      const hash = new URLSearchParams(window.location.hash.slice(1)).get("d");
      if (hash) {
        const shared = decodeCard(hash);
        if (shared) { setCard(shared); setStep("view"); return; }
        setError(copy[language].viewBad);
        return;
      }
      try {
        const saved = window.localStorage.getItem(STORE);
        const parsed = saved ? JSON.parse(saved) as CareerCardData : null;
        if (parsed && Array.isArray(parsed.roles) && Array.isArray(parsed.skills)) { setCard({ ...parsed, headline: parsed.headline || parsed.roles.join(" · "), ai: !!parsed.ai }); setSkillsText(parsed.skills.join(", ")); setRolesText(parsed.roles.join(", ")); setStep("card"); }
      } catch { /* ignore broken saved data */ }
    }, 0);
    return () => { window.clearTimeout(id); window.clearTimeout(timer.current); };
  }, [language]);

  useEffect(() => {
    if (card && step === "card") { try { window.localStorage.setItem(STORE, JSON.stringify(card)); } catch { /* storage full or blocked */ } }
  }, [card, step]);

  const update = (patch: Partial<CareerCardData>) => setCard(c => c ? { ...c, ...patch } : c);

  async function onPhoto(file?: File) {
    if (!file) return;
    try {
      const photo = await resizePhoto(file);
      if (step === "form") setForm(f => ({ ...f, photo })); else update({ photo });
      setError("");
    } catch { setError(t.photoErr); }
  }

  async function askAi(input: { name: string; roles: string; about: string; city: string }, avoid = ""): Promise<{ nickname: string; headline: string; about: string; skills: string[] } | null> {
    try {
      const res = await fetch("/api/career-card", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...input, lang: language, avoid }), signal: AbortSignal.timeout(22000) });
      if (!res.ok) return null;
      const data = await res.json() as { card?: { nickname: string; headline: string; about: string; skills?: string[]; strengths?: string[] } };
      return data.card ? { nickname: data.card.nickname, headline: data.card.headline, about: data.card.about, skills: data.card.skills || data.card.strengths || [] } : null;
    } catch { return null; }
  }

  async function make(event: React.FormEvent) {
    event.preventDefault();
    if (!splitList(form.roles, 3).length) { setError(t.needRole); return; }
    setError(""); setAiNotice("");
    const generated = generateCard({ ...form, lang: language });
    setStep("making");
    const started = Date.now();
    const ai = await askAi(form);
    const wait = Math.max(0, 1600 - (Date.now() - started));
    timer.current = window.setTimeout(() => {
      const next: CareerCardData = ai ? { ...generated, nickname: ai.nickname, headline: ai.headline, about: ai.about, skills: ai.skills, ai: true } : generated;
      if (!ai) setAiNotice(t.aiBusy);
      setCard(next); setSkillsText(next.skills.join(", ")); setRolesText(next.roles.join(", ")); setEditing(false); setStep("card");
    }, wait);
  }

  async function anotherArchetype() {
    if (!card) return;
    if (card.ai) {
      setRegen(true);
      const ai = await askAi({ name: card.name, roles: card.roles.join(", "), about: card.about, city: card.city }, card.nickname);
      setRegen(false);
      if (ai) { update({ nickname: ai.nickname, headline: ai.headline, skills: ai.skills }); setSkillsText(ai.skills.join(", ")); return; }
    }
    const next = card.nicknameIndex + 1;
    update({ nicknameIndex: next, nickname: nicknameFor(next, card.lang) });
  }

  const cvBad = !!card && card.cvShared && !!card.cvUrl.trim() && !safeHttpUrl(card.cvUrl);
  const shareUrl = card && origin ? `${origin}/card?lang=${card.lang}#d=${encodeCard(card)}` : "";
  const links = card && shareUrl ? shareLinks(shareUrl, card) : null;

  async function copyLink() {
    if (!shareUrl) return;
    try { await navigator.clipboard.writeText(shareUrl); setMessage(t.copied); } catch { setMessage(shareUrl); }
  }
  async function nativeShare() {
    if (!card || !shareUrl) return;
    try { await navigator.share({ title: card.nickname, text: links?.text, url: shareUrl }); } catch { /* cancelled */ }
  }

  return <main className="cc-page" dir={dir} lang={language}>
    <header className="cc-top">
      <Link href={`/?lang=${language}`} className="cc-brand" dir="ltr">CARVIO<span>.</span></Link>
      <span className="cc-kicker">{t.kicker}</span>
    </header>

    {step === "form" && <section className="cc-form-wrap">
      <h1 className="cc-title">{t.title}</h1>
      <p className="cc-sub">{t.sub}</p>
      <form className="cc-form" onSubmit={make} noValidate>
        <div className="cc-photo-field">
          <label className="cc-photo-pick">
            <span className="cc-photo-circle">{form.photo ? <img src={form.photo} alt="" /> : <span aria-hidden="true">＋</span>}</span>
            <span className="cc-photo-text">{form.photo ? t.photo : t.addPhoto}</span>
            <input type="file" accept="image/*" onChange={e => void onPhoto(e.target.files?.[0])} />
          </label>
        </div>
        <label>{t.name}<input value={form.name} maxLength={40} autoComplete="name" onChange={e => setForm({ ...form, name: e.target.value })} /></label>
        <label>{t.role}<input value={form.roles} maxLength={140} onChange={e => setForm({ ...form, roles: e.target.value })} aria-describedby="cc-role-hint" /><small id="cc-role-hint">{t.roleHint}</small></label>
        <label>{t.about}<textarea rows={3} value={form.about} maxLength={400} onChange={e => setForm({ ...form, about: e.target.value })} /><small>{t.aboutHint}</small></label>
        <label>{t.city}<input value={form.city} maxLength={40} autoComplete="address-level2" onChange={e => setForm({ ...form, city: e.target.value })} /></label>
        {error && <p role="alert" className="cc-error">{error}</p>}
        <button type="submit" className="cc-primary">{t.make} ✦</button>
        <p className="cc-hint">{t.aiNote}</p>
      </form>
    </section>}

    {step === "making" && <section className="cc-making" role="status" aria-live="polite">
      <div className="cc-spinner" aria-hidden="true"><i /><i /><i /></div>
      <h1 className="cc-title">{t.making}</h1>
      <p className="cc-sub">{t.makingSub}</p>
    </section>}

    {(step === "card" || step === "view") && card && <section className="cc-result">
      {error && <p role="alert" className="cc-error">{error}</p>}
      <CardFace card={card} lang={card.lang} />
      {step === "card" && card.ai && <p className="cc-ai-badge">✦ {t.aiBadge}</p>}
      {step === "card" && aiNotice && <p role="status" className="cc-hint">{aiNotice}</p>}

      {step === "view" && <div className="cc-view-cta"><Link className="cc-primary" href={`/card?lang=${card.lang}`}>{copy[card.lang].viewCta} ✦</Link></div>}

      {step === "card" && <>
        <div className="cc-actions">
          <button type="button" className="cc-secondary" onClick={() => setEditing(v => !v)} aria-expanded={editing}>{editing ? t.done : `✎ ${t.edit}`}</button>
          <button type="button" className="cc-secondary" disabled={regen} onClick={() => void anotherArchetype()}>↻ {t.otherType}</button>
        </div>

        {editing && <div className="cc-edit">
          <div className="cc-design" role="group" aria-label={t.design}>
            <span>{t.design}</span>
            <button type="button" aria-pressed={card.theme === "trading"} onClick={() => update({ theme: "trading" })}>{t.trading}</button>
            <button type="button" aria-pressed={card.theme === "poster"} onClick={() => update({ theme: "poster" })}>{t.poster}</button>
          </div>
          <label>{t.name}<input value={card.name} maxLength={40} onChange={e => update({ name: e.target.value })} /></label>
          <label>{t.nick}<input value={card.nickname} maxLength={60} onChange={e => update({ nickname: e.target.value })} /></label>
          <label>{t.headlineLabel}<input value={card.headline} maxLength={90} onChange={e => update({ headline: e.target.value })} /></label>
          <label>{t.role}<input value={rolesText} maxLength={140} onChange={e => { setRolesText(e.target.value); update({ roles: splitList(e.target.value, 3, 48) }); }} /></label>
          <label>{t.about}<textarea rows={3} value={card.about} maxLength={400} onChange={e => update({ about: e.target.value })} /></label>
          <label>{t.skills}<input value={skillsText} onChange={e => { setSkillsText(e.target.value); update({ skills: splitList(e.target.value, 5) }); }} /></label>
          <label>{t.city}<input value={card.city} maxLength={40} onChange={e => update({ city: e.target.value })} /></label>
          <label className="cc-photo-edit">{t.photo}<input type="file" accept="image/*" onChange={e => void onPhoto(e.target.files?.[0])} /></label>
        </div>}

        <div className="cc-cv-box">
          <label className="cc-switch">
            <input type="checkbox" role="switch" checked={card.cvShared} onChange={e => update({ cvShared: e.target.checked })} />
            <span className="cc-switch-ui" aria-hidden="true" />
            <span>{t.cvToggle}</span>
          </label>
          <p className="cc-hint">{t.cvOff}</p>
          {card.cvShared && <label>{t.cv}<input dir="ltr" inputMode="url" placeholder="https://" value={card.cvUrl} onChange={e => update({ cvUrl: e.target.value })} /></label>}
          {cvBad && <p role="alert" className="cc-error">{t.cvBad}</p>}
        </div>

        <h2 className="cc-share-title">{t.share}</h2>
        <div className="cc-share" data-testid="share-buttons">
          <a className="cc-share-btn cc-li" href={links?.linkedin} target="_blank" rel="noopener noreferrer">{t.linkedin}</a>
          <a className="cc-share-btn cc-wa" href={links?.whatsapp} target="_blank" rel="noopener noreferrer">{t.whatsapp}</a>
          <a className="cc-share-btn cc-em" href={links?.email}>{t.email}</a>
          <button type="button" className="cc-share-btn cc-cp" onClick={() => void copyLink()}>{t.copyLink}</button>
          {typeof navigator !== "undefined" && "share" in navigator && <button type="button" className="cc-share-btn cc-cp" onClick={() => void nativeShare()}>{t.nativeShare}</button>}
        </div>
        <p role="status" className="cc-hint">{message}</p>
        <p className="cc-hint">{t.privacy}</p>
        <button type="button" className="cc-link" onClick={() => { window.localStorage.removeItem(STORE); setCard(null); setForm({ name: "", roles: "", about: "", city: "", photo: "" }); setStep("form"); }}>{t.startOver}</button>
      </>}
    </section>}
  </main>;
}
