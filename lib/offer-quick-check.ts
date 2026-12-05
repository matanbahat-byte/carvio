// Quick offer check. Uses only the terms the user typed. It never invents a number or a market range.
export type OfferQuickInput = {
  role: string; company: string; baseSalary: string; expected: string; bonus: string; equity: string;
  benefits: string; notice: string; startDate: string; answerBy: string; workModel: string; matters: string;
};
export type OfferQuickResult = {
  terms: { key: string; label: string; value: string }[];
  missing: { key: string; label: string; question: string }[];
  questions: string[];
  comparison: string;
  brief: string;
};
type Lang = "he" | "en";

export const emptyOfferQuick: OfferQuickInput = { role: "", company: "", baseSalary: "", expected: "", bonus: "", equity: "", benefits: "", notice: "", startDate: "", answerBy: "", workModel: "", matters: "" };

function toNumber(value: string) {
  const digits = value.replace(/[,\s]/g, "").match(/\d+(\.\d+)?/);
  return digits ? Number(digits[0]) : NaN;
}

const COPY = {
  en: {
    baseSalary: ["Base salary", "What is the exact base salary, and is it monthly or yearly?"],
    bonus: ["Bonus", "Is there a bonus, how is it decided, and when is it paid?"],
    equity: ["Equity or options", "Is there equity or options, and what are the vesting terms?"],
    benefits: ["Benefits", "Which benefits are included (pension, study fund, health, vacation days, car, phone)?"],
    notice: ["Notice period", "Is there a notice period, and can the start date move around it?"],
    startDate: ["Start date", "What start date do you expect?"],
    answerBy: ["Answer deadline", "How long do I have to decide?"],
    workModel: ["Work model", "What is the on-site, hybrid or remote arrangement?"],
  },
  he: {
    baseSalary: ["שכר בסיס", "מהו שכר הבסיס המדויק, ואם הוא חודשי או שנתי?"],
    bonus: ["בונוס", "האם יש בונוס, איך הוא נקבע ומתי משולם?"],
    equity: ["הון או אופציות", "האם יש הון או אופציות, ומהם תנאי ההבשלה?"],
    benefits: ["הטבות", "אילו הטבות כלולות (פנסיה, קרן השתלמות, בריאות, ימי חופשה, רכב, טלפון)?"],
    notice: ["תקופת הודעה מוקדמת", "האם יש הודעה מוקדמת, ואפשר להתאים את מועד ההתחלה?"],
    startDate: ["מועד התחלה", "איזה מועד התחלה מצופה?"],
    answerBy: ["מועד אחרון למענה", "כמה זמן יש לי להחליט?"],
    workModel: ["מודל עבודה", "מה הסידור: מהמשרד, היברידי או מרחוק?"],
  },
} as const;

export function quickOfferCheck(input: OfferQuickInput, lang: Lang): OfferQuickResult {
  const copy = COPY[lang];
  const keys = ["baseSalary", "bonus", "equity", "benefits", "notice", "startDate", "answerBy", "workModel"] as const;
  const terms: OfferQuickResult["terms"] = [];
  const missing: OfferQuickResult["missing"] = [];
  for (const key of keys) {
    const value = input[key].trim();
    if (value) terms.push({ key, label: copy[key][0], value });
    else missing.push({ key, label: copy[key][0], question: copy[key][1] });
  }
  const offered = toNumber(input.baseSalary);
  const hoped = toNumber(input.expected);
  let comparison = "";
  if (Number.isFinite(offered) && Number.isFinite(hoped) && hoped > 0) {
    const gap = Math.round(((offered - hoped) / hoped) * 100);
    comparison = gap === 0
      ? (lang === "he" ? "השכר המוצע זהה למה שקיוויתם." : "The offered salary matches what you hoped for.")
      : gap > 0
        ? (lang === "he" ? `השכר המוצע גבוה ב־${gap}% ממה שקיוויתם.` : `The offered salary is ${gap}% above what you hoped for.`)
        : (lang === "he" ? `השכר המוצע נמוך ב־${Math.abs(gap)}% ממה שקיוויתם.` : `The offered salary is ${Math.abs(gap)}% below what you hoped for.`);
  }
  const questions = missing.map((item) => item.question);
  const matters = input.matters.trim();
  if (matters) questions.push(lang === "he" ? `איך התפקיד תומך במה שחשוב לי: ${matters}?` : `How does this role support what matters to me: ${matters}?`);
  if (Number.isFinite(offered) && Number.isFinite(hoped) && offered < hoped) questions.push(lang === "he" ? "האם יש מקום לשפר את השכר או להוסיף רכיב אחר?" : "Is there room to improve the salary or add another component?");
  const title = `${input.role.trim() || (lang === "he" ? "התפקיד" : "The role")}${input.company.trim() ? (lang === "he" ? ` ב־${input.company.trim()}` : ` at ${input.company.trim()}`) : ""}`;
  const brief = [
    lang === "he" ? `בדיקת הצעה · ${title}` : `Offer check · ${title}`,
    "",
    lang === "he" ? "מה ידוע:" : "What is known:",
    ...(terms.length ? terms.map((item) => `• ${item.label}: ${item.value}`) : [lang === "he" ? "• עוד לא הוזנו תנאים" : "• No terms entered yet"]),
    ...(comparison ? ["", comparison] : []),
    ...(missing.length ? ["", lang === "he" ? "מה חסר:" : "What is missing:", ...missing.map((item) => `• ${item.label}`)] : []),
    ...(questions.length ? ["", lang === "he" ? "שאלות לשיחה:" : "Questions to ask:", ...questions.map((item, index) => `${index + 1}. ${item}`)] : []),
    "",
    lang === "he" ? "יש לאמת כל תנאי מול ההצעה הרשמית בכתב." : "Verify every term against the official written offer.",
  ].join("\n");
  return { terms, missing, questions, comparison, brief };
}
