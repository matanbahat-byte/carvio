const CARVIO_DEV = 'https://pzykndfxenwqnpvrbkby.supabase.co';
const PHASE1_BRANCH = 'feature/carvio-phase1-core-ux';
export function phase1AccountSaveEnabled() {
  const env=process.env.VERCEL_ENV;
  const origin=process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/,'');
  if(!origin||!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return false;
  if(env==='production') return origin==='https://uvaurzhmziscgfqbgopt.supabase.co';
  if(env==='preview') return origin===CARVIO_DEV && process.env.VERCEL_GIT_COMMIT_REF===PHASE1_BRANCH;
  return !env && /^http:\/\/(?:127\.0\.0\.1|localhost):\d+$/.test(origin);
}
