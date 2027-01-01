import type { Metadata, Viewport } from "next";
import { Analytics } from "@vercel/analytics/next";
import { DomainMove } from "@/components/domain-move";
import { GuestAnalytics } from "@/components/guest-analytics";
import { DemoConversionObserver } from "@/components/home-product-demo";
import { ProductAnalytics } from "@/components/product-analytics";
import { Inter, Heebo } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], display: "swap", variable: "--font-inter" });
const heebo = Heebo({ subsets: ["hebrew", "latin"], display: "swap", variable: "--font-heebo" });

const title = "CARVIO — ניהול חיפוש עבודה | Job search in one place";
const description =
  "מרכזים את המשרות, המועמדויות ואנשי הקשר במקום אחד: קורות חיים מותאמים לכל משרה, הכנה לראיונות עבודה והצעד הבא שלך. בחינם. Track applications, tailor your CV to every job and know your next step. Free.";

export const metadata: Metadata = {
  metadataBase: new URL("https://carviojobs.com"),
  // Every route canonicalises to itself on the canonical host. Pages that need a different
  // canonical (the Israel-jobs landing pages, the filtered variants) already set their own.
  // Without this the served home page carried no canonical at all, while carvio-pi.vercel.app
  // kept answering 200 with the same content right after the domain move.
  alternates: { canonical: "./" },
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
      <head><script dangerouslySetInnerHTML={{ __html: `(function(){try{var u=new URL(location.href),d=document.documentElement;if(/^\\/camvio(?:\\/|$)/.test(u.pathname)){d.lang="en";d.dir="ltr";d.setAttribute("data-lang","en");return}if(/^\\/(?:find|israel-jobs)(?:\\/|$)/.test(u.pathname)){var j=u.searchParams.get("lang")==="en"?"en":"he";d.lang=j;d.dir=j==="he"?"rtl":"ltr";d.setAttribute("data-lang",j);return}var v=localStorage.getItem("carvio.language.v1"),l=v==='"he"'?"he":v==='"en"'?"en":/^(he|iw)\\b/i.test(navigator.language||"")?"he":"en";document.documentElement.setAttribute("data-lang",l)}catch(e){}})();` }} /></head>
      <body className="min-h-full flex flex-col">
        {children}
        <ProductAnalytics />
        <GuestAnalytics />
        <DomainMove />
        <DemoConversionObserver />
        <Analytics />
      </body>
    </html>
  );
}
