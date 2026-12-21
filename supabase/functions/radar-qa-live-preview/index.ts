import {createClient} from '@supabase/supabase-js';
import {createRadarQaOnlineRuntime} from '../../../lib/job-radar-qa-online-runtime.ts';

// This deployment candidate is separate from any live sender. No offline/refresh OAuth path.
const env=(key:string)=>Deno.env.get(key);
Deno.serve(createRadarQaOnlineRuntime((url,key)=>createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}}),env));
