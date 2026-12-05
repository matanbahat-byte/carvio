"use client";

export type TrackStatus = "Considering" | "Applied";
export type TrackValue = { role: string; company: string; status: TrackStatus };

/**
 * One short form for "add a job to my board": role, company and an explicit choice between
 * saving for tracking and marking as applied. Opening an external link never counts as applying.
 */
export function JobTrackFields({ language, idPrefix, value, onChange, error }: {
  language: "he" | "en";
  idPrefix: string;
  value: TrackValue;
  onChange: (patch: Partial<TrackValue>, field: "role" | "company" | "status") => void;
  error?: string;
}) {
  const he = language === "he";
  const statusOptions: { id: TrackStatus; title: string; hint: string }[] = [
    { id: "Considering", title: he ? "שמירה למעקב" : "Save to track", hint: he ? "עוד לא הגשתי" : "Not applied yet" },
    { id: "Applied", title: he ? "סימון כהוגשה" : "Mark as applied", hint: he ? "כבר הגשתי" : "I already applied" },
  ];
  return <div className="job-track-fields">
    <div className="job-track-row">
      <div><label className="job-track-label" htmlFor={`${idPrefix}-role`}>{he ? "תפקיד" : "Role"}</label><input id={`${idPrefix}-role`} className="form-control job-track-input" autoComplete="off" value={value.role} onChange={event => onChange({ role: event.target.value }, "role")} placeholder={he ? "למשל: מנהל/ת מוצר" : "e.g. Product manager"} /></div>
      <div><label className="job-track-label" htmlFor={`${idPrefix}-company`}>{he ? "חברה" : "Company"}</label><input id={`${idPrefix}-company`} className="form-control job-track-input" autoComplete="off" value={value.company} onChange={event => onChange({ company: event.target.value }, "company")} placeholder={he ? "שם החברה" : "Company name"} /></div>
    </div>
    <fieldset className="job-track-status"><legend>{he ? "מה המצב?" : "Where does it stand?"}</legend>
      <div role="radiogroup" aria-label={he ? "מצב המועמדות" : "Application status"}>
        {statusOptions.map(option => <button key={option.id} type="button" role="radio" aria-checked={value.status === option.id} data-track-status={option.id} className={`job-track-status-option${value.status === option.id ? " is-selected" : ""}`} onClick={() => onChange({ status: option.id }, "status")}><strong>{option.title}</strong><small>{option.hint}</small></button>)}
      </div>
      <p className="job-track-note">{he ? "פתיחת קישור חיצוני לא נחשבת הגשה. את המצב בוחרים אתם." : "Opening an external link does not count as applying. You choose the status."}</p>
    </fieldset>
    {error && <p id={`${idPrefix}-error`} role="alert" className="form-error">{error}</p>}
  </div>;
}
