-- Consent v2 (daily/weekly) attribution coverage plus raw, signed-out link-visit recording.
-- Before this migration only consent_version='job-radar-v1' users could record any funnel event,
-- so every daily/weekly (v2) subscriber was silently unmeasurable.
begin;
alter table public.job_radar_action_events drop constraint job_radar_action_events_event_check;
alter table public.job_radar_action_events add constraint job_radar_action_events_event_check check(event in ('clicked','returned','saved','applied','link_visit'));

create or replace function radar_private.record_action(p_token uuid,p_event text)
returns boolean language plpgsql security definer set search_path='' as $$
declare link public.job_radar_attribution_links; d public.job_radar_dispatches; data jsonb; source text; valid boolean;
begin
 if p_event not in ('clicked','returned','saved','applied') then return false;end if;
 select * into link from public.job_radar_attribution_links where token=p_token and user_id=auth.uid() and expires_at>clock_timestamp();
 if link.token is null then return false;end if;
 if not exists(select 1 from auth.users where id=auth.uid() and email_confirmed_at is not null and not coalesce(is_anonymous,false)) then return false;end if;
 if not exists(select 1 from public.job_radar_preferences where user_id=auth.uid() and enabled and revoked_at is null and ((consent_version='job-radar-v1' and frequency_per_week in (2,3)) or (consent_version='job-radar-v2' and frequency_per_week in (1,7)))) then return false;end if;
 select * into d from public.job_radar_dispatches where id=link.dispatch_id and state='sent' and mode='live' and sent_at is not null;
 if d.id is null or clock_timestamp()>=d.sent_at+interval '7 days' then return false;end if;
 if p_event<>'clicked' and not exists(select 1 from public.job_radar_action_events where dispatch_id=d.id and listing_id=link.listing_id and event='clicked') then return false;end if;
 if p_event in ('saved','applied') then
  select workspace_data into data from public.user_workspaces where user_id=auth.uid();
  select source_url into source from public.job_radar_listings where id=link.listing_id;
  if jsonb_typeof(data->'applications') is distinct from 'array' or jsonb_typeof(data->'actionEvents') is distinct from 'array' then return false;end if;
  select exists(
   select 1 from jsonb_array_elements(data->'applications') a join jsonb_array_elements(data->'actionEvents') e on e->>'targetId'=a->>'id'
   where radar_private.job_identity(a->>'jobUrl')=radar_private.job_identity(source)
   and case when e->>'occurredAt' ~ '^\d{4}-\d{2}-\d{2}T' then (e->>'occurredAt')::timestamptz between d.sent_at and clock_timestamp() else false end
   and ((p_event='saved' and e->>'name' in ('opportunity_saved','application_created')) or (p_event='applied' and (e->>'name'='marked_applied' or (e->>'name'='application_created' and e->'properties'->>'status'='Applied'))))
  ) into valid;
  if not valid then return false;end if;
 end if;
 insert into public.job_radar_action_events(dispatch_id,listing_id,event) values(d.id,link.listing_id,p_event) on conflict do nothing;
 return true;
exception when invalid_datetime_format or datetime_field_overflow then return false;
end $$;
revoke all on function radar_private.record_action(uuid,text) from public,anon;
grant usage on schema radar_private to authenticated;
grant execute on function radar_private.record_action(uuid,text) to authenticated;

-- Raw link visits: any holder of an unexpired per-recipient link (including signed-out readers)
-- records at most one link_visit per dispatch+listing. No identity beyond the opaque token is
-- stored. Verified funnel events above still require the signed-in, consenting owner.
create function radar_private.record_link_visit(p_token uuid)
returns boolean language plpgsql security definer set search_path='' as $$
declare link public.job_radar_attribution_links; d public.job_radar_dispatches;
begin
 select * into link from public.job_radar_attribution_links where token=p_token and expires_at>clock_timestamp();
 if link.token is null then return false;end if;
 select * into d from public.job_radar_dispatches where id=link.dispatch_id and state='sent' and mode='live' and sent_at is not null;
 if d.id is null or clock_timestamp()>=d.sent_at+interval '7 days' then return false;end if;
 insert into public.job_radar_action_events(dispatch_id,listing_id,event) values(d.id,link.listing_id,'link_visit') on conflict do nothing;
 return true;
end $$;
revoke all on function radar_private.record_link_visit(uuid) from public,anon,authenticated;
create function public.record_radar_link_visit(p_token uuid) returns boolean language sql security definer set search_path='' as $$select radar_private.record_link_visit(p_token)$$;
revoke all on function public.record_radar_link_visit(uuid) from public;
grant execute on function public.record_radar_link_visit(uuid) to anon,authenticated;
commit;
