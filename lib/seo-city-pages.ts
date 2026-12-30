import { professionBySlug } from './israel-job-professions.ts';
import { publicIsraelJobsIndex } from './public-israel-jobs-data.ts';
import { professionResult } from './israel-profession-pilot.ts';
import { isPhase3Slug, phase3Inventory } from './seo-phase3.ts';
import { SEO_CITIES, type CityPage } from './seo-city-paths.ts';
import type { SeoLanguage } from './israel-jobs-seo.ts';

type CityJob = ReturnType<typeof professionResult>['jobs'][number];

export type CityInventory = { total: number; nationwide: number; companies: number; jobs: CityJob[]; topEmployers: [string, number][]; postedWeek: number };

const inventoryCache = new Map<string, CityInventory>();

// Same source the profession page uses, so a city count can never exceed its nationwide parent.
function baseCohort(slug: string) {
  const profession = professionBySlug(slug);
  if (!profession) return null;
  if (isPhase3Slug(slug)) { const market = phase3Inventory(publicIsraelJobsIndex, slug); return { jobs: market.jobs as CityJob[], total: market.total }; }
  const cohort = professionResult(profession.role, true);
  return { jobs: cohort.jobs as CityJob[], total: cohort.total };
}

// Reads the committed snapshot only, so a city page and its profession page always report the same source.
export function cityInventory(page: CityPage): CityInventory {
  const key = `${page.slug}:${page.city}`;
  const cached = inventoryCache.get(key);
  if (cached) return cached;
  const empty: CityInventory = { total: 0, nationwide: 0, companies: 0, jobs: [], topEmployers: [], postedWeek: 0 };
  const base = baseCohort(page.slug);
  if (!base) return empty;
  const match = SEO_CITIES[page.city].match;
  const jobs = base.jobs.filter(job => match.test(job.location || ''));
  const employerCounts = new Map<string, number>();
  for (const job of jobs) employerCounts.set(job.company, (employerCounts.get(job.company) ?? 0) + 1);
  const weekAgo = Date.parse(publicIsraelJobsIndex.generatedAt) - 7 * 86400000;
  const inventory: CityInventory = {
    total: jobs.length,
    nationwide: base.total,
    companies: employerCounts.size,
    jobs,
    topEmployers: [...employerCounts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 6),
    postedWeek: jobs.filter(job => job.postedAt && Date.parse(job.postedAt) >= weekAgo).length,
  };
  inventoryCache.set(key, inventory);
  return inventory;
}

export type CityCopy = { title: string; description: string; heading: string; intro: string; question: string; answer: string };

type CityCopyInput = { cityHe: string; cityEn: string; professionHe: string; professionEn: string; total: number; companies: number; updatedHe: string; updatedEn: string };

// Copy is written per page, not templated: a city page that repeats its profession page word for word
// is the thin-duplicate case Google already declined to index on nine profession URLs.
export function cityCopy(page: CityPage, language: SeoLanguage, input: CityCopyInput): CityCopy {
  const he = language === 'he';
  if (page.slug === 'product-manager') {
    return he
      ? {
          title: `משרות מנהל/ת מוצר ב${input.cityHe} | ${input.total} משרות פתוחות | CARVIO`,
          description: `משרות ניהול מוצר פתוחות ב${input.cityHe}: ${input.total} משרות מ־${input.companies} מעסיקים, ישירות מדפי הקריירה של החברות. עודכן ${input.updatedHe}. חינם, בלי הרשמה.`,
          heading: `משרות מנהל/ת מוצר ב${input.cityHe}`,
          intro: `רוב משרות ניהול המוצר בישראל מפורסמות ב${input.cityHe} ובסביבתה. במודעה כדאי לבדוק אם האחריות היא על מוצר שלם או על חלק ממנו, למי הצוות מדווח, ומהי צורת העבודה בשבוע. מרחק מהבית ומספר ימי הנוכחות במשרד משתנים בין מעסיק למעסיק גם בתוך אותה עיר, ולכן שווה לפתוח את המודעה המקורית לפני שמגישים.`,
          question: 'האם כל משרות ניהול המוצר בעיר דורשות נוכחות במשרד?',
          answer: 'לא בהכרח. חלקן מציינות היברידי או מרחוק, אבל המידע במאגר חלקי ואינו מכסה את כל המודעות. אם צורת העבודה חשובה לכם, בדקו אותה במודעה המקורית או שאלו את המגייס לפני שלב הראיונות.',
        }
      : {
          title: `Product Manager jobs in ${input.cityEn} | ${input.total} open roles | CARVIO`,
          description: `Product management roles open in ${input.cityEn}: ${input.total} listings from ${input.companies} employers, taken straight from company career pages. Updated ${input.updatedEn}. Free, no sign-up.`,
          heading: `Product Manager jobs in ${input.cityEn}`,
          intro: `Most product management roles in Israel are posted in and around ${input.cityEn}. In a listing, check whether the role owns a whole product or a slice of one, who the team reports to, and what the week looks like. Commute and in-office days differ by employer even inside the same city, so open the original listing before applying.`,
          question: 'Do all product roles in the city require office days?',
          answer: 'Not necessarily. Some listings name hybrid or remote, but our snapshot only captures that when the employer writes it, and coverage is partial. If the work model matters, confirm it in the original listing or with the recruiter before the interview stage.',
        };
  }
  return he
    ? {
        title: `משרות מפתח/ת תוכנה ב${input.cityHe} | ${input.total} משרות פתוחות | CARVIO`,
        description: `משרות פיתוח תוכנה פתוחות ב${input.cityHe}: ${input.total} משרות מ־${input.companies} מעסיקים, ישירות מדפי הקריירה. סינון לפי מעסיק ותחום. עודכן ${input.updatedHe}.`,
        heading: `משרות פיתוח תוכנה ב${input.cityHe}`,
        intro: `${input.cityHe} מרכזת את מרבית משרות הפיתוח בישראל, וזה גם התחום עם מספר המשרות הגדול ביותר במאגר שלנו. כדאי לסנן קודם לפי סוג הפיתוח — צד שרת, ממשק או Full Stack — ואז לפי מעסיק, כי אותה כותרת משרה יכולה לתאר צוותים שונים לגמרי.`,
        question: 'למה המספר כאן קטן מהמספר בעמוד המקצוע הארצי?',
        answer: 'העמוד הזה מציג רק משרות ששדה המיקום שלהן כולל את שם העיר. משרות היברידיות שמציינות עיר אחרת, ומשרות בלי עיר מזוהה, נספרות רק בעמוד המקצוע הארצי. שני המספרים מגיעים מאותה סריקה.',
      }
    : {
        title: `Software Engineer jobs in ${input.cityEn} | ${input.total} open roles | CARVIO`,
        description: `Software engineering roles open in ${input.cityEn}: ${input.total} listings from ${input.companies} employers, taken straight from company career pages. Updated ${input.updatedEn}.`,
        heading: `Software engineering jobs in ${input.cityEn}`,
        intro: `${input.cityEn} holds most of Israel's software roles, and engineering is the largest field in our index. Filter by the kind of work first — server side, interface, or full stack — and then by employer, because the same job title can describe very different teams.`,
        question: 'Why is the count here lower than the nationwide profession page?',
        answer: 'This page lists only roles whose location field names the city. Hybrid roles that name a different city, and roles with no recognised city, are counted only on the nationwide profession page. Both numbers come from the same snapshot.',
      };
}
