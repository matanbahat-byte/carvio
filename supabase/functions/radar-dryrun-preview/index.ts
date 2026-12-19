// Reviewed carvio-dev pilot only. The production sender and watchdog are independent.
import {createClient} from '@supabase/supabase-js';
import {createEdgeRun} from '../../../lib/job-radar-edge-run.ts';
import {createRadarNativePreview} from '../../../lib/job-radar-native-preview.ts';

Deno.serve(createRadarNativePreview(
  key=>Deno.env.get(key),
  env=>createEdgeRun((url,key)=>createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}}),env),
));
