import { validateGuestEvent, type GuestEvent } from "./guest-analytics.ts";
type StoragePort = Pick<Storage,"getItem"|"setItem"|"removeItem">;
export function createGuestDelivery({storage,send,id}:{storage:StoragePort;send:(events:GuestEvent[])=>Promise<"accepted"|"retry"|"disabled">;id:()=>string}) {
 const key="carvio.guest-pending.v1";
 let pending:GuestEvent[]=[];let enabled=false;let revision=0;let busy=false;
 try {const raw=JSON.parse(storage.getItem(key)||"[]");if(Array.isArray(raw))pending=raw.map(validateGuestEvent).filter((x):x is GuestEvent=>x!==null).slice(-100);}catch{}
 const persist=()=>{try{if(pending.length)storage.setItem(key,JSON.stringify(pending));else storage.removeItem(key);}catch{}};
 return {
  enqueue(eventName:string,properties:Record<string,unknown>={},eventId?:string) {
   const event=validateGuestEvent({...properties,id:eventId||id(),eventName});
   if(event){
    const same=pending.findIndex(previous=>previous.id===event.id);
    if(same>=0){
     const old=pending[same].searchStep;
     const next=event.searchStep;
     if(old?.step!=='results_viewed'||next?.step!=='results_viewed'||old.searchId!==next.searchId||next.shown===null||next.shown<=(old.shown??-1)) return;
     pending[same]=event;
    } else pending=[...pending,event].slice(-100);
    persist();
   }
  },
  setEnabled(value:boolean,discard=false){enabled=value;if(discard){revision++;pending=[];persist();}},
  async flush(){
   if(!enabled||busy||!pending.length)return;
   busy=true;const current=revision;const batch=pending.slice(0,10);
   // The legacy network body cap is unchanged even when a search result carries proof.
   while(batch.length>1 && JSON.stringify({events:batch}).length>7200) batch.pop();
   try{
    const result=await send(batch);
    if(current!==revision)return;
    if(result==="accepted"){const sent=new Set(batch);pending=pending.filter(e=>!sent.has(e));persist();}
    if(result==="disabled"){enabled=false;pending=[];persist();}
   }catch{/* Keep identical IDs for a bounded later retry. */}
   finally{busy=false;}
  },
  count:()=>pending.length
 };
}
