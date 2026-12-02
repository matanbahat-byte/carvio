import type { Metadata, Viewport } from "next";
import { Analytics } from "@vercel/analytics/next";
import { GuestAnalytics } from "@/components/guest-analytics";
import { ProductAnalytics } from "@/components/product-analytics";
import { Inter, Heebo } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], display: "swap", variable: "--font-inter" });
const heebo = Heebo({ subsets: ["hebrew", "latin"], display: "swap", variable: "--font-heebo" });

export const metadata: Metadata = {
  metadataBase: new URL("https://carvio-pi.vercel.app"),
  title: "Carvio — Your job-search command center",
  description: "Track opportunities, make clearer decisions, and always know your next move.",
  openGraph: {
    title: "Carvio — Your job-search command center",
    description: "Track opportunities, make clearer decisions, and always know your next move.",
    url: "/",
    siteName: "Carvio",
    images: [{ url: "/carvio-og.png", width: 1200, height: 630, alt: "Carvio job-search command center" }],
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Carvio — Your job-search command center",
    description: "Track opportunities, make clearer decisions, and always know your next move.",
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
        {children}
        <ProductAnalytics />
        <GuestAnalytics />
        <Analytics />
      </body>
    </html>
  );
}
