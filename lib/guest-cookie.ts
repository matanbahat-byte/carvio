import {createHmac,randomUUID,timingSafeEqual} from "node:crypto";
const guestSign=(secret:string,id:string)=>createHmac("sha256",secret).update("guest-cookie:"+id).digest("hex");
/** A visitor the browser already proved it holds: null when the cookie is missing, malformed or forged. */
export function verifiedGuestCookie(secret:string,value:string|undefined){
 if(!value)return null;
 const [id,signature]=value.split(".");
 if(!/^[0-9a-f-]{36}$/.test(id||"")||!/^[a-f0-9]{64}$/.test(signature||""))return null;
 const expected=guestSign(secret,id);
 return timingSafeEqual(Buffer.from(signature),Buffer.from(expected))?{id,value}:null;
}
export function guestCookie(secret:string,value:string|undefined){
 const existing=verifiedGuestCookie(secret,value);
 if(existing)return existing;
 const id=randomUUID();return {id,value:id+"."+guestSign(secret,id)};
}
export function guestRateKey(secret:string,ip:string,date=new Date()){
 return createHmac("sha256",secret).update(date.toISOString().slice(0,10)+":"+ip).digest("hex");
}

