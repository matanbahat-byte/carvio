import {createServerSupabaseClient} from '@/lib/supabase/server';
const UUID=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const headers={'Cache-Control':'no-store'};
// RFC 8058 one-click: mail providers POST here with the token from the List-Unsubscribe header. No login, no cookies.
export async function POST(request:Request){
 try{
  const token=new URL(request.url).searchParams.get('t')||'';
  if(!UUID.test(token))return Response.json({stopped:false},{status:400,headers});
  const client=await createServerSupabaseClient();
  const result=await client.rpc('unsubscribe_radar_by_token',{p_token:token}).abortSignal(AbortSignal.timeout(5000));
  if(result.error)return Response.json({stopped:false},{status:503,headers});
  return Response.json({stopped:result.data===true},{status:result.data===true?200:404,headers});
 }catch{return Response.json({stopped:false},{status:503,headers});}
}
// A plain link click is sent to the confirmation page instead of changing anything on GET.
export async function GET(request:Request){
 const u=new URL(request.url);const t=u.searchParams.get('t')||'';
 return Response.redirect(new URL(`/radar/unsubscribe?t=${UUID.test(t)?t:''}`,u.origin),303);
}
