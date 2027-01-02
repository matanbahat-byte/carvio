import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { relocationPilotEnabled } from "@/lib/relocation-flag";
import { destinationById, destinationSearches, EVIDENCE_CATEGORIES, RELOCATION_DESTINATIONS } from "@/lib/relocation-destinations";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "עבודה בחו״ל ורילוקיישן לישראלים | CAMVIO",
  description: "חיפוש משרות ביעד שבחרתם, עם הבחנה ברורה בין התאמה מאומתת לבין זכאות שלא ידועה.",
  robots: { index: false, follow: false },
};

type Params = { [key: string]: string | string[] | undefined };

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] ?? "" : value ?? "");

export default async function RelocationPage({ searchParams }: { searchParams: Promise<Params> }) {
  if (!relocationPilotEnabled()) notFound();
  // The pilot is Hebrew-only on purpose: the audience is Israeli and the sample is small, so a
  // ?lang parameter is ignored here rather than half-translated. There is no English route to advertise.
  const p = await searchParams;
  const role = one(p.role).trim();
  const destinationId = one(p.destination);
  const city = one(p.city).trim();
  const saved = one(p.saved) === "1";
  const destination = destinationId ? destinationById(destinationId) : null;
  const searches = destination && role ? destinationSearches(role, destination) : [];

  return (
    <main dir="rtl" lang="he" className="mx-auto w-full max-w-3xl px-4 py-8">
      <header className="mb-6">
        <p className="text-xs font-bold text-[#0f766e]">פיילוט · 10% מהמאמץ</p>
        <h1 className="mt-1 text-2xl font-black leading-tight text-[#18223c] sm:text-3xl">עבודה בחו״ל ורילוקיישן לישראלים</h1>
        <p className="mt-2 text-sm leading-6 text-[#526b63]">
          בוחרים תפקיד ויעד, ומקבלים את החיפושים המתאימים ליעד. כל משרה שמוצגת כאן נושאת את הראיה שמאחוריה, והבחנה
          ברורה בין התאמה מאומתת לבין זכאות שלא ידועה. אין כאן הבטחה לזכאות, לוויזה או לסיוע במעבר.
        </p>
      </header>

      <form method="get" className="rounded-2xl border border-[#ccfbf1] bg-white p-4 shadow-[0_16px_50px_rgba(19,78,74,0.08)]">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-sm font-bold text-[#18223c]">איזה תפקיד אתם מחפשים?</span>
            <input name="role" defaultValue={role} placeholder="לדוגמה: Customer Support" className="min-h-11 w-full rounded-xl border border-[#b9e5dc] px-3 text-sm" />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-bold text-[#18223c]">מדינת יעד</span>
            <select name="destination" defaultValue={destinationId} className="min-h-11 w-full rounded-xl border border-[#b9e5dc] px-3 text-sm">
              <option value="">בחרו יעד</option>
              {RELOCATION_DESTINATIONS.map(d => <option key={d.id} value={d.id}>{d.he}</option>)}
            </select>
          </label>
          <label className="block sm:col-span-2">
            <span className="mb-1 block text-sm font-bold text-[#18223c]">עיר (לא חובה)</span>
            <input name="city" defaultValue={city} placeholder={destination ? destination.cities.join(', ') : 'למשל: Lisbon'} className="min-h-11 w-full rounded-xl border border-[#b9e5dc] px-3 text-sm" />
          </label>
        </div>
        <button type="submit" className="mt-4 min-h-11 w-full rounded-xl bg-[#0f766e] px-4 text-sm font-extrabold text-white">חיפוש ביעד</button>
        <p className="mt-2 text-xs text-[#526b63]">החיפוש חינם ואינו דורש הרשמה.</p>
      </form>

      {destination && role && (
        <section className="mt-6" aria-label="חיפושים ליעד">
          <h2 className="text-lg font-black text-[#18223c]">חיפושים ל{destination.he}</h2>
          <p className="mt-1 text-xs leading-5 text-[#526b63]">
            הקישורים פותחים חיפוש באתר אחר, לא מודעת משרה. בדקו זמינות וזכאות באתר המקור. CAMVIO אינו מציע ואינו מבטיח
            רילוקיישן, ויזה או הרשאת עבודה.
          </p>
          <ul className="mt-3 grid gap-2">
            {searches.map(link => (
              <li key={link.id}>
                <a href={link.url} target="_blank" rel="noopener noreferrer" data-relocation-provider={link.id}
                  className="flex min-h-14 items-center justify-between rounded-xl border border-[#b9e5dc] bg-white px-3 py-2 text-sm font-bold text-[#18223c]">
                  <span>{link.name}</span>
                  <span className="rounded-lg bg-[#e0f5ee] px-2 py-1 text-xs font-bold text-[#0f766e]">חיפוש</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-6 rounded-2xl border border-[#ccfbf1] bg-white p-4" aria-label="מסננים">
        <h2 className="text-base font-black text-[#18223c]">מסננים שייפתחו כשיש ראיה</h2>
        <p className="mt-1 text-xs leading-5 text-[#526b63]">
          שלושת המסננים האלה עדיין סגורים, כי אין לנו ראיה מהתיאור של המשרה שמאחוריהם. הם לא מוסתרים ולא מעמידים פנים
          שהם עובדים.
        </p>
        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          {["דוברי עברית", "חבילת רילוקיישן", "חסות ויזה"].map(label => (
            <button key={label} type="button" disabled aria-disabled="true"
              className="min-h-11 cursor-not-allowed rounded-xl border border-dashed border-[#b9e5dc] bg-[#f7fbfa] px-3 text-sm font-bold text-[#7d928b]">
              {label} · בקרוב
            </button>
          ))}
        </div>
      </section>

      <section className="mt-6 rounded-2xl border border-[#ccfbf1] bg-white p-4" aria-label="קטגוריות ראיה">
        <h2 className="text-base font-black text-[#18223c]">איך נקבעת התאמה</h2>
        <p className="mt-1 text-xs leading-5 text-[#526b63]">כל משרה שתפורסם כאן תסווג לאחת משבע הקטגוריות, עם המשפט שמצדיק אותה מהתיאור הרשמי.</p>
        <ol className="mt-3 grid gap-1 text-sm leading-6 text-[#18223c]">
          {EVIDENCE_CATEGORIES.map(category => <li key={category.id}>{category.id}. {category.he}</li>)}
        </ol>
      </section>

      <section className="mt-6 rounded-2xl border border-[#99f6e4] bg-[#f0fdfa] p-4" aria-label="התעניינות">
        <h2 className="text-base font-black text-[#18223c]">רוצים לדעת כשיש משרות ליעד הזה?</h2>
        {saved ? (
          <p className="mt-2 text-sm font-bold text-[#0f766e]">נרשמתם. נעדכן רק כשיש משרה חדשה ליעד ולנו נכון, ואפשר להסיר בכל רגע.</p>
        ) : (
          <form action="/api/relocation-interest" method="post" className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
            <input type="hidden" name="destination" value={destinationId} />
            <input type="hidden" name="role" value={role} />
            <label className="block">
              <span className="mb-1 block text-xs font-bold text-[#18223c]">תפקיד</span>
              <input name="roleText" defaultValue={role} className="min-h-11 w-full rounded-xl border border-[#b9e5dc] px-3 text-sm" />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-bold text-[#18223c]">המייל שלכם</span>
              <input name="email" type="email" required className="min-h-11 w-full rounded-xl border border-[#b9e5dc] px-3 text-sm" />
            </label>
            <button type="submit" className="min-h-11 self-end rounded-xl bg-[#0f766e] px-4 text-sm font-extrabold text-white">עדכנו אותי</button>
            <label className="sm:col-span-3 flex items-start gap-2 text-xs leading-5 text-[#526b63]">
              <input type="checkbox" name="consent" value="1" required className="mt-1" />
              <span>אני מסכים/ה לקבל עדכון על משרות ביעד הזה, ויודע/ת שאפשר להסיר בכל רגע. לא נשלח דבר אחר.</span>
            </label>
          </form>
        )}
      </section>

      <footer className="mt-6 text-xs leading-5 text-[#526b63]">
        CAMVIO אינו קשור ואינו מאושר על ידי אף אוניברסיטה, מעסיק או סוכנות רילוקיישן. הזכאות לכל משרה נקבעת על ידי
        המעסיק בלבד.
      </footer>
    </main>
  );
}
