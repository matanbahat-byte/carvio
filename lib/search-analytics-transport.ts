export const MAX_SEARCH_PROOF_LENGTH=1800;
const proofShape=/^[\w-]+\.[a-f0-9]{64}$/;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export type SearchTransportProof={eventId:string;proof:string;submittedAt:string;selection:'explicit'|'default'|'restored'|null};

/** Transport shape, not authority. Only the server checks that it issued the proof. */
export function searchTransportProof(value:unknown):SearchTransportProof|null {
 if(!value||typeof value!=='object'||Array.isArray(value)) return null;
 const row=value as Record<string,unknown>;
 const {eventId,proof,submittedAt,selection}=row;
 if(typeof eventId!=='string'||!uuid.test(eventId)||typeof proof!=='string'||proof.length>MAX_SEARCH_PROOF_LENGTH||!proofShape.test(proof)||
    typeof submittedAt!=='string'||submittedAt.length!==24||!Number.isFinite(Date.parse(submittedAt))||new Date(Date.parse(submittedAt)).toISOString()!==submittedAt||
    (selection!==null&&selection!=='explicit'&&selection!=='default'&&selection!=='restored')) return null;
 return {eventId:eventId.toLowerCase(),proof,submittedAt,selection};
}

export function browserAllowsAdvancedSearch(navigator:Pick<Navigator,'doNotTrack'> & {globalPrivacyControl?:boolean}){
 return navigator.doNotTrack!=='1'&&navigator.globalPrivacyControl!==true;
}
