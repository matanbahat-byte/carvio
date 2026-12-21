// Temporary QA branch only. Fail before dependencies install or the app build imports any env.
import {createHash} from 'node:crypto';
const env=process.env;
const fail=()=>{throw Error('RADAR_QA_PREVIEW_BINDING_REFUSED: exact Preview ref and dev client config required');};
if(env.VERCEL_ENV!=='preview'||env.VERCEL_GIT_COMMIT_REF!=='qa/radar-owner-online-proof')fail();
if(env.NEXT_PUBLIC_SUPABASE_URL!=='https://pzykndfxenwqnpvrbkby.supabase.co')fail();
const publishable=env.NEXT_PUBLIC_SUPABASE_ANON_KEY||'';
if(!/^sb_publishable_[A-Za-z0-9_-]{20,}$/.test(publishable)||createHash('sha256').update(publishable).digest('hex')!=='4643328ee9ff58f71213b0e82e4da02fa752e423e843929c2ddbf887b8b9d823')fail();
console.log('RADAR_QA_PREVIEW_BINDING_VERIFIED: exact Preview/ref and carvio-dev public values; no send enabled');
