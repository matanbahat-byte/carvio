import { jobsAlternates, seoLanguage } from "@/lib/israel-jobs-seo";
export async function generateMetadata({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}) {
  const params = await searchParams;
  return { alternates: jobsAlternates("/", seoLanguage(params.lang)) };
}
export {default} from "./HomeClient";
