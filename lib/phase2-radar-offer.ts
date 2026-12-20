// A contextual offer is not consent or permission to send. Only the isolated Preview can expand exposure.
export type RadarOfferContext = 'zero_results' | 'first_save' | 'meaningful_search';
const DEV_URL = 'https://pzykndfxenwqnpvrbkby.supabase.co';
export const FIND_RADAR_RECEIPT='carvio.phase2-radar-search-receipt.v1';
const VISIT_KEY = 'carvio.phase2.radar.offer-shown.v1';
const DISMISSED_KEY = 'carvio.phase2.radar.offer-dismissed-at.v1';
const WEEK_MS = 7 * 86_400_000;
export function phase2RadarOfferPreviewEnabled(env: Record<string,string|undefined> = process.env) {
  return env.VERCEL_ENV === 'preview' && env.PHASE2_RADAR_OFFER_PREVIEW === '1' && env.NEXT_PUBLIC_SUPABASE_URL === DEV_URL;
}
export function chooseRadarOffer(context: {meaningfulSearch?:boolean;firstSave?:boolean;zeroResults?:boolean}): RadarOfferContext | null {
  return context.zeroResults ? 'zero_results' : context.firstSave ? 'first_save' : context.meaningfulSearch ? 'meaningful_search' : null;
}
type Store = Pick<Storage,'getItem'|'setItem'>;
export function claimRadarOffer(input:{context:RadarOfferContext|null;role:string;country:string;hasPreferences:boolean;visit:Store;device:Store;now?:number}):boolean {
  const {context,role,country,hasPreferences,visit,device,now=Date.now()}=input;
  if(!context||!role.trim()||!country.trim()||hasPreferences||!Number.isFinite(now))return false;
  try {
    if(visit.getItem(VISIT_KEY))return false;
    const raw=device.getItem(DISMISSED_KEY);
    if(raw!==null){const dismissed=Number(raw);if(!Number.isFinite(dismissed)||now-dismissed<WEEK_MS)return false;}
    visit.setItem(VISIT_KEY,'1');
    // On a blocked/no-op storage implementation, suppress rather than re-offer.
    return visit.getItem(VISIT_KEY)==='1';
  } catch { return false; }
}
export function deferRadarOffer(device:Store,now=Date.now()) {
  if(!Number.isFinite(now))return;
  try { device.setItem(DISMISSED_KEY,String(now)); } catch { /* Existing session lock remains. */ }
}
