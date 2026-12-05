"use client";

import { useEffect, useRef, useState } from "react";

// Fictional sample data, shown only inside this demonstration component. Nothing here is saved,
// counted as the visitor's data, or sent anywhere.
type Tone = "interview" | "applied" | "saved" | "waiting" | "screening" | "offer" | "closed";
type Row = { id: string; role: { he: string; en: string }; company: { he: string; en: string }; status: Tone; next?: { he: string; en: string }; help: { he: string; en: string } };
const ROWS: Row[] = [
  { id: "spm", role: { he: "Senior Product Manager", en: "Senior Product Manager" }, company: { he: "Northline Labs", en: "Northline Labs" }, status: "interview", next: { he: "יום שלישי · הכנה לראיון", en: "Tuesday · Interview prep" }, help: { he: "נקבע ראיון? מוסיפים את התאריך, והכנה לראיון נמצאת במרחק לחיצה מהמועמדות.", en: "Interview booked? Add the date, and interview prep is one tap away from the application." } },
  { id: "ops", role: { he: "מנהלת תפעול", en: "Operations Manager" }, company: { he: "אופק לוגיסטיקה", en: "Ofek Logistics" }, status: "applied", next: { he: "יום חמישי · לבדוק אם חזרו אליי", en: "Thursday · Check if they replied" }, help: { he: "הגשתם? קובעים מתי לבדוק אם חזרו אליכם, וזה מופיע לכם בראש המסך.", en: "Applied? Pick when to check for a reply, and it shows up at the top of your screen." } },
  { id: "growth", role: { he: "Head of Growth", en: "Head of Growth" }, company: { he: "Cedar & Co.", en: "Cedar & Co." }, status: "saved", next: { he: "השבוע · התאמת קורות חיים", en: "This week · Tailor the CV" }, help: { he: "שמרתם משרה? קובעים צעד הבא, כמו התאמת קורות חיים, כדי שלא תלך לאיבוד.", en: "Saved a job? Set a next step, like tailoring your CV, so it does not get lost." } },
  { id: "people", role: { he: "VP People & Culture", en: "VP People & Culture" }, company: { he: "Atlas Works", en: "Atlas Works" }, status: "waiting", help: { he: "ממתינים לתשובה? המועמדות נשארת בלוח, ואפשר להוסיף תזכורת כשמתחשק.", en: "Waiting for an answer? The application stays on the board, and you can add a reminder any time." } },
  { id: "office", role: { he: "מנהלת משרד ותפעול", en: "Office & Operations Manager" }, company: { he: "נווה שירותים", en: "Neve Services" }, status: "screening", next: { he: "מחר · להכין שאלות לשיחה", en: "Tomorrow · Prepare questions" }, help: { he: "שיחת היכרות נקבעה? שומרים את הפרטים ואת השאלות במקום אחד.", en: "Screening call booked? Keep the details and your questions in one place." } },
  { id: "supply", role: { he: "Director of Supply Chain", en: "Director of Supply Chain" }, company: { he: "Harbor Foods", en: "Harbor Foods" }, status: "offer", next: { he: "ראשון · לבחון את ההצעה", en: "Sunday · Review the offer" }, help: { he: "קיבלתם הצעה? משווים תנאים ושומרים שאלות למשא ומתן.", en: "Got an offer? Compare terms and keep your negotiation questions together." } },
  { id: "finance", role: { he: "מנהלת כספים", en: "Finance Manager" }, company: { he: "קבוצת אלון", en: "Alon Group" }, status: "applied", next: { he: "בעוד שבוע · הודעת מעקב", en: "In a week · Follow-up note" }, help: { he: "עבר שבוע בלי תשובה? צעד קטן של הודעת מעקב מחזיר את התנופה.", en: "A week without an answer? A short follow-up note brings the momentum back." } },
  { id: "cs", role: { he: "Customer Success Lead", en: "Customer Success Lead" }, company: { he: "Brightwave", en: "Brightwave" }, status: "closed", help: { he: "לא הפעם? סוגרים את המועמדות, שומרים מה למדתם וממשיכים הלאה.", en: "Not this time? Close it, keep what you learned and move on." } },
];
const STATUS: Record<Tone, { he: string; en: string }> = {
  interview: { he: "נקבע ראיון", en: "Interview set" },
  applied: { he: "הוגשה", en: "Applied" },
  saved: { he: "נשמרה", en: "Saved" },
  waiting: { he: "ממתינה לתשובה", en: "Waiting for reply" },
  screening: { he: "שיחת היכרות", en: "Screening call" },
  offer: { he: "התקבלה הצעה", en: "Offer received" },
  closed: { he: "נסגרה", en: "Closed" },
};

export type MineRow = { id: string; role: string; company: string; statusText: string; tone: Tone; next?: string };
export function SampleApplicationsBoard({ language, applicationsCount, onAddFirst, onOpenMine, mine = [], onOpenRow }: { language: "he" | "en"; applicationsCount: number; onAddFirst: () => void; onOpenMine: () => void; mine?: MineRow[]; onOpenRow?: (id: string) => void }) {
  const real = mine.length > 0;
  const he = language === "he";
  const t = (a: string, b: string) => (he ? a : b);
  const scroller = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const update = () => setMore(el.scrollHeight > el.clientHeight + 2 && el.scrollTop + el.clientHeight < el.scrollHeight - 2);
    update();
    el.addEventListener("scroll", update, { passive: true });
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(update) : null;
    observer?.observe(el);
    return () => { el.removeEventListener("scroll", update); observer?.disconnect(); };
  }, [open, language, real]);
  const heading = t("ניהול מועמדויות", "Manage applications");
  return (
    <section className="sample-board-section" id="applications-board" aria-labelledby="sample-board-title" dir={he ? "rtl" : "ltr"}>
      <h2 id="sample-board-title">{heading}</h2>
      <p className="sample-board-lead">{t("תראו מה שמרתם, לאן הגשתם ועל מה כדאי לעקוב.", "See what you saved, where you applied and what to follow up on.")}</p>
      <div className="sample-board-card" hidden={real && mine.length <= 3}>
        <header>
          <h3>{real ? t("המועמדויות שלי", "My applications") : t("כך נראה לוח מועמדויות", "What an applications board looks like")}</h3>
          {!real && <span className="sample-board-tag">{t("לוח לדוגמה", "Sample board")}</span>}
        </header>
        <div className="sample-board-scroll-wrap">
          <div className="sample-board-scroll" ref={scroller} role="region" aria-label={real ? t("המועמדויות שלי", "My applications") : t("לוח מועמדויות לדוגמה", "Sample applications board")} data-sample-board-scroll>
            {real ? <ul>
              {mine.slice(3, 6).map((row) => (
                <li key={row.id} data-real-row={row.id} data-tone={row.tone}>
                  <button type="button" onClick={() => onOpenRow?.(row.id)}>
                    <span className="sample-row-main">
                      <strong dir="auto"><bdi>{row.role}</bdi></strong>
                      {row.company && <span dir="auto"><bdi>{row.company}</bdi></span>}
                      {row.next && <small dir="auto">{row.next}</small>}
                    </span>
                    <span className={`sample-status sample-status-${row.tone}`}>{row.statusText}</span>
                  </button>
                </li>
              ))}
            </ul> : <ul>
              {ROWS.slice(3, 6).map((row) => {
                const expanded = open === row.id;
                return (
                  <li key={row.id} data-sample-row={row.id} data-tone={row.status}>
                    <button type="button" aria-expanded={expanded} onClick={() => setOpen(expanded ? null : row.id)}>
                      <span className="sample-row-main">
                        <strong dir="auto"><bdi>{row.role[language]}</bdi></strong>
                        <span dir="auto"><bdi>{row.company[language]}</bdi></span>
                        {row.next && <small dir="auto">{row.next[language]}</small>}
                      </span>
                      <span className={`sample-status sample-status-${row.status}`}>{STATUS[row.status][language]}</span>
                    </button>
                    {expanded && <p className="sample-row-help" role="note">{row.help[language]}</p>}
                  </li>
                );
              })}
            </ul>}
          </div>
          {more && <div className="sample-board-fade" aria-hidden="true" data-sample-fade />}
        </div>
        {more && <p className="sample-board-hint" data-sample-hint>{t("↓ גללו בלוח כדי לראות מועמדויות נוספות", "↓ Scroll the board to see more applications")}</p>}
      </div>
      <div className="sample-board-actions">
        <button type="button" className="sample-board-cta" data-sample-cta="add" onClick={onAddFirst}>{real ? t("הוספת מועמדות", "Add application") : t("הוספת מועמדות ראשונה", "Add your first application")}</button>
        {applicationsCount > 0 && <button type="button" className="sample-board-mine" data-sample-cta="mine" onClick={onOpenMine}>{t("המועמדויות שלי", "My applications")}<strong>{applicationsCount}</strong></button>}
      </div>
    </section>
  );
}

// Small preview under the Track applications button. Guests see fictional rows, users with saved
// applications see their first three real rows (the rest sit in the board below).
export function SampleBoardMini({ language, mine = [], onOpenMine }: { language: "he" | "en"; mine?: MineRow[]; onOpenMine?: () => void }) {
  const he = language === "he";
  const real = mine.length > 0;
  return (
    <div className="sample-mini" data-sample-mini={real ? "mine" : "sample"} dir={he ? "rtl" : "ltr"} role="group" aria-label={real ? (he ? "המועמדויות שלי" : "My applications") : (he ? "תצוגה מקדימה: לוח מועמדויות לדוגמה" : "Preview: sample applications board")}>
      <span className="sample-mini-tag">{real ? (he ? "המועמדויות שלי" : "My applications") : (he ? "לוח לדוגמה" : "Sample board")}</span>
      <ul>
        {real ? mine.slice(0, 3).map((row) => (
          <li key={row.id} data-tone={row.tone} data-mini-real-row={row.id}>
            <button type="button" onClick={onOpenMine}>
              <span className="sample-mini-main"><strong dir="auto"><bdi>{row.role}</bdi></strong>{row.company && <span dir="auto"><bdi>{row.company}</bdi></span>}</span>
              <span className={`sample-status sample-status-${row.tone}`}>{row.statusText}</span>
            </button>
          </li>
        )) : ROWS.slice(0, 3).map((row) => (
          <li key={row.id} data-tone={row.status}>
            <span className="sample-mini-main"><strong dir="auto"><bdi>{row.role[language]}</bdi></strong><span dir="auto"><bdi>{row.company[language]}</bdi></span></span>
            <span className={`sample-status sample-status-${row.status}`}>{STATUS[row.status][language]}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
