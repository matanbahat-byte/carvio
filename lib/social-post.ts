// Professional post draft. Built only from what the user typed: no invented facts, numbers or claims.
export type PostPlatform = "LinkedIn" | "Instagram" | "Facebook";
export type PostGoal = "Share expertise" | "Tell a story" | "Start a conversation" | "Celebrate a milestone" | "Job-search visibility";
export type PostTone = "Thoughtful" | "Bold" | "Warm" | "Practical" | "Inspirational";
export type PostLength = "Short" | "Medium" | "Long";
export type PostInput = { platform: PostPlatform; topic: string; audience: string; goal: PostGoal; tone: PostTone; length: PostLength; keyPoint: string; callToAction: string };
type Lang = "he" | "en";

const EN_STOP = new Set(["the", "and", "for", "with", "from", "that", "this", "your", "our", "how", "why", "what", "when", "about", "into", "over", "after", "before", "lessons", "lesson", "thoughts", "tips"]);
const HE_STOP = new Set(["של", "על", "עם", "את", "אני", "הוא", "היא", "מה", "איך", "למה", "כל", "זה", "זו", "לא", "גם", "או", "אבל", "אחרי", "לפני"]);

function clean(value: string) {
  return value.replace(/\s+/g, " ").replace(/[—–]/g, ", ").trim();
}
function stripEnd(value: string) {
  return clean(value).replace(/[.!?:;,]+$/u, "");
}
function sentence(value: string) {
  const text = stripEnd(value);
  return text ? `${text}.` : "";
}
function lowerFirst(value: string) {
  const first = value.split(" ")[0] || "";
  return /^[A-Z][a-z]+$/.test(first) ? first.toLowerCase() + value.slice(first.length) : value;
}
function upperFirst(value: string, lang: Lang) {
  return lang === "he" || !value ? value : value.charAt(0).toUpperCase() + value.slice(1);
}

export function postHashtags(text: string, lang: Lang, platform: PostPlatform) {
  const stop = lang === "he" ? HE_STOP : EN_STOP;
  const words = clean(text).split(/[^\p{L}\p{N}]+/u).filter((word) => word.length >= (lang === "he" ? 3 : 4) && !stop.has(word.toLowerCase()) && !/^\d+$/.test(word));
  const unique: string[] = [];
  for (const word of words) {
    const tag = lang === "he" ? word : word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    if (!unique.includes(tag)) unique.push(tag);
  }
  const limit = platform === "LinkedIn" ? 3 : platform === "Instagram" ? 5 : 2;
  return unique.slice(0, Math.min(limit, 3)).map((tag) => `#${tag}`);
}

export function generateSocialPost(profile: PostInput, lang: Lang) {
  const he = lang === "he";
  const topic = stripEnd(profile.topic);
  const point = stripEnd(profile.keyPoint);
  const audience = stripEnd(profile.audience);
  const cta = clean(profile.callToAction) || (he ? "מה הניסיון שלכם?" : "What has your experience been?");
  const subjectRaw = topic || point || (he ? "משהו שלמדתי לאחרונה" : "something I learned recently");
  const subject = he ? subjectRaw : lowerFirst(subjectRaw);

  const hooks: Record<PostTone, string> = he
    ? {
        Thoughtful: `חשבתי על ${subject}.`,
        Bold: point ? `דעה שלא כולם יסכימו איתה: ${point}.` : `נגיד את זה ישר: ${subject}.`,
        Warm: `רוצה לספר לכם על ${subject}.`,
        Practical: `${upperFirst(subject, lang)}: מה שעבד בפועל.`,
        Inspirational: `שינוי גדול מתחיל לפעמים בצעד קטן. ${upperFirst(subject, lang)}.`,
      }
    : {
        Thoughtful: `I have been thinking about ${subject}.`,
        Bold: point ? `An opinion not everyone will share: ${point}.` : `Let me say it plainly: ${subject}.`,
        Warm: `I want to share something about ${subject}.`,
        Practical: `${upperFirst(subject, lang)}: what worked in practice.`,
        Inspirational: `Big change often starts with a small step. ${upperFirst(subject, lang)}.`,
      };

  const bridges: Record<PostGoal, string> = he
    ? {
        "Share expertise": "מה שלמדתי:",
        "Tell a story": "מה שהתברר לי בדרך:",
        "Start a conversation": "אני לא טוען שזו התשובה היחידה. אשמח לשמוע אחרת.",
        "Celebrate a milestone": "רגע לעצור ולהגיד תודה.",
        "Job-search visibility": "זה גם הכיוון שאני רוצה להמשיך בו בתפקיד הבא.",
      }
    : {
        "Share expertise": "What I learned:",
        "Tell a story": "What became clear along the way:",
        "Start a conversation": "I do not think this is the only answer. I would like to hear yours.",
        "Celebrate a milestone": "A moment to pause and say thank you.",
        "Job-search visibility": "It is also the direction I want to keep going in my next role.",
      };

  const lines: string[] = [hooks[profile.tone]];
  // Bold already opens with the key point, so do not repeat it right after.
  const pointLine = point && !(profile.tone === "Bold") ? sentence(upperFirst(point, lang)) : "";
  lines.push(`${bridges[profile.goal]}${pointLine ? `\n${pointLine}` : ""}`);

  if (profile.length !== "Short" && audience) {
    lines.push(he ? `אם אתם ${audience}, שווה לבדוק איפה זה נכון גם אצלכם.` : `If you work with ${audience}, it is worth checking where this holds for you too.`);
  }
  if (profile.length === "Long") {
    lines.push(he ? "שלוש שאלות לקחת מכאן:\n1. מה כבר עובד?\n2. מה אפשר לפשט?\n3. מה הצעד הקטן הבא?" : "Three questions to take from this:\n1. What is already working?\n2. What can be simplified?\n3. What is the next small step?");
  }
  lines.push(cta);

  const tags = [...postHashtags(topic || point, lang, profile.platform), ...(profile.platform === "LinkedIn" ? ["#CareerGrowth"] : profile.platform === "Instagram" ? ["#CareerJourney"] : [])];
  let body = lines.filter(Boolean).join("\n\n");
  if (profile.platform === "Facebook") body = body.replace(/\n\n(?=\d\.)/g, "\n");
  return `${body}\n\n${tags.join(" ")}`.trim();
}
