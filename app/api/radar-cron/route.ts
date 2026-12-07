import {radarCronAuthorized,radarCronProbe} from '@/lib/job-radar-cron';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'no-store'};
function handle(request:Request){
 if(!radarCronAuthorized(request.headers.get('authorization'),process.env.RADAR_CRON_SECRET))return Response.json({error:'unauthorized'},{status:401,headers});
 const r=radarCronProbe(new Date(),new URL(request.url).searchParams.get('mode'));
 return Response.json(r.body,{status:r.status,headers});
}
export const GET=handle;
export const POST=handle;
