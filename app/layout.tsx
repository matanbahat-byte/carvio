import type { Metadata, Viewport } from "next";
import { Phase2PreviewScope } from "@/components/phase2-preview-scope";
import { phase2RadarOfferPreviewEnabled } from "@/lib/phase2-radar-offer";
import { Analytics } from "@vercel/analytics/next";
import { firstPartyAnalyticsEnabled, indexedSearchAnalyticsEnabled } from "@/lib/guest-gateway";
import { GuestAnalytics } from "@/components/guest-analytics";
import { ProductAnalytics } from "@/components/product-analytics";
import { Inter, Heebo } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], display: "swap", variable: "--font-inter" });
const heebo = Heebo({ subsets: ["hebrew", "latin"], display: "swap", variable: "--font-heebo" });

const title = "CARVIO — ניהול חיפוש עבודה | Job search in one place";
const description =
  "מרכזים את המשרות, המועמדויות ואנשי הקשר במקום אחד: קורות חיים מותאמים לכל משרה, הכנה לראיונות עבודה והצעד הבא שלך. בחינם. Track applications, tailor your CV to every job and know your next step. Free.";

export const metadata: Metadata = {
  metadataBase: new URL("https://carvio-pi.vercel.app"),
  title,
  description,
  openGraph: {
    title,
    description,
    url: "/",
    siteName: "Carvio",
    images: [{ url: "/carvio-og.png", width: 1200, height: 630, alt: "Carvio job-search command center" }],
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: ["/carvio-og.png"],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning className={`h-full antialiased ${inter.variable} ${heebo.variable}`}>
      <head><script dangerouslySetInnerHTML={{ __html: `(function(){try{var v=localStorage.getItem("carvio.language.v1"),l=v==='"he"'?"he":v==='"en"'?"en":/^(he|iw)\\b/i.test(navigator.language||"")?"he":"en";document.documentElement.setAttribute("data-lang",l)}catch(e){}})();` }} /></head>
      <body className="min-h-full flex flex-col">
        <Phase2PreviewScope radar={phase2RadarOfferPreviewEnabled()}>{children}</Phase2PreviewScope>
        {firstPartyAnalyticsEnabled() && <><ProductAnalytics phase1Enabled={indexedSearchAnalyticsEnabled()} /><GuestAnalytics /></>}
        {process.env.VERCEL_ENV === "production" && <Analytics />}
      </body>
    </html>
  );
}
