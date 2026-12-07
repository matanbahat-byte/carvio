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
    <div className="flex items-center gap-4">
      <div className="jr-sweep" aria-hidden="true"><i/><i/><i/></div>
      <div className="min-w-0 flex-1">
        <p role="status" className="text-lg font-extrabold">{runtimeEnabled ? t("הרדאר פועל ומחפש בשבילך", "Your radar is on and searching") : t("הרדאר מוכן, ההעדפות שלך שמורות", "Your radar is set, your preferences are saved")}</p>
        <p className="text-sm">{runtimeEnabled ? t("נשלח אליך מייל כשיימצאו משרות חדשות שמתאימות.", "We email you when new matching jobs are found.") : t("השליחה עדיין בפיילוט מוגבל ולא הופעלה עבור החשבון שלך, ולכן עוד לא יישלח מייל.", "Sending is still a limited pilot and is not on for your account yet, so no email goes out yet.")}</p>
      </div>
      <div className="jr-climb hidden sm:block" aria-hidden="true">
        <span className="step"/><span className="step"/><span className="step"/><span className="step"/><span className="step"/>
        <svg className="man" viewBox="0 0 16 24" fill="none" stroke="#134e4a" strokeWidth="2" strokeLinecap="round"><circle cx="8" cy="4" r="3" fill="#134e4a"/><path d="M8 7v9M8 10l-4 3M8 10l4-3M8 16l-3 6M8 16l4 5"/></svg>
        <svg className="flag" viewBox="0 0 16 22" fill="none"><path d="M2 21V1" stroke="#134e4a" strokeWidth="2" strokeLinecap="round"/><path d="M2 2h12l-3 4 3 4H2z" fill="#0d9488"/></svg>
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
