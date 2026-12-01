export function reviewResumeText(text: string, language: string) {
  const he = language === "he";
  const t = (a: string, b: string) => he ? a : b;
  const clean = text.trim();
  if (!clean) return [t("הדביקו טקסט כדי להתחיל בבדיקה.", "Paste CV text to start the review.")];
  const lines = clean.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  const results: string[] = [];
  const sections = [
    { pattern: /^(?:professional experience|work experience|experience|employment|ניסיון מקצועי|ניסיון תעסוקתי)\s*[:：]?$/iu, label: t("ניסיון מקצועי", "Professional experience") },
    { pattern: /^(?:education|השכלה|לימודים)\s*[:：]?$/iu, label: t("השכלה", "Education") },
    { pattern: /^(?:skills|technical skills|כישורים|מיומנויות)\s*[:：]?$/iu, label: t("כישורים", "Skills") },
  ];
  const missing = sections.filter(s => !lines.some(line => s.pattern.test(line))).map(s => s.label);
  if (missing.length) results.push(t("מבנה: לא זוהו כותרות נפרדות עבור " + missing.join(", ") + ". אם המידע קיים, שקלו להבליט אותו בכותרות ברורות.", "Structure: separate headings were not recognized for " + missing.join(", ") + ". If present, consider making them easier to locate."));
  else results.push(t("מבנה: זוהו כותרות ניסיון, השכלה וכישורים. בדקו שסדר החלקים מתאים לתפקיד היעד.", "Structure: experience, education and skills headings were recognized. Check that their order suits the target role."));
  const skills = /(?:\b(?:skills|expertise|competenc(?:ies|y)|technologies)\b|כישורים|מיומנויות|מומחיות|יכולות|כלים וטכנולוגיות)/iu.test(clean);
  if (skills) results.push(t("זוהתה התייחסות לכישורים או למומחיות.", "Skills or expertise wording detected."));
  const bullets = lines.filter(line => /^(?:[•●▪◦‣–—*\-]|\d+[.)])\s*/u.test(line));
  if (bullets.length) results.push(t("זוהו שורות בולט בטקסט.", "Bullet lines detected in the text."));
  const content = bullets.length ? bullets : lines;
  const long = content.find(line => line.split(/\s+/).length > 35);
  if (long) results.push(t("קריאות: השורה ״" + long.slice(0, 140) + "״ ארוכה. שקלו לפצל אותה לפעולה ולתוצאה.", "Readability: “" + long.slice(0, 140) + "” is long. Consider splitting it into action and outcome."));
  const duty = content.find(line => /(?:responsible for|duties included|אחריות על|אחראי(?:ת)? על)/iu.test(line));
  if (duty) results.push(t("ניסוח: ״" + duty.slice(0, 140) + "״ מתאר אחריות. הוסיפו פעולה שביצעתם ותוצאה אמיתית, אם ידועה.", "Wording: “" + duty.slice(0, 140) + "” describes responsibility. Add a specific action and actual outcome, if known."));
  const metric = content.find(line => /\d+(?:[.,]\d+)?\s*(?:%|percent|אחוז|employees|customers|hires|users|עובדים|לקוחות|גיוסים|משתמשים)/iu.test(line));
  if (/\d/u.test(clean)) results.push(t("זוהו מספרים בטקסט; לא ניתן לקבוע אוטומטית אם הם הישגים או תאריכים.", "Numbers detected; this check cannot determine whether they represent achievements or dates."));
  if (metric) results.push(t("מדדים: ״" + metric.slice(0, 140) + "״ כולל מדד אפשרי. בדקו שההקשר, התקופה והתרומה שלכם ברורים.", "Metrics: “" + metric.slice(0, 140) + "” contains a possible metric. Check that context, timeframe and your contribution are clear."));
  else results.push(t("הישגים: לא זוהה מדד בהקשר מוכר. אם יש נתונים אמיתיים, הוסיפו היקף, שינוי או תוצאה; היעדר מדדים מספריים אינו מעיד על היעדר הישגים. גם הישגים איכותניים תקפים; אין צורך להמציא מספרים.", "Achievements: no metric in a recognized context was found. If you have real figures, add scale, change or outcome; Lack of numerical metrics does not establish that achievements are missing. Qualitative achievements are valid too; never invent numbers."));
  results.push(t("הבדיקה מבוססת על הטקסט בלבד, לא על העיצוב או איכות הניסיון. להתאמה לתפקיד השתמשו בכלי ההתאמה למשרה.", "This check uses text only, not visual layout or professional quality. Use the job-fit tool for role-specific alignment."));
  return results;
}

export function cleanResumeDraft(text: string) {
  return text.trim().replace(/\r\n/g, "\n").replace(/\n[ \t]*\n(?:[ \t]*\n)+/g, "\n\n");
}
