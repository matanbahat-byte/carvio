type Lang = "en" | "he";
type EmailFeedback = "invalid" | "resend" | "hourly" | "link" | "network" | "send" | "sent";

const EMAIL_COPY: Record<EmailFeedback, Record<Lang, string>> = {
  invalid: { he: "נראה שחסר חלק בכתובת המייל. בדקו ונסו שוב.", en: "Something looks missing from the email address. Check it and try again." },
  resend: { he: "נשלחה בקשה לאחרונה. המתינו דקה לפני שתבקשו קישור נוסף.", en: "There was a recent request. Wait a minute before requesting another link." },
  hourly: { he: "השליחה מוגבלת כרגע. נסו שוב מאוחר יותר, או התחברו באמצעות Google בדפדפן הרגיל.", en: "Email sending is limited right now. Try again later, or use Google in your regular browser." },
  link: { he: "ייתכן שקישור הכניסה פג או שנפתח בדפדפן אחר. בקשו קישור חדש ופתחו אותו בדפדפן שבו ביקשתם אותו.", en: "The link may have expired or opened in a different browser. Request a new link and open it in the same browser." },
  network: { he: "לא הצלחנו להתחבר לשירות. בדקו את החיבור ונסו שוב.", en: "We couldn’t reach the service. Check your connection and try again." },
  send: { he: "לא הצלחנו לשלוח את הקישור כרגע. נסו שוב בעוד כמה דקות או המשיכו עם Google בדפדפן הרגיל.", en: "We couldn’t send the link right now. Try in a few minutes or use Google in your regular browser." },
  sent: { he: "בדקו את תיבת הדואר ואת תיקיית הספאם. פתחו את הקישור בדפדפן שבו ביקשתם אותו. אין צורך בסיסמה.", en: "Check your inbox and spam folder. Open the link in the same browser where you requested it. No password needed." },
};
export const emailAuthMessage = (kind: EmailFeedback, language: Lang) => EMAIL_COPY[kind][language];

export function authErrorMessage(error: unknown, language: Lang, operation: "email" | "signin" = "signin") {
  const value = error as { status?: number; code?: string; name?: string; message?: string } | null;
  const { code, status, name, message } = value ?? {};
  if (operation === "email") {
    // Never echo provider messages or identify whether this address has an account.
    if (code === "user_not_found" || code === "email_not_confirmed" || code === "user_banned" || code === "signup_disabled") return emailAuthMessage("sent", language);
    if (code === "email_address_invalid" || /email.*invalid|invalid.*email/i.test(message || "")) return emailAuthMessage("invalid", language);
    if (code === "over_email_send_rate_limit") return emailAuthMessage("hourly", language);
    if (code === "over_request_rate_limit" || status === 429 || /rate|too many/i.test(message || "")) return emailAuthMessage("resend", language);
    if (code === "otp_expired" || code === "flow_state_expired" || code === "flow_state_not_found" || code === "bad_code_verifier") return emailAuthMessage("link", language);
    if (name === "AuthRetryableFetchError" || /failed to fetch|networkerror|network request failed|load failed/i.test(message || "")) return emailAuthMessage("network", language);
    return emailAuthMessage("send", language);
  }
  if (status === 429 || /rate|too many/i.test(message || "")) return language === "he" ? "נשלחו יותר מדי בקשות. המתינו כמה דקות ונסו שוב." : "Too many attempts. Please wait a few minutes and try again.";
  return language === "he" ? "לא הצלחנו להתחבר כרגע. נסו שוב בעוד רגע." : "We couldn’t sign in right now. Try again shortly.";
}
