import { ArrowUpRight, Share2 } from "lucide-react";
import { WHATSAPP_SHARE_LINK } from "@/lib/whatsapp-channel-copy";

const channelUrl = "https://whatsapp.com/channel/0029VbE9VnH1noz8vVX5nO1x?utm_source=site&utm_medium=whatsapp_button";

export function WhatsAppChannelLink({ language }: { language: "he" | "en" }) {
  const he = language === "he";

  return (
    <>
    <a
      className="inline-flex min-h-11 max-w-full items-center justify-center gap-2.5 rounded-xl border border-[#a5d8ce] bg-[#effaf6] px-3.5 py-2 text-sm font-bold !text-[#135750] transition-colors hover:bg-[#ddf4eb] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
      data-whatsapp-channel-link
      href={channelUrl}
      target="_blank"
      rel="noopener noreferrer"
    >
      <svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor" className="shrink-0" aria-hidden="true" focusable="false">
        <path d="M12.03 2a9.96 9.96 0 0 0-8.62 14.95L2 22l5.18-1.36A10 10 0 1 0 12.03 2Zm0 18.3a8.2 8.2 0 0 1-4.2-1.15l-.3-.17-3.07.8.82-2.98-.2-.31a8.28 8.28 0 1 1 6.95 3.81Zm4.55-6.19c-.25-.13-1.48-.73-1.71-.81-.23-.09-.4-.13-.57.12-.17.25-.65.81-.8.98-.14.17-.29.19-.54.07-.25-.13-1.05-.39-2-1.24a7.45 7.45 0 0 1-1.39-1.72c-.14-.25-.01-.39.11-.51.12-.12.25-.29.38-.44.12-.14.16-.25.25-.41.08-.17.04-.32-.02-.44-.06-.13-.56-1.37-.77-1.88-.2-.49-.41-.42-.57-.43h-.48c-.17 0-.44.06-.67.31-.23.25-.87.85-.87 2.08 0 1.23.89 2.42 1.02 2.58.12.17 1.75 2.68 4.25 3.76.59.26 1.05.41 1.42.52.6.19 1.14.17 1.57.1.49-.07 1.48-.6 1.69-1.18.21-.58.21-1.08.15-1.18-.07-.11-.23-.17-.48-.3Z" />
      </svg>
      <span>{he ? "הצטרפו לערוץ הוואטסאפ" : "Join our WhatsApp channel"}</span>
      <ArrowUpRight size={15} className="shrink-0" aria-hidden="true" />
      <span className="sr-only">{he ? " (נפתח בכרטיסייה חדשה)" : " (opens in a new tab)"}</span>
    </a>
    {/* A channel URL cannot carry text, so the invitation opens in WhatsApp with the message
        already written: the person picks who receives it instead of writing it from scratch. */}
    <a
      className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl px-2 text-sm font-bold !text-[#135750] underline underline-offset-4"
      data-whatsapp-channel-share
      href={WHATSAPP_SHARE_LINK}
      target="_blank"
      rel="noopener noreferrer"
    >
      <Share2 size={15} className="shrink-0" aria-hidden="true" />
      <span>{he ? "שיתוף הערוץ" : "Share the channel"}</span>
    </a>
    </>
  );
}
