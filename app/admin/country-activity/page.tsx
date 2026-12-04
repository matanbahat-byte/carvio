import { reportDay } from "@/lib/country-activity";
import { guestGateway, guestGatewayRpc } from "@/lib/guest-gateway";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false }, referrer: "no-referrer" };

const columns = [
  ["guest_visitors", "מבקרים אורחים", "Guest visitors"],
  ["signed_visitors", "מבקרים מחוברים", "Signed-in visitors"],
  ["guest_active", "אורחים פעילים", "Active guests"],
  ["signed_active", "מחוברים פעילים", "Active accounts"],
  ["searches", "חיפושים", "Searches"],
  ["source_opens", "פתיחות מקור", "Source opens"],
  ["saves", "שמירות", "Saves"],
  ["tool_opens", "פתיחות כלי", "Tool opens"],
  ["tool_completions", "השלמות בכלים", "Tool completions"],
  ["workspace_actions", "פעולות בסביבת העבודה", "Workspace actions"],
] as const;
type CountryRow = Record<(typeof columns)[number][0], number> & { country: string | null };

async function hasAccess() {
  try {
    const client = await createServerSupabaseClient();
    const { data, error } = await client.auth.getUser();
    if (error || !data.user?.email_confirmed_at || data.user.is_anonymous) return false;
    const access = await client.rpc("carvio_country_admin_access").abortSignal(AbortSignal.timeout(5000));
    return !access.error && access.data === true;
  } catch {
    return false;
  }
}

async function loadReport(day: string): Promise<CountryRow[] | null> {
  const config = guestGateway();
  if (!config || process.env.NEXT_PUBLIC_COUNTRY_ACTIVITY_ENABLED !== "true") return null;
  try {
    const result = await guestGatewayRpc(config, "carvio_country_activity", { p_day: day, p_test: config.isTest });
    return result.ok ? await result.json() : null;
  } catch {
    return null;
  }
}

export default async function CountryActivityPage({ searchParams }: { searchParams: Promise<{ lang?: string; day?: string }> }) {
  const query = await searchParams;
  const lang = query.lang === "en" ? "en" : "he";
  const label = (he: string, en: string) => lang === "he" ? he : en;
  const day = reportDay(query.day);
  const allowed = await hasAccess();
  const report = allowed ? await loadReport(day) : null;
  const names = new Intl.DisplayNames([lang], { type: "region" });
  const numbers = new Intl.NumberFormat(lang);

  return (
    <main dir={lang === "he" ? "rtl" : "ltr"} className="mx-auto max-w-7xl space-y-5 p-6">
      <h1 className="text-2xl font-semibold">{label("כניסות ופעילות לפי מדינה", "Visits and activity by country")}</h1>
      {!allowed ? (
        <p>{label("הדוח זמין למנהלי מערכת מורשים בלבד.", "This report is restricted to authorized administrators.")}</p>
      ) : (
        <>
          <form className="flex flex-wrap items-end gap-3">
            <input type="hidden" name="lang" value={lang} />
            <label className="grid gap-1">
              {label("תאריך לפי שעון ישראל", "Date in Israel time")}
              <input className="rounded border p-2" type="date" name="day" defaultValue={day} max={reportDay()} required />
            </label>
            <button type="submit" className="rounded border px-4 py-2">{label("הצג דוח", "Show report")}</button>
          </form>
          {report === null ? <p>{label("נתוני המדינות אינם זמינים כרגע.", "Country data is currently unavailable.")}</p>
            : !report.length ? <p>{label("לא נקלטו אירועים לדוח בתאריך הזה.", "No reportable events were recorded on this date.")}</p>
            : (
              <div className="overflow-x-auto rounded border">
                <table className="w-full text-start text-sm">
                  <thead><tr>
                    <th scope="col" className="p-3 text-start">{label("מדינה", "Country")}</th>
                    {columns.map(([key, he, en]) => <th key={key} scope="col" className="p-3 text-end">{label(he, en)}</th>)}
                  </tr></thead>
                  <tbody>
                    {report.map(row => (
                      <tr key={row.country ?? "unknown"} className="border-t">
                        <th scope="row" className="whitespace-nowrap p-3 text-start">{row.country ? names.of(row.country) : label("לא ידועה", "Unknown")}</th>
                        {columns.map(([key]) => <td key={key} className="p-3 text-end tabular-nums">{numbers.format(row[key])}</td>)}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          <p className="text-sm">{label(
            "ספירת המבקרים והפעילים היא ייחודית לכל מדינה ויום. מי שהשתמש כאורח וגם התחבר עשוי להופיע בשתי העמודות.",
            "Visitor and active counts are unique per country and day. Someone who visited as a guest and signed in may appear in both columns.",
          )}</p>
        </>
      )}
    </main>
  );
}
