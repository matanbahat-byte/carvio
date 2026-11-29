import {createHmac,randomUUID,timingSafeEqual} from "node:crypto";
export function guestCookie(secret:string,value:string|undefined){
 const sign=(id:string)=>createHmac("sha256",secret).update("guest-cookie:"+id).digest("hex");
 if(value){
  const [id,signature]=value.split(".");
  if(/^[0-9a-f-]{36}$/.test(id||"")&&/^[a-f0-9]{64}$/.test(signature||"")){
   const expected=sign(id);if(timingSafeEqual(Buffer.from(signature),Buffer.from(expected)))return {id,value};
  }
 }
 const id=randomUUID();return {id,value:id+"."+sign(id)};
}
export function guestRateKey(secret:string,ip:string,date=new Date()){
 return createHmac("sha256",secret).update(date.toISOString().slice(0,10)+":"+ip).digest("hex");
}
