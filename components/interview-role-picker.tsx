"use client";

import { useState } from "react";

export type PickerRole = { id: string; role: string; company: string; closed: boolean };
export type ManualRole = { role: string; company: string; text: string };

// One selector over saved applications (open first, closed last). With none saved, the manual form shows directly.
export function InterviewRolePicker({ roles, language, onOpen, onCreate }: { roles: PickerRole[]; language: "he" | "en"; onOpen: (id: string) => void; onCreate: (input: ManualRole) => void }) {
  const he = language === "he";
  const [toggled, setToggled] = useState(false);
  const [role, setRole] = useState("");
  const [company, setCompany] = useState("");
  const [text, setText] = useState("");
  const noSaved = roles.length === 0;
  const open = noSaved || toggled;
  const ordered = [...roles.filter(item => !item.closed), ...roles.filter(item => item.closed)];
  const ready = role.trim().length > 0;
  const submit = () => { if (!ready) return; onCreate({ role: role.trim(), company: company.trim(), text: text.trim() }); setRole(""); setCompany(""); setText(""); setToggled(false); };
  return (
    <div className="interview-role-picker" data-interview-role-picker>
      {ordered.length > 0
        ? <label className="interview-role-select">{he ? "בחירת משרה שמורה" : "Choose a saved role"}<select className="form-control" data-interview-role-select value="" onChange={event => { if (event.target.value) onOpen(event.target.value); }}><option value="">{he ? "בחרו משרה…" : "Choose a role…"}</option>{ordered.map(item => <option data-interview-role={item.id} data-closed={item.closed ? "true" : "false"} key={item.id} value={item.id}>{item.role} · {item.company}{item.closed ? (he ? " · סגורה" : " · closed") : ""}</option>)}</select></label>
        : <p className="interview-role-empty">{he ? "עדיין אין משרות שמורות. הקלידו משרה ידנית:" : "No saved roles yet. Type a role manually:"}</p>}
      <div className="interview-role-manual" data-interview-role-manual>
        {!noSaved && <button className="text-button" type="button" aria-expanded={open} data-manual-toggle onClick={() => setToggled(value => !value)}>{he ? "או הקלידו משרה ידנית" : "Or type a role manually"}</button>}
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
