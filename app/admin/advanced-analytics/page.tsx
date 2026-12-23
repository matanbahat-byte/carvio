import { notFound } from 'next/navigation';
import { AdvancedAnalyticsDashboard } from '@/components/admin-advanced-analytics';
import { toAdvancedDashboardModel } from '@/lib/advanced-dashboard-model';
import { advancedReportRange } from '@/lib/advanced-report-range';
import { guestGateway,guestGatewayRpc } from '@/lib/guest-gateway';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export const dynamic='force-dynamic';
export const revalidate=0;
export const metadata={title:'CARVIO Analytics',robots:{index:false,follow:false},referrer:'no-referrer'};

async function isVerifiedAnalyticsAdmin(){
  try {
    const client=await createServerSupabaseClient();
    const {data,error}=await client.auth.getUser();
    if(error||!data.user?.email_confirmed_at||data.user.is_anonymous) return false;
    const access=await client.rpc('carvio_country_admin_access').abortSignal(AbortSignal.timeout(5000));
    return !access.error&&access.data===true;
  } catch {return false;}
}

export default async function AdminAdvancedAnalytics({searchParams}:{searchParams:Promise<{lang?:string;range?:string;from?:string;to?:string}>}){
  // Independent runtime gate. Enabling read access never enables collection or links identities.
  if(process.env.CARVIO_ADVANCED_ANALYTICS_REPORT_ENABLED!=='true'||process.env.VERCEL_ENV!=='production') notFound();
  if(!await isVerifiedAnalyticsAdmin()) notFound();
  const query=await searchParams, lang=query.lang==='en'?'en':'he', range=advancedReportRange(query);
  const gateway=guestGateway();
  let report:unknown=null;
  if(!range.invalidCustom&&gateway&&!gateway.isTest){
    try {
      const result=await guestGatewayRpc(gateway,'carvio_advanced_analytics_report',{p_from:range.from,p_to:range.to,p_test:false});
      if(result.ok) report=await result.json();
    } catch { /* Unknown stays Unknown if the reporting service is unavailable. */ }
  }
  return <AdvancedAnalyticsDashboard lang={lang} range={range} model={toAdvancedDashboardModel(report,lang)} />;
}
