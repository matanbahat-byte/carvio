import { redirect } from 'next/navigation';
export const metadata = { title: 'CARVIO | My Career Today', robots: { index: false } };
export default async function Page({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
  const p=await searchParams;
  redirect(`/?workspace=1&view=home&lang=${p.lang==='en'?'en':'he'}`);
}
