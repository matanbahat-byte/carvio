"use client";
import { useMemo, useState } from "react";
import { emptyOfferQuick, quickOfferCheck, type OfferQuickInput } from "@/lib/offer-quick-check";

type Lang = "he" | "en";
const FIELDS: { key: keyof OfferQuickInput; en: string; he: string; ph: [string, string] }[] = [
  { key: "role", en: "Role", he: "תפקיד", ph: ["Operations Manager", "מנהל תפעול"] },
  { key: "company", en: "Company", he: "חברה", ph: ["Acme", "שם החברה"] },
  { key: "baseSalary", en: "Base salary offered", he: "שכר בסיס שהוצע", ph: ["e.g. 30,000 per month", "למשל 30,000 לחודש"] },
  { key: "expected", en: "What you hoped for", he: "מה קיוויתם לקבל", ph: ["e.g. 35,000 per month", "למשל 35,000 לחודש"] },
  { key: "bonus", en: "Bonus", he: "בונוס", ph: ["e.g. up to 2 monthly salaries", "למשל עד שתי משכורות"] },
  { key: "equity", en: "Equity or options", he: "הון או אופציות", ph: ["if any", "אם יש"] },
  { key: "benefits", en: "Benefits", he: "הטבות", ph: ["pension, study fund, vacation days", "פנסיה, קרן השתלמות, ימי חופשה"] },
  { key: "notice", en: "Notice period", he: "הודעה מוקדמת", ph: ["e.g. 30 days", "למשל 30 יום"] },
  { key: "startDate", en: "Start date", he: "מועד התחלה", ph: ["e.g. 1 February", "למשל 1 בפברואר"] },
  { key: "answerBy", en: "Answer by", he: "מענה עד", ph: ["e.g. Friday", "למשל יום שישי"] },
  { key: "workModel", en: "Work model", he: "מודל עבודה", ph: ["on-site, hybrid or remote", "מהמשרד, היברידי או מרחוק"] },
  { key: "matters", en: "What matters most to you", he: "מה הכי חשוב לכם", ph: ["e.g. growth, flexibility", "למשל צמיחה, גמישות"] },
];

export function OfferQuickCheck({ language }: { language: Lang }) {
  const he = language === "he";
  const [input, setInput] = useState<OfferQuickInput>(emptyOfferQuick);
  const [copied, setCopied] = useState(false);
  const started = Object.values(input).some((value) => value.trim());
  const result = useMemo(() => quickOfferCheck(input, language), [input, language]);
  async function copy() {
    try { await navigator.clipboard.writeText(result.brief); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { setCopied(false); }
  }
  return (
    <section className="offer-quick" data-offer-quick aria-label={he ? "בדיקת הצעה מהירה" : "Quick offer check"}>
      <h3>{he ? "אין הצעה שמורה? הקלידו את מה שיש לכם" : "No saved offer? Type the terms you have"}</h3>
      <p>{he ? "ממלאים רק מה שידוע. נשלים לכם מה חסר ונכין שאלות לשיחה. שום מספר לא מומצא." : "Fill only what you know. We show what is missing and prepare questions for the call. No number is made up."}</p>
      <div className="offer-quick-grid">
        {FIELDS.map((field) => (
          <label key={field.key} className="offer-quick-field">
            <span>{he ? field.he : field.en}</span>
            <input className="form-control" value={input[field.key]} placeholder={field.ph[he ? 1 : 0]} onChange={(event) => setInput((current) => ({ ...current, [field.key]: event.target.value }))} />
          </label>
        ))}
      </div>
      {started ? (
        <div className="offer-quick-result" data-offer-quick-result>
          {result.comparison && <p className="offer-quick-compare">{result.comparison}</p>}
          {result.missing.length > 0 && (
            <div><h4>{he ? "מה עוד חסר" : "Still missing"}</h4><ul>{result.missing.map((item) => <li key={item.key}>{item.label}</li>)}</ul></div>
          )}
          {result.questions.length > 0 && (
            <div><h4>{he ? "שאלות לשיחה" : "Questions to ask"}</h4><ol>{result.questions.map((question) => <li key={question}>{question}</li>)}</ol></div>
          )}
          <p className="offer-quick-note">{he ? "יש לאמת כל תנאי מול ההצעה הרשמית בכתב." : "Verify every term against the official written offer."}</p>
          <button className="secondary-button" onClick={copy} type="button">{copied ? (he ? "הועתק" : "Copied") : (he ? "העתקת הסיכום" : "Copy the summary")}</button>
        </div>
      ) : null}
    </section>
  );
}
