"use client";
import Link from "next/link";
import "./job-radar-first-report.css";

export type FirstReportProps = {
  he: boolean; role: string; place: string; frequencyLabel: string;
  runtimeEnabled: boolean; sentCount: number; nextRunLabel: string | null;
  searchHref: string; busy?: boolean; onManage: () => void; onPause: () => void;
};
// Shown instead of the empty "no jobs yet" state. Everything displayed is a saved preference or a real count; nothing is estimated.
export function JobRadarFirstReport({ he, role, place, frequencyLabel, runtimeEnabled, sentCount, nextRunLabel, searchHref, busy, onManage, onPause }: FirstReportProps) {
  const t = (a: string, b: string) => (he ? a : b);
  const chip = "rounded-full border border-teal-300 bg-white/80 px-3 py-1 text-sm font-bold";
  return <div data-radar-first-report className="grid gap-4">
      <div className="jr-hero" aria-hidden="true">
      <svg className="jr-radar-scene" viewBox="0 0 360 200" focusable="false">
        <defs><linearGradient id="jr-gf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2dd4bf"/><stop offset="1" stopColor="#0f766e"/></linearGradient><linearGradient id="jr-gt" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#ccfbf1"/><stop offset="1" stopColor="#99f6e4"/></linearGradient><linearGradient id="jr-gc" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#14b8a6"/><stop offset="1" stopColor="#0d9488"/></linearGradient><radialGradient id="jr-gg" cx=".5" cy=".5" r=".5"><stop offset="0" stopColor="#fff" stopOpacity=".95"/><stop offset=".45" stopColor="#99f6e4" stopOpacity=".55"/><stop offset="1" stopColor="#99f6e4" stopOpacity="0"/></radialGradient></defs><path d="M-600 160L-300 150Q-100 128 60 150Q130 120 200 140T330 128Q460 118 700 150V230H-600Z" fill="#ccfbf1" opacity=".8"/><path d="M-600 190Q-200 160 40 180T300 165T700 180V230H-600Z" fill="#99f6e4" opacity=".5"/><g transform="translate(-18 0)"><g className="jr-glow"><circle cx="300" cy="50" r="86" fill="url(#jr-gg)"/></g><rect x="14" y="180" width="64" height="50" fill="url(#jr-gf)"/><path d="M14 180L22 172H86L78 180Z" fill="url(#jr-gt)"/><path d="M78 180L86 172V230H78Z" fill="#0f766e" opacity=".85"/><rect x="14" y="180" width="64" height="1.6" fill="#fff" opacity=".55"/><rect x="74" y="156" width="64" height="74" fill="url(#jr-gf)"/><path d="M74 156L82 148H146L138 156Z" fill="url(#jr-gt)"/><path d="M138 156L146 148V230H138Z" fill="#0f766e" opacity=".85"/><rect x="74" y="156" width="64" height="1.6" fill="#fff" opacity=".55"/><rect x="134" y="132" width="64" height="98" fill="url(#jr-gf)"/><path d="M134 132L142 124H206L198 132Z" fill="url(#jr-gt)"/><path d="M198 132L206 124V230H198Z" fill="#0f766e" opacity=".85"/><rect x="134" y="132" width="64" height="1.6" fill="#fff" opacity=".55"/><rect x="194" y="108" width="64" height="122" fill="url(#jr-gf)"/><path d="M194 108L202 100H266L258 108Z" fill="url(#jr-gt)"/><path d="M258 108L266 100V230H258Z" fill="#0f766e" opacity=".85"/><rect x="194" y="108" width="64" height="1.6" fill="#fff" opacity=".55"/><rect x="254" y="84" width="70" height="146" fill="url(#jr-gf)"/><path d="M254 84L262 76H332L324 84Z" fill="url(#jr-gt)"/><path d="M324 84L332 76V230H324Z" fill="#0f766e" opacity=".85"/><rect x="254" y="84" width="70" height="1.6" fill="#fff" opacity=".55"/>
        <g className="jr-dyn"><g transform="translate(304 80)"><g className="jr-pole"><path d="M0 0V-68" stroke="#134e4a" strokeWidth="2.4" strokeLinecap="round"/><circle cx="0" cy="-69" r="2" fill="#f59e0b"/></g><g transform="translate(0 -66)"><g className="jr-cloth-in"><g className="jr-cloth-wave"><path d="M1 0H47L41 13L47 26H1Z" fill="url(#jr-gc)"/><text x="5" y="16.4" fontSize="7.4" fontWeight="800" letterSpacing=".9" fill="#fff" fontFamily="system-ui,Segoe UI,Arial,sans-serif">CARVIO</text></g></g></g></g><g className="jr-man"><g transform="scale(1.2)"><g className="jr-legB"><path d="M0 -24L0 -5" stroke="#0f172a" strokeWidth="5.4" strokeLinecap="round"/><rect x="-3.4" y="-5.2" width="9.2" height="5.2" rx="2.2" fill="#0f172a"/><rect x="-3.4" y="-1.4" width="9.2" height="1.4" rx=".7" fill="#99f6e4"/></g><g className="jr-legA"><path d="M0 -24L0 -5" stroke="#1e293b" strokeWidth="5.4" strokeLinecap="round"/><rect x="-3.4" y="-5.2" width="9.2" height="5.2" rx="2.2" fill="#1e293b"/><rect x="-3.4" y="-1.4" width="9.2" height="1.4" rx=".7" fill="#99f6e4"/></g><g className="jr-upper"><rect x="-9.4" y="-40" width="6.4" height="15" rx="3" fill="#115e59"/><g className="jr-armB"><path d="M0 -38L0 -23" stroke="#0f766e" strokeWidth="4.4" strokeLinecap="round"/><circle cx="0" cy="-22.4" r="2.2" fill="#e8b790"/></g><rect x="-6" y="-41.5" width="12" height="18.5" rx="5" fill="#0d9488"/><rect x="0.6" y="-40" width="4" height="14" rx="2" fill="#2dd4bf" opacity=".45"/><rect x="-3.2" y="-44" width="6.4" height="3.6" rx="1.8" fill="#0f766e"/><rect x="-1.8" y="-46" width="3.6" height="4.4" rx="1.4" fill="#d9a47c"/><ellipse cx="1" cy="-50" rx="4.6" ry="5.2" fill="#e8b790"/><path d="M-4.2 -50.6C-4.6 -56 3.6 -57.6 5.4 -52.4C3.6 -53.8 0.6 -53.4 -1.2 -51.6C-2 -50.8 -3 -50.2 -4.2 -50.6Z" fill="#1f2937"/><circle cx="-0.6" cy="-49.4" r="1.2" fill="#d9a47c"/><g className="jr-armA"><path d="M0 -38L0 -23" stroke="#14b8a6" strokeWidth="4.4" strokeLinecap="round"/><circle cx="0" cy="-22.4" r="2.2" fill="#e8b790"/></g></g></g></g><g className="jr-vic"><path className="jr-spark" d="M344 41Q344 46 349 46Q344 46 344 51Q344 46 339 46Q344 46 344 41Z" fill="#fff"/><path className="jr-spark" d="M274 19.5Q274 24 278.5 24Q274 24 274 28.5Q274 24 269.5 24Q274 24 274 19.5Z" fill="#fff"/><path className="jr-spark" d="M320 -2Q320 2 324 2Q320 2 320 6Q320 2 316 2Q320 2 320 -2Z" fill="#fff"/></g></g></g>
      </svg>
      </div>
    <div className="flex flex-wrap items-center gap-4">
      <div className="jr-sweep" aria-hidden="true"><i/><i/><i/></div>
      <div className="min-w-0 flex-1">
        <p role="status" className="text-lg font-extrabold">{runtimeEnabled ? t("הרדאר פועל ומחפש בשבילך", "Your radar is on and searching") : t("הרדאר מוכן, ההעדפות שלך שמורות", "Your radar is set, your preferences are saved")}</p>
        <p className="text-sm">{runtimeEnabled ? t("נשלח אליך מייל כשיימצאו משרות חדשות שמתאימות.", "We email you when new matching jobs are found.") : t("השליחה עדיין בפיילוט מוגבל ולא הופעלה עבור החשבון שלך, ולכן עוד לא יישלח מייל.", "Sending is still a limited pilot and is not on for your account yet, so no email goes out yet.")}</p>
      </div>
    </div>
    <div>
      <p className="mb-2 text-sm font-bold">{t("הנה מה שהבנו עליך", "Here is what we understood about you")}</p>
      <div className="flex flex-wrap gap-2"><span className={chip}><bdi>{role}</bdi></span>{place && <span className={chip}><bdi>{place}</bdi></span>}<span className={chip}>{frequencyLabel}</span></div>
    </div>
    <dl className="grid grid-cols-2 gap-3">
      <div className="rounded-xl border border-teal-200 bg-white/80 p-3"><dt className="text-sm">{t("משרות שנשלחו אליך", "Jobs sent to you")}</dt><dd className="text-2xl font-extrabold">{sentCount}</dd></div>
      <div className="rounded-xl border border-teal-200 bg-white/80 p-3"><dt className="text-sm">{runtimeEnabled ? t("הדיווח הבא", "Next report") : t("הדיווח הראשון", "First report")}</dt><dd className="text-lg font-extrabold">{runtimeEnabled && nextRunLabel ? nextRunLabel : t("עם הפעלת השליחה", "when sending turns on")}</dd></div>
    </dl>
    <div className="flex flex-wrap items-center gap-3">
      <Link href={searchHref} className="inline-flex min-h-11 items-center rounded-xl border border-teal-700 bg-teal-700 px-5 py-2 text-lg font-bold text-white shadow-md hover:bg-teal-800">{t("צפו בהתאמות הראשונות", "See your first matches")}</Link>
      <button type="button" disabled={busy} onClick={onManage} className="min-h-11 px-2 py-2 font-bold text-teal-800 underline disabled:opacity-50">{t("עריכת ההעדפות", "Edit preferences")}</button>
      <button type="button" disabled={busy} onClick={onPause} className="min-h-11 px-2 py-2 font-bold text-teal-800 underline disabled:opacity-50">{t("השהיה / הפסקת התראות", "Pause / stop alerts")}</button>
    </div>
    <p className="text-xs">{t("הקישור פותח חיפוש מיידי לפי ההעדפות שלך באתרי המשרות. מספר ההתאמות והציון יוצגו רק כשיהיו נתונים אמיתיים.", "The button opens a live search with your preferences on the job sites. Match counts and scores appear only once real data exists.")}</p>
  </div>;
}
