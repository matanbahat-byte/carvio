import { validateGuestEvent, type GuestEvent } from "./guest-analytics.ts";
type StoragePort = Pick<Storage,"getItem"|"setItem"|"removeItem">;
export function createGuestDelivery({storage,send,id}:{storage:StoragePort;send:(events:GuestEvent[])=>Promise<"accepted"|"retry"|"disabled">;id:()=>string}) {
 const key="carvio.guest-pending.v1";
 let pending:GuestEvent[]=[];let enabled=false;let revision=0;let busy=false;
 try {const raw=JSON.parse(storage.getItem(key)||"[]");if(Array.isArray(raw))pending=raw.map(validateGuestEvent).filter((x):x is GuestEvent=>x!==null).slice(-100);}catch{}
 const persist=()=>{try{if(pending.length)storage.setItem(key,JSON.stringify(pending));else storage.removeItem(key);}catch{}};
 return {
  enqueue(eventName:string,properties:Record<string,unknown>={}) {
   const event=validateGuestEvent({...properties,id:id(),eventName});
   if(event){pending=[...pending,event].slice(-100);persist();}
  },
  setEnabled(value:boolean,discard=false){enabled=value;if(discard){revision++;pending=[];persist();}},
  async flush(){
   if(!enabled||busy||!pending.length)return;
   busy=true;const current=revision;const batch=pending.slice(0,10);
   try{
    const result=await send(batch);
    if(current!==revision)return;
    if(result==="accepted"){const ids=new Set(batch.map(e=>e.id));pending=pending.filter(e=>!ids.has(e.id));persist();}
    if(result==="disabled"){enabled=false;pending=[];persist();}
   }catch{/* Keep identical IDs for a bounded later retry. */}
   finally{busy=false;}
  },
  count:()=>pending.length
 };
}
