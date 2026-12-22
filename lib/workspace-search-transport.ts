import { workspaceSearchDimensions } from './advanced-analytics-dimensions.ts';
import { analyticsCountryCode } from './country-options.ts';
import { CANONICAL_SEARCH_ROLES,classifySearchRole } from './search-intent-analytics.ts';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const allowed=(value:unknown,values:readonly string[])=>typeof value==='string'&&values.includes(value)?value:null;

export function validateWorkspaceSearch(value:unknown){
 if(!value||typeof value!=='object'||Array.isArray(value))return null;
 const row=value as Record<string,unknown>;
 if(typeof row.eventId!=='string'||!uuid.test(row.eventId)||typeof row.submittedAt!=='string'||row.submittedAt.length!==24||
   !Number.isFinite(Date.parse(row.submittedAt))||new Date(Date.parse(row.submittedAt)).toISOString()!==row.submittedAt) return null;
 const role=allowed(row.role,CANONICAL_SEARCH_ROLES);
 const roleInfo=role?classifySearchRole(role):null;
 const searchCountry=typeof row.searchCountry==='string'&&row.searchCountry.length===2&&analyticsCountryCode(row.searchCountry)===row.searchCountry?row.searchCountry:null;
 return {eventId:row.eventId.toLowerCase(),submittedAt:row.submittedAt,role,family:roleInfo?.family||'other',
   seniority:role?allowed(row.seniority,['student','intern','entry','junior','mid','senior','lead','manager','director','executive']):null,
   language:allowed(row.language,['he','en','mixed','unknown'])||'unknown',searchCountry,
   region:searchCountry==='IL'?allowed(row.region,['tel_aviv','jerusalem','haifa','herzliya','ramat_gan','netanya','beer_sheva','rishon_lezion','rehovot','kfar_saba']):null,
   selection:searchCountry?allowed(row.selection,['explicit','default','restored']):null,
   workModel:allowed(row.workModel,['remote','hybrid','on_site']),employment:allowed(row.employment,['full_time','part_time','contract','temporary','internship']),
   industry:allowed(row.industry,['software','healthcare','retail','education','finance','manufacturing','cybersecurity']),
   requestedSeniority:allowed(row.requestedSeniority,['entry','associate','mid_senior','director','executive']),
   datePosted:allowed(row.datePosted,['24h','7d','30d','any']),radiusKm:typeof row.radiusKm==='number'&&[5,10,25,50,100].includes(row.radiusKm)?row.radiusKm:null,
   skillsRequired:typeof row.skillsRequired==='boolean'?row.skillsRequired:null,hasExclusions:typeof row.hasExclusions==='boolean'?row.hasExclusions:null};
}
export type WorkspaceSearchTransport=NonNullable<ReturnType<typeof validateWorkspaceSearch>>;

/** Only actual submitted profile fields, projected to known categories before leaving the browser. */
export function workspaceSearchTransport(input:Parameters<typeof workspaceSearchDimensions>[0],submittedAt:string,eventId:string){
 const d=workspaceSearchDimensions(input);
 return validateWorkspaceSearch({eventId,submittedAt,role:d.intent.role,seniority:d.intent.seniority,language:d.intent.language,
   searchCountry:d.searchCountry,region:d.region,selection:d.countrySelection,workModel:d.workModel,employment:d.employment,industry:d.industry,...d.filters});
}
