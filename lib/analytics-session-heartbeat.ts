const sessionIdPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export type ActiveTimeTransport={sessionId:string;activeSeconds:number};
export function validateActiveTimeTransport(input:unknown):ActiveTimeTransport|null {
 if(!input||typeof input!=='object'||Array.isArray(input))return null;
 const {sessionId,activeSeconds}=input as Record<string,unknown>;
 if(typeof sessionId!=='string'||!sessionIdPattern.test(sessionId)||typeof activeSeconds!=='number'||
  !Number.isInteger(activeSeconds)||activeSeconds<1||activeSeconds>86400)return null;
 return {sessionId:sessionId.toLowerCase(),activeSeconds};
}
