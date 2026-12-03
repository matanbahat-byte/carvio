"use client";
import {Suspense,useState} from "react";
import {useSearchParams} from "next/navigation";
import Link from "next/link";
function Unsubscribe(){
 const params=useSearchParams();const token=params.get("t")||"";const he=params.get("lang")!=="en";
 const [state,setState]=useState<"idle"|"busy"|"done"|"error">("idle");
 const t=(a:string,b:string)=>he?a:b;
 const valid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(token);
 async function stop(){
  setState("busy");
  try{const r=await fetch(`/api/radar/unsubscribe?t=${encodeURIComponent(token)}`,{method:"POST"});setState(r.ok?"done":"error");}catch{setState("error");}
 }
 return <main dir={he?"rtl":"ltr"} lang={he?"he":"en"} className="mx-auto grid min-h-screen max-w-xl content-center gap-4 px-6 py-10 text-[#134e4a]">
  <h1 className="text-2xl font-extrabold">{t("להפסיק לקבל התראות משרות?","Stop job alert emails?")}</h1>
  {state==="done"?<p role="status" className="rounded-xl bg-teal-50 p-4 font-bold">{t("ההתראות הופסקו. לא נשלח אליך עוד מייל. אפשר להפעיל אותן מחדש בכל עת מסביבת העבודה.","Alerts stopped. We won't email you again. You can turn them back on anytime from your workspace.")}</p>:<>
   <p>{valid?t("לחיצה על הכפתור תפסיק את כל מיילי המשרות מ־CARVIO. ההעדפות שלך יישמרו.","Clicking the button stops all job emails from CARVIO. Your preferences stay saved."):t("הקישור אינו תקין. אפשר להפסיק התראות גם מסביבת העבודה.","This link isn't valid. You can also stop alerts from your workspace.")}</p>
   {valid&&<button type="button" disabled={state==="busy"} onClick={stop} className="min-h-12 rounded-2xl bg-teal-700 px-6 py-3 font-extrabold text-white">{t("כן, להפסיק התראות","Yes, stop alerts")}</button>}
   {state==="error"&&<p role="alert" className="font-bold text-red-700">{t("לא הצלחנו להפסיק כרגע. נסו שוב בעוד רגע.","We couldn't stop alerts right now. Please try again shortly.")}</p>}
  </>}
  <Link href="/?workspace=1" className="font-bold text-teal-800 underline">{t("לסביבת העבודה","Go to your workspace")}</Link>
 </main>;
}
export default function Page(){return <Suspense><Unsubscribe/></Suspense>;}
