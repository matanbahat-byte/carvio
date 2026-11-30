"use client";

import { useState } from "react";

export type PickerRole = { id: string; role: string; company: string; closed: boolean };
export type ManualRole = { role: string; company: string; text: string };

// Saved applications first (every one, open first, closed last), then a manual path.
export function InterviewRolePicker({ roles, language, onOpen, onCreate }: { roles: PickerRole[]; language: "he" | "en"; onOpen: (id: string) => void; onCreate: (input: ManualRole) => void }) {
  const he = language === "he";
  const [open, setOpen] = useState(false);
  const [role, setRole] = useState("");
  const [company, setCompany] = useState("");
  const [text, setText] = useState("");
  const ordered = [...roles.filter(item => !item.closed), ...roles.filter(item => item.closed)];
  const ready = role.trim().length > 0;
  const submit = () => { if (!ready) return; onCreate({ role: role.trim(), company: company.trim(), text: text.trim() }); setRole(""); setCompany(""); setText(""); setOpen(false); };
  return (
    <div className="interview-role-picker" data-interview-role-picker>
      <h4>{he ? "המשרות ששמרתם" : "Your saved roles"}</h4>
      {ordered.length > 0
        ? <div className="interview-role-list">{ordered.map(item => <button className="secondary-button" data-interview-role={item.id} data-closed={item.closed ? "true" : "false"} key={item.id} onClick={() => onOpen(item.id)} type="button">{item.role} · {item.company}{item.closed ? (he ? " · סגורה" : " · closed") : ""}</button>)}</div>
        : <p className="interview-role-empty">{he ? "עדיין אין משרות שמורות. אפשר להקליד משרה ידנית כאן למטה." : "No saved roles yet. You can type a role manually below."}</p>}
      <div className="interview-role-manual" data-interview-role-manual>
        <button className="text-button" type="button" aria-expanded={open} data-manual-toggle onClick={() => setOpen(value => !value)}>{he ? "או הקלידו משרה ידנית" : "Or type a role manually"}</button>
        {open && <div className="interview-role-form">
          <label>{he ? "תפקיד (חובה)" : "Role (required)"}<input className="form-control" data-manual-role value={role} onChange={event => setRole(event.target.value)} placeholder={he ? "למשל: מנהל/ת מוצר" : "e.g. Product manager"} /></label>
          <label>{he ? "חברה (לא חובה)" : "Company (optional)"}<input className="form-control" data-manual-company value={company} onChange={event => setCompany(event.target.value)} /></label>
          <label>{he ? "דרישות או טקסט המשרה (לא חובה)" : "Requirements or job text (optional)"}<textarea className="form-control" data-manual-text rows={5} value={text} onChange={event => setText(event.target.value)} placeholder={he ? "הדביקו או הקלידו. שורה לכל דרישה עובד הכי טוב." : "Paste or type. One requirement per line works best."} /></label>
          <p className="interview-role-note">{he ? "המשרה תישמר גם ברשימת המועמדויות שלכם (בסטטוס ״בבחינה״), ללא שינוי במשרות הקיימות." : "The role is also saved in your applications (status Considering). Existing roles are not changed."}</p>
          <button className="primary-button" type="button" data-manual-start disabled={!ready} onClick={submit}>{he ? "התחלת הכנה לתפקיד הזה" : "Start preparing for this role"}</button>
        </div>}
      </div>
    </div>
  );
}
