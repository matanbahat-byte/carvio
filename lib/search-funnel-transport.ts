const idShape=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export type SearchStepTransport={eventId:string;step:'search_start';searchId:null;shown:null}|{eventId:string;step:'results_viewed';searchId:string;shown:number|null};
export function validateSearchStep(input:unknown):SearchStepTransport|null {
 if(!input||typeof input!=='object'||Array.isArray(input))return null;
 const {eventId,step,searchId,shown}=input as Record<string,unknown>;
 if(typeof eventId!=='string'||!idShape.test(eventId))return null;
 if(step==='search_start'&&searchId===null&&shown===null)return {eventId:eventId.toLowerCase(),step,searchId:null,shown:null};
 if(step==='results_viewed'&&typeof searchId==='string'&&idShape.test(searchId)&&
    (shown===null||typeof shown==='number'&&Number.isSafeInteger(shown)&&shown>=0&&shown<=50))return {eventId:eventId.toLowerCase(),step,searchId:searchId.toLowerCase(),shown};
 return null;
}
