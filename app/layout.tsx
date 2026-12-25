import type { Metadata, Viewport } from "next";
import { Analytics } from "@vercel/analytics/next";
import { GuestAnalytics } from "@/components/guest-analytics";
import { ProductAnalytics } from "@/components/product-analytics";
import { Inter, Heebo } from "next/font/google";
import "./globals.css";
import "./home-search-first.css";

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
      <head><script dangerouslySetInnerHTML={{ __html: `(function(){try{var u=new URL(location.href),d=document.documentElement;if(/^\\/(?:find|israel-jobs)(?:\\/|$)/.test(u.pathname)){var j=u.searchParams.get("lang")==="en"?"en":"he";d.lang=j;d.dir=j==="he"?"rtl":"ltr";d.setAttribute("data-lang",j);return}var v=localStorage.getItem("carvio.language.v1"),q=u.pathname==="/"&&u.searchParams.get("lang"),tz=u.pathname==="/"&&Intl.DateTimeFormat().resolvedOptions().timeZone,l=q==="he"||q==="en"?q:v==='"he"'?"he":v==='"en"'?"en":/^(he|iw)\\b|(^|-)IL$/i.test(navigator.language||"")||tz==="Asia/Jerusalem"||tz==="Asia/Tel_Aviv"?"he":"en";d.setAttribute("data-lang",l)}catch(e){}})();` }} /></head>
      <body className="min-h-full flex flex-col">
        {children}
        <ProductAnalytics />
        <GuestAnalytics />
        <Analytics />
      </body>
    </html>
  );
}
