import {guestGateway, guestGatewayRpc, growthGateway} from "@/lib/guest-gateway";

type Retention = {day: number; eligible: number | null; retained: number | null; rate: number | null};
type AccountReport = {
  coverageStart: string | null;
  weeklyMeaningfullyActiveJobSeekers: number | null;
  weeklyAccountsWithQualifyingActionOrConcreteSearch: number | null;
  weeklyObservedIndexedSearches: number | null;
  weeklyIndexedSearchesWithConcreteResult: number | null;
  confirmedEligibleAccounts: number | null;
  weeklyEligibleConfirmations: number | null;
  weeklyReturningAccounts: number | null;
  weeklyToolCompleters: number | null;
  retention: Retention[];
};
type GuestRow = {country: string | null; channel: string | null; visitors: number; returning: number};

export async function GrowthOverview({day, lang}: {day: string; lang: "en" | "he"}) {
  const config = guestGateway();
  if (!config || !growthGateway(config)) return null;
  const t = (he: string, en: string) => lang === "he" ? he : en;
  const number = new Intl.NumberFormat(lang);
  const percent = new Intl.NumberFormat(lang, {style: "percent", maximumFractionDigits: 1});
  const missing = t("לא זמין", "Unavailable");
  const metric = (value: number | null | undefined) => value == null ? missing : number.format(value);
  const report = async <T,>(name: string, args: Record<string, unknown>): Promise<T | null> => {
    try {
      const response = await guestGatewayRpc(config, name, {...args, p_test: config.isTest});
      return response.ok ? await response.json() as T : null;
    } catch {return null;}
  };
  const sameDatabase = config.url === process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const [account, guest] = await Promise.all([
    sameDatabase ? report<AccountReport>("carvio_growth_account_report", {}) : null,
    report<GuestRow[]>("carvio_growth_guest_report", {p_day: day}),
  ]);
  const cards = [
    [t("מחפשי עבודה פעילים משמעותית", "Meaningfully active job seekers"), account?.weeklyMeaningfullyActiveJobSeekers],
    [t("חשבונות חוזרים", "Returning accounts"), account?.weeklyReturningAccounts],
    [t("חשבונות שהשלימו שימוש בכלי", "Accounts that completed a tool action"), account?.weeklyToolCompleters],
    [t("חשבונות מאומתים שאינם ברשימת הבדיקה", "Confirmed accounts after known exclusions"), account?.confirmedEligibleAccounts],
    [t("אימותי חשבון ב־168 שעות", "Eligible confirmations in 168 hours"), account?.weeklyEligibleConfirmations],
  ] as const;
  const searches = account?.weeklyObservedIndexedSearches;
  const concrete = account?.weeklyIndexedSearchesWithConcreteResult;
  const activation = searches && concrete != null ? percent.format(concrete / searches) : missing;
  const regions = new Intl.DisplayNames([lang], {type: "region"});
  const channels: Record<string, string> = {direct: t("ישיר", "Direct"), linkedin: "LinkedIn", meta: "Meta", whatsapp: "WhatsApp",
    community: t("קהילה", "Community"), search: t("חיפוש", "Search"), referral: t("הפניה", "Referral"), email: t("מייל", "Email"), telegram: "Telegram"};
  return <section aria-labelledby="growth-overview" className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 text-slate-900">
    <h2 id="growth-overview" className="text-xl font-semibold">{t("מדדי צמיחה", "Growth metrics")}</h2>
    <p className="text-sm text-slate-600">{t("חלון מתגלגל של 168 שעות. מדד הפעילות סופר חשבונות ייחודיים עם פעולה בעלת ערך, לא צפיות או חיפושים בלבד.", "Rolling 168 hours. Meaningful activity counts distinct accounts with a qualifying action, not pageviews or searches alone.")}</p>
    {config.isTest && <p className="text-sm font-medium">{t("סביבת בדיקה בלבד", "Preview test traffic only")}</p>}
    <dl className="grid gap-3 sm:grid-cols-3">{cards.map(([label,value]) => <div key={label} className="rounded-lg bg-slate-50 p-3">
      <dt className="text-sm font-medium text-slate-700">{label}</dt><dd className="mt-1 text-2xl font-semibold tabular-nums">{metric(value)}</dd>
    </div>)}</dl>
    <p className="text-sm text-slate-600">{t("אימותי חשבון נספרים בנפרד מביקורי אורחים. הם אינם שיעור המרה.", "Account confirmations are counted separately from guest visits. They are not a conversion rate.")}</p>
    <h3 className="font-semibold">{t("חיפוש באינדקס", "Indexed search")}</h3>
    <dl className="grid gap-2 sm:grid-cols-2">
      <div className="rounded-lg border border-slate-200 p-3"><dt>{t("חיפושים שהחזירו משרה באינדקס", "Searches returning a concrete indexed listing")}</dt>
        <dd className="font-semibold">{activation} {searches != null && concrete != null && <bdi dir="ltr">({metric(concrete)} / {metric(searches)})</bdi>}</dd></div>
      <div className="rounded-lg border border-slate-200 p-3"><dt>{t("חשבונות עם פעולה משמעותית או תוצאת חיפוש", "Accounts with a meaningful action or concrete search result")}</dt>
        <dd className="font-semibold">{metric(account?.weeklyAccountsWithQualifyingActionOrConcreteSearch)}</dd></div>
    </dl>
    <p className="text-sm text-slate-600">{t("חשבונות מחוברים בלבד. הופעת משרה בתוצאות אינה מעידה בהכרח על התאמה או על פתיחת המשרה.", "Signed-in accounts only. A returned listing does not prove good match quality or that the listing was opened.")}</p>
    <h3 className="font-semibold">{t("שימור לאחר אימות החשבון", "Retention after account confirmation")}</h3>
    <div className="grid gap-2 sm:grid-cols-3">{[1,7,30].map(day => {
      const row = account?.retention.find(item => item.day === day);
      return <div className="rounded-lg border border-slate-200 p-3" key={day}><strong dir="ltr">D{day}</strong>{" · "}
        {row?.rate == null ? missing : percent.format(row.rate)}
        {row?.eligible != null && <p className="text-sm text-slate-600"><bdi dir="ltr">{metric(row.retained)} / {metric(row.eligible)}</bdi> {t("חשבונות בחלון מלא", "eligible accounts")}</p>}
      </div>;
    })}</div>
    <h3 className="font-semibold">{t("אורחים לפי מדינה וערוץ הגעה", "Guests by country and arrival channel")}</h3>
    <p className="text-sm text-slate-600">{t("יום לפי שעון ישראל. אותו דפדפן עשוי להופיע ביותר מקבוצה אחת.", "Israel calendar day. The same browser can appear in more than one group.")}</p>
    {guest === null ? <p>{missing}</p> : guest.length === 0 ? <p>{t("לא נרשמו ביקורים ביום שנבחר.", "No visits recorded on the selected day.")}</p>
      : <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{guest.map(row => <article key={`${row.country}:${row.channel}`} className="rounded-lg border border-slate-200 p-3">
        <h4 className="break-words font-medium">{row.country ? regions.of(row.country) : t("מדינה לא ידועה", "Unknown country")} · {row.channel ? channels[row.channel] ?? t("לא ידוע", "Unknown") : t("ערוץ לא ידוע", "Unknown channel")}</h4>
        <p className="text-sm"><bdi>{metric(row.visitors)}</bdi> {t("דפדפנים", "browsers")} · <bdi>{metric(row.returning)}</bdi> {t("חוזרים", "returning")}</p>
      </article>)}</div>}
  </section>;
}
