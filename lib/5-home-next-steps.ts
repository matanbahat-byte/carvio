// "My next step" for returning users. Built only from dates and actions the user saved on their
// applications. Nothing is inferred, and nothing is invented for applications without data.
export type HomeNextStepApplication = { id: string; role: string; company: string; status: string; nextStep: string; nextStepDue: string; eventDateTime: string; eventType: string; lastActivityAt?: string };
export type HomeNextStep = { id: string; applicationId: string; kind: "event" | "due" | "set-step"; label: string; detail: string; when: string; interview: boolean };
const CLOSED = ["Accepted", "Rejected", "Withdrawn"];
const DAY = 86400000;
function localDay(value: string, now: number): number | null {
  const time = Date.parse(value);
  if (!value || !Number.isFinite(time)) return null;
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  const target = dateOnly ? new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3])) : new Date(time);
  const current = new Date(now);
  const a = Date.UTC(target.getFullYear(), target.getMonth(), target.getDate());
  const b = Date.UTC(current.getFullYear(), current.getMonth(), current.getDate());
  return Math.round((a - b) / DAY);
}
function whenLabel(offset: number, value: string, he: boolean): string {
  if (offset < 0) return he ? "באיחור" : "Overdue";
  if (offset === 0) return he ? "היום" : "Today";
  if (offset === 1) return he ? "מחר" : "Tomorrow";
  const date = /^(\d{4})-(\d{2})-(\d{2})$/.test(value) ? new Date(Number(value.slice(0, 4)), Number(value.slice(5, 7)) - 1, Number(value.slice(8, 10))) : new Date(value);
  if (offset <= 6) return he ? `ביום ${new Intl.DateTimeFormat("he-IL", { weekday: "long" }).format(date).replace(/^יום\s*/, "")}` : new Intl.DateTimeFormat("en-GB", { weekday: "long" }).format(date);
  return new Intl.DateTimeFormat(he ? "he-IL" : "en-GB", { day: "numeric", month: "short" }).format(date);
}
function offsetPhrase(offset: number, when: string): string { return offset <= 1 ? when.toLowerCase() : `on ${when}`; }
export function homeNextSteps(applications: readonly HomeNextStepApplication[], language: "he" | "en", now: number = Date.now(), limit = 3): HomeNextStep[] {
  const he = language === "he";
  const ranked: { rank: number; item: HomeNextStep }[] = [];
  for (const app of applications) {
    if (CLOSED.includes(app.status) || !app.id) continue;
    const role = app.role.trim(), company = app.company.trim();
    const where = he ? `${role}${company ? ` ב־${company}` : ""}` : `${role}${company ? ` at ${company}` : ""}`;
    const eventOffset = localDay(app.eventDateTime, now);
    const eventTime = Date.parse(app.eventDateTime);
    const eventUpcoming = eventOffset !== null && Number.isFinite(eventTime) && (eventOffset > 0 || (eventOffset === 0 && eventTime >= now - 2 * 3600000)) && eventOffset <= 14;
    if (eventUpcoming && eventOffset !== null) {
      const interview = app.status === "Interview" || /interview|ראיון/i.test(app.eventType);
      const name = interview ? (he ? "ראיון" : "Interview") : app.eventType.trim() || (he ? "פגישה" : "Meeting");
      const when = whenLabel(eventOffset, app.eventDateTime, he);
      ranked.push({ rank: eventOffset, item: { id: `event-${app.id}`, applicationId: app.id, kind: "event", label: he ? `${name} ${when}` : `${name} ${offsetPhrase(eventOffset, when)}`, detail: where, when, interview } });
      continue;
    }
    const step = app.nextStep.trim();
    const dueOffset = localDay(app.nextStepDue, now);
    if (step && dueOffset !== null) {
      ranked.push({ rank: dueOffset < 0 ? 20 + (dueOffset + 1000) / 1000 : 30 + dueOffset, item: { id: `due-${app.id}`, applicationId: app.id, kind: "due", label: step, detail: where, when: whenLabel(dueOffset, app.nextStepDue, he), interview: false } });
      continue;
    }
    if (step) { ranked.push({ rank: 500, item: { id: `due-${app.id}`, applicationId: app.id, kind: "due", label: step, detail: where, when: "", interview: false } }); continue; }
    const activity = Date.parse(app.lastActivityAt || "");
    ranked.push({ rank: 600 - (Number.isFinite(activity) ? Math.min(60, (now - activity) / DAY) / 100 : 0), item: { id: `set-${app.id}`, applicationId: app.id, kind: "set-step", label: he ? `לקבוע צעד הבא${company ? ` ב־${company}` : ""}` : `Set a next step${company ? ` for ${company}` : ""}`, detail: role, when: "", interview: false } });
  }
  return ranked.sort((a, b) => a.rank - b.rank).slice(0, limit).map((entry) => entry.item);
}
