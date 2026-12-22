import { advancedReportRange, comparablePercentChange } from '@/lib/advanced-report-range';

const sections = [
  {id:'traffic',en:'Traffic by entry country',he:'תנועה לפי מדינת כניסה',headers:[['Entry country','מדינת כניסה'],['Guest visits','ביקורי אורחים'],['Account visits','ביקורי חשבונות'],['Change','שינוי']]},
  {id:'countries',en:'Entry country and job-search country',he:'מדינת כניסה מול מדינת חיפוש',headers:[['Entry country','מדינת כניסה'],['Search country','מדינת חיפוש'],['Searches','חיפושים'],['Unique searchers','מחפשים ייחודיים']]},
  {id:'roles',en:'20 most searched roles',he:'20 התפקידים המחופשים ביותר',headers:[['Role','תפקיד'],['Seniority','בכירות'],['Searches','חיפושים'],['Unique searchers','מחפשים ייחודיים']]},
  {id:'demand',en:'20 largest supply gaps',he:'20 פערי ההיצע הגדולים ביותר',headers:[['Role','תפקיד'],['Country / region','מדינה / אזור'],['Unmet searchers','מחפשים שלא מצאו מספיק משרות'],['Priority score','ציון עדיפות']]},
  {id:'outcomes',en:'Search outcomes',he:'תוצאות החיפוש',headers:[['Result state','מצב תוצאות'],['Searches','חיפושים']]},
  {id:'sources',en:'Performance by source',he:'ביצועים לפי מקור',headers:[['Source','מקור'],['Visits','ביקורים'],['Searches','חיפושים'],['Change','שינוי']]},
  {id:'signup',en:'Signups by country and source',he:'הרשמות לפי מדינה ומקור',headers:[['Entry country','מדינת כניסה'],['Source','מקור'],['Completed signups','הרשמות שהושלמו']]},
  {id:'funnel',en:'Conversion funnel',he:'משפך המרה',headers:[['Step','שלב'],['Reached','הגיעו'],['Conversion','המרה'],['Drop-off','נטישה']]},
  {id:'retention',en:'Activity and retention',he:'פעילות ושימור',headers:[['Measure','מדד'],['Guests','אורחים'],['Accounts','חשבונות']]},
  {id:'alerts',en:'Alert subscriptions and email activity',he:'מנויים להתראות ופעילות מיילים',headers:[['Measure','מדד'],['Role','תפקיד'],['Country','מדינה'],['Count','כמות']]},
] as const;

type Lang='he'|'en';
type Cell=number|string|null|{percent:number};
type SectionId=(typeof sections)[number]['id'];
export type AnalyticsDashboardModel = {
  current: {guestDau:number|null;accountDau:number|null;searches:number|null};
  previous: {guestDau:number|null;accountDau:number|null;searches:number|null};
  verifiedThrough:string|null;
  tables:Partial<Record<SectionId,{coverage:'verified'|'partial'|'unavailable';rows:readonly (readonly Cell[])[]}>>;
};

const presets = [['today','Today','היום'],['yesterday','Yesterday','אתמול'],['7d','7 days','7 ימים'],['30d','30 days','30 ימים'],['custom','Custom dates','טווח מותאם']] as const;

/** Presentation only: mount from a verified server-only admin reader, not a public data source. */
export function AdvancedAnalyticsDashboard({lang,range,model}:{lang:Lang;range:ReturnType<typeof advancedReportRange>;model:AnalyticsDashboardModel}) {
  const he=lang==='he', t=(en:string,hebrew:string)=>he?hebrew:en;
  const number=new Intl.NumberFormat(lang,{maximumFractionDigits:2});
  const percent=new Intl.NumberFormat(lang,{style:'percent',maximumFractionDigits:1,signDisplay:'auto'});
  const unknown=t('Unknown','לא ידוע');
  const display=(value:Cell) => value === null ? unknown : typeof value === 'number' ? number.format(value) : typeof value === 'object' ? percent.format(value.percent) : value;
  const cards=[['guestDau','Active guests','אורחים פעילים'],['accountDau','Active accounts','חשבונות פעילים'],['searches','Searches','חיפושים']] as const;
  return <main lang={lang} dir={he?'rtl':'ltr'} className="min-h-screen bg-slate-50 text-slate-900">
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-7 sm:px-7 lg:py-10">
      <header className="border-b border-slate-200 pb-5">
        <p className="text-sm font-semibold text-teal-800">CARVIO · {t('Admin','ניהול')}</p>
        <h1 className="mt-1 text-3xl font-bold sm:text-4xl">{t('Search and behavior analytics','ניתוח חיפוש ופעילות')}</h1>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-600">{t('Visits, searches and results in Israel time. Guest and account counts are separate.','ביקורים, חיפושים ותוצאות לפי שעון ישראל. ספירת אורחים וחשבונות מוצגת בנפרד.')}</p>
      </header>
      <form method="get" className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-4" aria-label={t('Reporting dates','תאריכי דוח')}>
        <input type="hidden" name="lang" value={lang} />
        <label className="grid min-w-36 gap-1 text-sm font-semibold">{t('Range','טווח')}
          <select name="range" defaultValue={range.preset} className="h-11 rounded-lg border border-slate-400 bg-white px-3 text-base font-normal">
            {presets.map(([key,en,he])=><option key={key} value={key}>{t(en,he)}</option>)}
          </select>
        </label>
        <label className="grid min-w-0 gap-1 text-sm font-semibold">{t('From (custom)','מתאריך (טווח מותאם)')}
          <input type="date" name="from" defaultValue={range.from} max={range.today} className="h-11 min-w-0 rounded-lg border border-slate-400 bg-white px-2 text-base font-normal" />
        </label>
        <label className="grid min-w-0 gap-1 text-sm font-semibold">{t('To (custom)','עד תאריך (טווח מותאם)')}
          <input type="date" name="to" defaultValue={range.to} max={range.today} className="h-11 min-w-0 rounded-lg border border-slate-400 bg-white px-2 text-base font-normal" />
        </label>
        <button className="min-h-11 rounded-lg bg-teal-800 px-4 text-sm font-semibold text-white hover:bg-teal-900 focus-visible:outline-2 focus-visible:outline-offset-2" type="submit">{t('Apply dates','סינון לפי תאריכים')}</button>
      </form>
      {range.invalidCustom&&<p role="alert" className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-900">{t('Choose a valid custom range of up to 90 days. No custom range was applied.','יש לבחור טווח תקין של עד 90 יום. הטווח המותאם לא הוחל.')}</p>}
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-700">
        <li>{t('Selected','נבחר')}: <bdi dir="ltr" className="whitespace-nowrap">{range.from} – {range.to}</bdi></li>
        <li>{t('Previous period','תקופה קודמת')}: <bdi dir="ltr" className="whitespace-nowrap">{range.previousFrom} – {range.previousTo}</bdi></li>
        {model.verifiedThrough&&<li>{t('Verified through','אומת עד')}: <bdi dir="ltr" className="whitespace-nowrap">{model.verifiedThrough}</bdi></li>}
      </ul>
      <div className="grid gap-3 sm:grid-cols-3">
        {cards.map(([name,en,he])=>{
          const current=model.current[name], change=comparablePercentChange(current,model.previous[name]);
          return <article key={name} className="rounded-xl border border-slate-200 bg-white px-4 py-3">
            <h2 className="text-sm font-semibold text-slate-700">{t(en,he)}</h2>
            <p className="mt-1 break-words text-2xl font-bold tabular-nums">{display(current)}</p>
            <p className="mt-1 text-sm text-slate-600">{t('Change vs previous period','שינוי ביחס לתקופה הקודמת')}: {change===null?unknown:<bdi>{display({percent:change})}</bdi>}</p>
          </article>;
        })}
      </div>
      <div className="space-y-4">
        {sections.map(section=>{
          const data=model.tables[section.id], visible=section.id==='roles'||section.id==='demand'?data?.rows.slice(0,20):data?.rows;
          const title=`analytics-${section.id}`;
          return <section key={section.id} aria-labelledby={title} className="min-w-0 rounded-xl border border-slate-200 bg-white">
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
              <h2 id={title} className="text-lg font-bold">{t(section.en,section.he)}</h2>
              {data?.coverage==='partial'&&<span className="rounded-full bg-amber-100 px-2 py-1 text-xs font-semibold text-amber-950">{t('Partial coverage','כיסוי חלקי')}</span>}
            </header>
            {!data||data.coverage==='unavailable'||(!visible?.length&&data.coverage==='partial')?<p className="px-4 py-3 text-sm text-slate-600">{t('Unknown for this date range.','לא ידוע בטווח התאריכים הזה.')}</p>
            :!visible?.length?<p className="px-4 py-3 text-sm text-slate-600">{t('No rows in the verified period.','אין רשומות בתקופה שאומתה.')}</p>
            :<div className="overflow-x-auto rounded-b-xl focus-visible:outline-2 focus-visible:outline-offset-2" role="region" aria-labelledby={title} tabIndex={0}>
              <table className="w-full min-w-[19rem] table-fixed text-sm">
                <thead className="bg-slate-100"><tr>{section.headers.map(([en,he])=><th key={en} scope="col" className="break-words px-2 py-2 text-start text-xs font-semibold text-slate-700 sm:px-4 sm:text-sm">{t(en,he)}</th>)}</tr></thead>
                <tbody>{visible.map((row,i)=><tr key={i} className="border-t border-slate-100 even:bg-slate-50">
                  {section.headers.map(([en],j)=><td key={en} className="break-words px-2 py-2 tabular-nums sm:px-4"><bdi>{display(row[j]??null)}</bdi></td>)}
                </tr>)}</tbody>
              </table>
            </div>}
          </section>;
        })}
      </div>
    </div>
  </main>;
}
