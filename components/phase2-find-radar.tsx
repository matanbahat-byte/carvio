'use client';
import { useEffect, useState } from 'react';
import { useIndexedSave } from '@/components/indexed-save-flow';
import { JobRadar } from '@/components/job-radar';
import type { SearchProfile } from '@/lib/job-search';
import { FIND_RADAR_RECEIPT, type RadarOfferContext } from '@/lib/phase2-radar-offer';

/** The server verifies the index state. A short-lived form-submit receipt verifies deliberate use. */
type Criteria = {id:string;role:string;country:string;city:string;workModel:string};
export function FindRadar({language,profile,successfulSearch,preview,searchedAt,candidate,listedJobs,saveOnly=false}:{language:'en'|'he';profile:SearchProfile;successfulSearch:boolean;preview:boolean;searchedAt:string;candidate:RadarOfferContext|null;listedJobs?:Criteria[];saveOnly?:boolean}){
  const save=useIndexedSave();
  const [verified,setVerified]=useState<{key:string;candidate:RadarOfferContext}|null>(null);
  useEffect(()=>{
    if(!preview||!candidate||!searchedAt)return;
    const timer=window.setTimeout(()=>{try{
      const value=sessionStorage.getItem(FIND_RADAR_RECEIPT);
      if(value===searchedAt&&Date.now()-Date.parse(searchedAt)<60_000&&Date.now()>=Date.parse(searchedAt))setVerified({key:searchedAt,candidate});
    }catch{/* Keep offers off without proof of a deliberate search. */}},0);
    return ()=>clearTimeout(timer);
  },[preview,candidate,searchedAt]);
  const id=save?.firstSavedJob;
  const savedJob=preview&&id&&save?.authState==='account'&&save.snapshot.savedJobIds.includes(id)?listedJobs?.find(j=>j.id===id):undefined;
  if(saveOnly&&(!preview||!savedJob))return null;
  const forSearch=verified?.key===searchedAt?verified.candidate:null;
  const offer=forSearch==='zero_results'?forSearch:savedJob?'first_save':forSearch;
  return <JobRadar language={language} profile={profile} savedJob={savedJob} successfulSearch={successfulSearch} contextualOffer={preview?offer:undefined}/>;
}
