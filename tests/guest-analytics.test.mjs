import {test} from "node:test";
import assert from "node:assert/strict";
import {validateGuestEvent} from "../lib/guest-analytics.ts";
import {createGuestDelivery} from "../lib/guest-delivery.ts";
import {guestCookie,guestRateKey} from "../lib/guest-cookie.ts";
const id="12345678-1234-4234-8234-123456789abc";
test("guest events discard personal fields and reject arbitrary labels",()=>{
 assert.deepEqual(validateGuestEvent({id,eventName:"search_submitted",query:"private",user_id:"other",email:"private"}),{id,eventName:"search_submitted"});
 for(const input of [{id:"bad",eventName:"guest_visit"},{id,eventName:"job_employer_opened"},{id,eventName:"search_opened_by_source",sourceType:"private URL"},{id,eventName:"career_tool_opened",method:"email@example.com"},{id,eventName:"first_meaningful_action",elapsedSeconds:-1}])assert.equal(validateGuestEvent(input),null);
 assert.deepEqual(validateGuestEvent({id,eventName:"first_meaningful_action",elapsedSeconds:17,role:"private"}),{id,eventName:"first_meaningful_action",elapsedSeconds:17});
});
const memory=()=>{const m=new Map();return {getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};};
test("failed requests retain event IDs across reload; acknowledgement removes only sent IDs",async()=>{
 const storage=memory(),sent=[];let fail=true;
 const delivery=createGuestDelivery({storage,id:()=>id,send:async events=>{sent.push(events);return fail?"retry":"accepted";}});
 delivery.enqueue("search_submitted",{email:"private"});delivery.setEnabled(true);await delivery.flush();assert.equal(delivery.count(),1);
 const restored=createGuestDelivery({storage,id:()=>id,send:async events=>{sent.push(events);return "accepted";}});restored.setEnabled(true);await restored.flush();
 assert.deepEqual(sent[0],sent[1]);assert.equal(restored.count(),0);assert.equal(storage.getItem("carvio.guest-pending.v1"),null);fail=false;
});
test("sign-in drops pending guest events, including an in-flight acknowledgement",async()=>{
 let resolve;const storage=memory();const delivery=createGuestDelivery({storage,id:()=>id,send:()=>new Promise(r=>resolve=r)});
 delivery.enqueue("job_link_pasted");delivery.setEnabled(true);const flush=delivery.flush();delivery.setEnabled(false,true);resolve("accepted");await flush;assert.equal(delivery.count(),0);assert.equal(storage.getItem("carvio.guest-pending.v1"),null);
});
test("guest cookie is signed and rate buckets rotate without raw addresses",()=>{
 const secret="test-only-secret".repeat(5),cookie=guestCookie(secret);assert.equal(guestCookie(secret,cookie.value).id,cookie.id);
 assert.notEqual(guestCookie(secret,cookie.value+"x").id,cookie.id);
 const first=guestRateKey(secret,"127.0.0.1",new Date("2026-11-28"));assert.match(first,/^[a-f0-9]{64}$/);
 assert.notEqual(first,guestRateKey(secret,"127.0.0.1",new Date("2026-11-29")));
});
test("landing click events accept only the three coarse methods",()=>{
 for(const method of ["google","email_link","job_link_field"])assert.deepEqual(validateGuestEvent({id,eventName:"landing_cta_clicked",method,email:"private"}),{id,eventName:"landing_cta_clicked",method});
 assert.equal(validateGuestEvent({id,eventName:"landing_cta_clicked",method:"someone@example.com"}),null);
});

test('job detail and matched search outcomes keep no listing ID, URL, query, or identity',()=>{
 for(const eventName of ['job_opened','indexed_search_concrete','indexed_search_empty']) assert.deepEqual(validateGuestEvent({id,eventName,jobId:'private-listing',jobUrl:'https://fixture.example.test',email:'fixture@example.test',query:'private'}),{id,eventName});
});
