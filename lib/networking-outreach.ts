import type { MessageProfile } from "./decision-support";

// Only infer a goal when the recorded next move clearly describes a supported message.
export function networkingOutreachAction(nextAction: string, language: "he" | "en"): { intent?: MessageProfile["intent"]; context: string } {
  const action = nextAction.trim();
  if (/^(?:thank\b|send (?:a )?thank[- ]you\b|להודות(?:\s|$)|לשלוח (?:הודעת )?תודה(?:\s|$))/i.test(action)) {
    const introduction = /\b(?:for (?:the |an? )?(?:introduction|intro)|for introducing)\b|על (?:ההיכרות|החיבור|הקישור)/i.test(action);
    return { intent: "Thank them", context: introduction ? (language === "he" ? "תודה שחיברת בינינו" : "I appreciate you making the introduction") : "" };
  }
  if (/^(?:ask for (?:a )?(?:short |quick |brief )?(?:call|chat)\b|schedule (?:a )?(?:coffee chat|call)\b|לבקש שיחה(?:\s|$)|לקבוע שיחה(?:\s|$))/i.test(action)) return { intent: "Request a conversation", context: "" };
  if (/^(?:ask for (?:a )?referral\b|לבקש הפניה(?:\s|$))/i.test(action)) return { intent: "Ask for a referral", context: "" };
  return { context: "" };
}
