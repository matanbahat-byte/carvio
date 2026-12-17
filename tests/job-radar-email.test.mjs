import test from 'node:test';
import assert from 'node:assert/strict';
import {renderRadarEmail,radarListingRecord,validRadarListing,prepareRadarEmail} from '../lib/job-radar-email.ts';
const make=(n,patch={})=>({id:`greenhouse:fixture:${n}`,title:'Recruitment Manager',company:'Example company',location:'Tel Aviv, Israel',url:`https://boards.greenhouse.io/fixture/jobs/${n}`,provider:'greenhouse',postedAt:'2026-11-26T00:00:00Z',...patch});
const whatsapp='https://whatsapp.com/channel/0029VbE9VnH1noz8vVX5nO1x';
const links=html=>[...html.matchAll(/href="([^"]+)"/g)].map(m=>new URL(m[1].replaceAll('&amp;','&')));
test('both languages render five real job cards, internal links, text alternative, settings and stop links',()=>{
 for(const language of ['he','en']) {
  const email=renderRadarEmail({jobs:Array.from({length:8},(_,i)=>make(i+1)),language,displayName:'Dana'});
  assert.equal(email.listingIds.length,5);assert.equal((email.html.match(/<h2 /g)||[]).length,5);
  assert.match(email.html,new RegExp(`lang="${language}" dir="${language==='he'?'rtl':'ltr'}"`));
  assert.ok(email.text.includes('Recruitment Manager\nExample company\nTel Aviv, Israel'));
  for(const url of links(email.html).filter(url=>url.href!==whatsapp)) {
   assert.equal(url.origin,'https://carvio-pi.vercel.app');assert.equal(url.searchParams.get('lang'),language);
   assert.ok([...url.searchParams.keys()].every(key=>['lang','action'].includes(key)));
   assert.ok(/^\/radar\/(jobs\/[a-f0-9]{64}|preferences)$/.test(url.pathname));
  }
  assert.ok(links(email.html).some(u=>u.searchParams.get('action')==='stop'));
  assert.doesNotMatch(email.html,/newsletter|mailing list|ניוזלטר|דיוור|<script|<img/i);
 }
});
test('escapes untrusted display names, titles and company; never includes personal details in links',()=>{
 const email=renderRadarEmail({language:'en',displayName:'Dana <img src=x onerror=alert(1)> private@example.test',jobs:[make(1,{title:'R&D <script>alert(1)</script>',company:'"Example" & Co'})]});
 assert.doesNotMatch(email.html,/<script|<img/);assert.match(email.html,/R&amp;D &lt;script&gt;/);assert.match(email.html,/&quot;Example&quot; &amp; Co/);
 assert.ok(links(email.html).every(u=>!u.href.includes('private')&&!u.href.includes('@')));
});
test('skips empty, duplicate, search and malformed job links; does not produce an empty email',()=>{
 assert.equal(renderRadarEmail({language:'he',jobs:[]}),null);
 assert.equal(renderRadarEmail({language:'he',jobs:[make(1,{url:'https://linkedin.com/jobs/search/'})]}),null);
 const mail=renderRadarEmail({language:'en',jobs:[make(1),make(1,{url:make(1).url+'?source=x'}),make(2)]});assert.equal(mail.listingIds.length,2);
 assert.throws(()=>renderRadarEmail({language:'en',jobs:[make(1)],origin:'https://evil.example'}),/Unapproved/);
});
test('stable public catalog IDs only depend on source posting, and malformed catalog links fail closed',()=>{
 const a=radarListingRecord(make(1));const b=radarListingRecord(make(1));
 assert.equal(a.id,b.id);assert.match(a.id,/^[a-f0-9]{64}$/);assert.ok(validRadarListing(a));
 assert.equal(validRadarListing({...a,source_url:'javascript:alert(1)'}),false);
 assert.equal(validRadarListing({...a,id:'a'.repeat(64)}),false);
 assert.ok(!Object.keys(a).some(key=>/user|email|recipient|preference/.test(key)));
});
test('catalog persists all selected job pages before composing; failed writes never return a ready email',async()=>{
 let rows;
 const client=error=>({from:table=>{assert.equal(table,'job_radar_listings');return {upsert(data){rows=data;return {abortSignal:async()=>({error})};}};}});
 const email=await prepareRadarEmail(client(null),{language:'he',jobs:[make(1),make(2)]});
 assert.deepEqual(rows.map(r=>r.id),email.listingIds);
 await assert.rejects(prepareRadarEmail(client({message:'denied'}),{language:'he',jobs:[make(1)]}),/persistence failed/);
});
test('tracking adds only an opaque token and language; invalid tokens cannot become URLs',()=>{
 const job=make(1);const id=radarListingRecord(job).id;const token='11111111-1111-4111-8111-111111111111';
 const email=renderRadarEmail({language:'he',jobs:[job],displayName:'private@example.test',trackingTokens:{[id]:token}});
 const tracked=links(email.html).filter(u=>u.pathname.includes('/jobs/'));assert.ok(tracked.every(u=>u.searchParams.get('r')===token));assert.ok(tracked.every(u=>[...u.searchParams.keys()].every(k=>['lang','r'].includes(k))));
 assert.throws(()=>renderRadarEmail({language:'en',jobs:[job],trackingTokens:{[id]:'private@example.test'}}),/Invalid attribution/);
});


test('bilingual digest explains saving in CARVIO without adding redirects or tracking pixels',()=>{
 for(const [language,phrase] of [['he','לשמור אותה למעקב'],['en','save it to your tracker']]) {
  const rendered=renderRadarEmail({jobs:[make(1),make(2)],language});
  assert.ok(rendered.html.includes(phrase));assert.ok(rendered.text.includes(phrase));
  assert.equal(rendered.listingIds.length,2);
  assert.ok(links(rendered.html).every(link=>link.origin==='https://carvio-pi.vercel.app'||link.href===whatsapp));
  assert.doesNotMatch(rendered.html,/<img\b|<script\b/iu);
 }
});


test('footer includes one direct bilingual channel invitation, without altering opt-out or adding tracking',()=>{
 const token='11111111-1111-4111-8111-111111111111';
 for(const [language,label] of [['he','אפשר לעקוב אחרי ערוץ CARVIO בוואטסאפ'],['en','Follow the CARVIO WhatsApp channel']]) {
  const rendered=renderRadarEmail({jobs:[make(1),make(2)],language,unsubscribeToken:token});
  const actual=links(rendered.html);
  const external=actual.filter(link=>link.origin!=='https://carvio-pi.vercel.app');
  assert.deepEqual(external.map(link=>link.href),[whatsapp]);
  assert.ok(rendered.html.includes(label));assert.ok(rendered.text.includes(`${label}: ${whatsapp}`));
  assert.ok(!external[0].search&&!external[0].hash);
  assert.ok(actual.some(link=>link.pathname==='/radar/unsubscribe'&&link.searchParams.get('t')===token));
  assert.equal(rendered.unsubscribeUrl,`https://carvio-pi.vercel.app/api/radar/unsubscribe?t=${token}`);
 }
});
