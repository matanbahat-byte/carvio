import type { Metadata } from "next";
import { CareerCard } from "@/components/career-card";

export const metadata: Metadata = {
  title: "CARVIO | כרטיס קריירה",
  description: "יצרו כרטיס קריירה אישי בכמה שניות ושתפו אותו.",
  robots: { index: false },
};

export default async function CardPage({ searchParams }: { searchParams: Promise<{ [key: string]: string | string[] | undefined }> }) {
  const p = await searchParams;
  return <CareerCard language={p.lang === "he" ? "he" : "en"} />;
}
