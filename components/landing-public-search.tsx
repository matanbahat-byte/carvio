import { Search } from "lucide-react";
// The browser and build server can have different ICU region names and sort rules.
// Use one shared table so the server-rendered form and hydrated form match.
import landingCountries from "@/lib/phase1-landing-countries.json";
import { PublicSearchForm } from "@/components/public-search-form";

export function LandingPublicSearch({ language }: { language: "he" | "en" }) {
  const he = language === "he";
  const field = "min-h-11 w-full min-w-0 rounded-xl border border-[#a5d8ce] bg-white px-3 py-2 text-sm font-normal text-[#173b36] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-700";

  return (
    <div data-landing-public-search className="mx-auto w-full max-w-xl rounded-2xl border border-[#bee6dc] bg-[#f7fdfb] p-3 text-start text-[#173b36] sm:p-4">
      <PublicSearchForm hasExplicitSearch countries={{}} cities={{}} resumeLabel="" pendingLabel={he ? "מחפשים משרות…" : "Finding jobs…"} className="grid grid-cols-2 items-end gap-2.5">
        <input type="hidden" name="lang" value={language} />
        <label className="col-span-2 grid min-w-0 gap-1 text-sm font-bold">{he ? "תפקיד, תחום או חברה" : "Role, field or company"}
          <input className={field} name="q" maxLength={80} required placeholder={he ? "למשל: בדיקות תוכנה" : "e.g. QA engineer"} />
        </label>
        <label className="grid min-w-0 gap-1 text-sm font-bold">{he ? "מדינה" : "Country"}
          <select className={field} name="country" defaultValue="Israel" required>
            {landingCountries.map(([country, hebrew]) => <option key={country} value={country}>{he ? hebrew : country}</option>)}
          </select>
        </label>
        <label className="grid min-w-0 gap-1 text-sm font-bold">{he ? "עיר (לא חובה)" : "City (optional)"}
          <input className={field} name="city" maxLength={80} placeholder={he ? "למשל: תל אביב" : "e.g. Tel Aviv"} />
        </label>
        <button type="submit" className="col-span-2 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#0f766e] px-4 py-2 text-sm font-bold text-white hover:bg-[#115e59] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700">
          <Search size={17} aria-hidden="true" />{he ? "חיפוש משרות" : "Search jobs"}
        </button>
      </PublicSearchForm>
      <p className="mt-2 text-xs text-[#426359]">{he ? "אפשר לחפש ולפתוח משרות בלי חשבון." : "Search and open jobs without an account."}</p>
    </div>
  );
}
