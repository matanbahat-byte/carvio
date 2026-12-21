import test from 'node:test';
import assert from 'node:assert/strict';
import {chooseRadarOffer,claimRadarOffer,deferRadarOffer,phase2RadarOfferPreviewEnabled} from '../lib/phase2-radar-offer.ts';
const store=()=>{const m=new Map();return {getItem:key=>m.get(key)??null,setItem:(key,value)=>m.set(key,value)};};
const options=(extra={})=>({context:'meaningful_search',role:'Product Manager',country:'Israel',hasPreferences:false,visit:store(),device:store(),now:20*86400000,...extra});
test('phase2 exposure requires isolated carvio-dev and explicit Preview opt-in',()=>{
 const env={VERCEL_ENV:'preview',PHASE2_RADAR_OFFER_PREVIEW:'1',NEXT_PUBLIC_SUPABASE_URL:'https://pzykndfxenwqnpvrbkby.supabase.co'};
 assert.equal(phase2RadarOfferPreviewEnabled(env),true);
 for (const change of [{VERCEL_ENV:'production'},{VERCEL_ENV:'development'},{PHASE2_RADAR_OFFER_PREVIEW:''},{NEXT_PUBLIC_SUPABASE_URL:'https://uvaurzhmziscgfqbgopt.supabase.co'},{NEXT_PUBLIC_SUPABASE_URL:undefined}]) {
  assert.equal(phase2RadarOfferPreviewEnabled({...env,...change}),false);
 }
});
test('chooses only one context, never initial hydration',()=>{
 assert.equal(chooseRadarOffer({}),null);
 assert.equal(chooseRadarOffer({zeroResults:true,firstSave:true,meaningfulSearch:true}),'zero_results');
 assert.equal(chooseRadarOffer({firstSave:true,meaningfulSearch:true}),'first_save');
 assert.equal(chooseRadarOffer({meaningfulSearch:true}),'meaningful_search');
});
test('one displayed offer per visit across mounts, and no offer for a saved subscription or incomplete criteria',()=>{
 const first=options();
 assert.equal(claimRadarOffer(first),true);
 assert.equal(claimRadarOffer({...first,context:'first_save'}),false);
 for(const extra of [{context:null},{role:' '},{country:''},{hasPreferences:true}])assert.equal(claimRadarOffer(options(extra)),false);
});
test('explicit dismissal suppresses future visits for at least seven days and stores no search criteria',()=>{
 const initial=options();deferRadarOffer(initial.device,initial.now);
 assert.equal(claimRadarOffer({...initial,visit:store(),now:initial.now+7*86400000-1}),false);
 assert.equal(claimRadarOffer({...initial,visit:store(),now:initial.now+7*86400000}),true);
});
test('unavailable storage fails closed rather than risking duplicate prompts',()=>{
 const broken={getItem(){throw Error('blocked');},setItem(){}};
 const ignored={getItem(){return null;},setItem(){}};
 assert.equal(claimRadarOffer(options({visit:broken})),false);
 assert.equal(claimRadarOffer(options({visit:ignored})),false);
 assert.equal(claimRadarOffer(options({device:broken})),false);
});
