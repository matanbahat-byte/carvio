-- Isolated synthetic development only. All rows roll back. No Gmail capability.
begin;
do $$
declare
 u uuid:=gen_random_uuid(); v uuid:=gen_random_uuid(); w uuid:=gen_random_uuid();
 ver timestamptz:='2026-12-15T01:00:00Z'; d uuid; n int; payload jsonb; bad jsonb;
 cards jsonb:='[{"id":"fixture:old","url":"https://example.invalid/jobs?jobId=1"}]';
begin
 insert into auth.users(id,email,email_confirmed_at,is_anonymous)
 select x,x::text||'@example.invalid',now(),false from unnest(array[u,v,w]) x;
 insert into public.job_radar_preferences(user_id,enabled,preferences,frequency_per_week,language,consent_version,consented_at,updated_at)
 select x,true,'{}',7,'en','job-radar-v2',ver,ver from unnest(array[u,v,w]) x;
 update public.job_radar_pilot_control set open_signup=true,enabled=true where singleton;
 payload:=jsonb_build_object('evidence_id','fixture-accept-0001','slot_date','2026-12-15','state','gmail_accepted','accepted_at','2026-12-15T09:52:00Z','user_id',u,'cards',cards);
 bad:=payload||jsonb_build_object('evidence_id','fixture-bad-00001','user_id',gen_random_uuid());
 set local role authenticated;
 begin perform public.import_radar_manual_receipts(jsonb_build_array(payload)); raise exception 'authenticated import unexpectedly allowed';exception when insufficient_privilege then null;end;
 begin perform count(*) from public.job_radar_manual_cards; raise exception 'authenticated read unexpectedly allowed';exception when insufficient_privilege then null;end;
 reset role;
 set local role service_role;
 begin perform public.import_radar_manual_receipts(jsonb_build_array(payload,bad)); raise exception 'invalid batch was accepted';exception when raise_exception then if sqlerrm<>'unresolved_manual_recipient' then raise;end if;end;
 if exists(select 1 from public.job_radar_manual_receipts where user_id=u) then raise exception 'batch partially committed';end if;
 n:=public.import_radar_manual_receipts(jsonb_build_array(payload));if n<>1 then raise exception 'expected one import';end if;
 if public.import_radar_manual_receipts(jsonb_build_array(payload))<>0 then raise exception 'non-idempotent receipt';end if;
 begin perform public.import_radar_manual_receipts(jsonb_build_array(payload||jsonb_build_object('slot_date','2026-12-14')));raise exception 'conflict accepted';exception when raise_exception then if sqlerrm<>'manual_receipt_conflict' then raise;end if;end;
 if public.claim_radar_dispatch(u,'2026-12-15','live',ver) is not null then raise exception 'same-day slot escaped';end if;
 d:=public.claim_radar_dispatch(u,'2026-12-16','live',ver);
 if d is null or public.reserve_radar_jobs(d,'[{"id":"renamed","url":"https://example.invalid/jobs?utm_source=mail&jobId=1","canonical":"https://example.invalid/jobs?jobId=1"}]') then raise exception 'canonical duplicate escaped';end if;
 d:=public.claim_radar_dispatch(u,'2026-12-17','live',ver);
 if d is null or public.reserve_radar_jobs(d,'[{"id":"fixture:old","url":"https://example.invalid/jobs?jobId=9","canonical":"https://example.invalid/jobs?jobId=9"}]') then raise exception 'stable ID duplicate escaped';end if;
 d:=public.claim_radar_dispatch(u,'2026-12-18','live',ver);
 if d is null or not public.reserve_radar_jobs(d,'[{"id":"fixture:new","url":"https://example.invalid/jobs?jobId=2","canonical":"https://example.invalid/jobs?jobId=2"}]') then raise exception 'distinct job was blocked';end if;
 if public.import_radar_manual_receipts(jsonb_build_array(payload||jsonb_build_object('evidence_id','fixture-hold-0003','accepted_at',null,'user_id',w,'state','unknown')))<>1 then raise exception 'hold missing';end if;
 if public.claim_radar_dispatch(w,'2026-12-15','live',ver) is not null then raise exception 'unknown slot allowed';end if;
 d:=public.claim_radar_dispatch(v,'2026-12-15','live',ver);
 if d is null or not public.reserve_radar_jobs(d,'[{"id":"fixture:old","url":"https://example.invalid/jobs?jobId=1","canonical":"https://example.invalid/jobs?jobId=1"}]') then raise exception 'wrongly deduped for a different user';end if;
 if not public.gate_radar_dispatch(d,ver) then raise exception 'expected actual live DB gate to admit without any Gmail call';end if;
 begin perform public.import_radar_manual_receipts(jsonb_build_array(payload||jsonb_build_object('evidence_id','fixture-busy-0002','user_id',v)));raise exception 'in-flight import escaped';exception when raise_exception then if sqlerrm<>'reconcile_automatic_attempt_first' then raise;end if;end;
 if exists(select 1 from public.job_radar_deliveries where user_id in(u,v,w)) then raise exception 'fabricated delivery row';end if;
end $$;
select 'PASS manual receipt import/replay/conflict, atomic multi-receipt rollback, consent gate, held/accepted slots, ID/URL suppression and new job, roles, in-flight blocker; no mail';
rollback;
