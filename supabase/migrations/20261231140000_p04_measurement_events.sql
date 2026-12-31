-- P0.4 (Dec 31 brief): the four client events P0.2 and P0.3 emit.
--
-- This file supersedes 20261231120000_employer_site_open.sql's copy of the constraint and the
-- collector, and carries every name that file carries, so the two migrations can be applied in
-- either order and neither drops the other's names.
--
-- New client event names:
--   job_unsaved            - a saved job removed (or its undo reversed)
--   signup_offer_dismissed - the save-to-signup card answered with "continue without an account"
--   radar_offer_impression - the Job Radar offer shown to a guest, at the point it is visible
--   radar_offer_clicked    - the guest pressed the Radar CTA
--
-- The employer return prompt (P0.1): shown after a visitor comes back from the employer site, and
-- answered with one of three names, so the answer needs no property bag:
--   employer_return_prompt_shown             - the prompt was actually visible
--   employer_return_applied_self_reported    - the visitor said they applied (self-reported, never proof)
--   employer_return_not_yet                  - the visitor said not yet
--   employer_return_saved                    - the visitor asked to keep it for later
-- The return itself is already recorded as search_return_observed; do not add a second name for it.
--
-- Signed-in users keep their existing product_events names (job_alert_offer_shown,
-- job_alert_join_clicked, job_alert_consent_saved), so nothing is counted twice.
--
-- #191 follow-up: measure the employer exit.
--
-- Opening a job at the employer is the strongest intent signal on the search page, and it was not
-- measured at all: the button posts to /api/israel-jobs/open, which verifies the posting is still
-- live and then answers 303 to the employer. Nothing was recorded on the way out.
--
-- The row is written by the collector, server-side, from that route, immediately before the
-- redirect. That makes it independent of JavaScript, ad blockers and the pagehide flush, and it
-- cannot be lost to the navigation the way a client event can.
--
--   employer_site_opened - one row per visitor per UTC day, method 'employer_site'.
--     Day-level dedupe on purpose: the question this answers is how many searchers reach an
--     employer, not how many postings each one opened. Per-posting attribution needs a column on
--     events and is deliberately left out of this change.
--     No URL, no posting id, no employer name, no search text is stored.
--
-- Neither name is added to the client allowlist in lib/guest-analytics.ts.
-- Deploy order: this migration first, then the app build that calls the action.
-- Rollback, in one transaction: delete the rows with event_name='employer_site_opened', recreate
-- the constraint with the names from 20261231090000, and CREATE OR REPLACE the function from that
-- file. The route tolerates the action being refused: it logs and redirects anyway.

begin;

alter table carvio_telemetry.events drop constraint if exists allowed_guest_events;
alter table carvio_telemetry.events add constraint allowed_guest_events check (event_name in (
  'guest_visit','search_submitted','search_opened_by_source','return_visit','search_return_observed',
  'job_link_pasted','job_link_review_started','opportunity_saved','first_meaningful_action',
  'career_tool_opened','landing_cta_clicked',
  'job_opened','signup_cta_viewed','signup_cta_clicked','signup_started',
  'signup_completed','signed_visit','employer_site_opened',
  'job_unsaved','signup_offer_dismissed','radar_offer_impression','radar_offer_clicked',
  'employer_return_prompt_shown','employer_return_applied_self_reported','employer_return_not_yet','employer_return_saved'
));

CREATE OR REPLACE FUNCTION carvio_telemetry.collect(p_key text, p_guest uuid, p_action text, p_events jsonb, p_ip text, p_test boolean, p_expected uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
    declare actor uuid := auth.uid(); visitor carvio_telemetry.visitors%rowtype; e jsonb;
     amount integer; max_requests integer; limit_key text; requests integer; added integer:=0;
      minute_at timestamptz:=date_trunc('minute',now()); was_return boolean; row_id uuid;
      begin
       if length(p_key)<40 or not exists(select 1 from carvio_telemetry.config where name='gateway' and secret_hash=encode(extensions.digest(p_key,'sha256'),'hex')) then
         raise insufficient_privilege using message='Telemetry gateway required';
          end if;
           if p_action not in ('bootstrap','events','identify','signed_visit','employer_open') or p_guest is null or p_ip !~ '^[a-f0-9]{64}$'
             or jsonb_typeof(p_events)<>'array' or jsonb_array_length(p_events)>10 then raise invalid_parameter_value; end if;
              -- Shared database counters: cannot be bypassed by selecting another serverless instance.
               foreach limit_key in array array['global','ip:'||p_ip,'visitor:'||p_guest::text] loop
                 max_requests:=case when limit_key='global' then 600 when limit_key like 'ip:%' then 120 else 60 end;
                   insert into carvio_telemetry.limits values(limit_key,minute_at,1)
                     on conflict(bucket) do update set used=case when carvio_telemetry.limits.window_at=minute_at then carvio_telemetry.limits.used+1 else 1 end,window_at=minute_at returning used into requests;
                       if requests>max_requests then return jsonb_build_object('limited',true); end if;
                        end loop;
                         delete from carvio_telemetry.limits where window_at<now()-interval '1 hour';
                          -- Bounded cleanup; no raw IP, UA, URL, query, email or CV text is stored.
                           delete from carvio_telemetry.events where id in(select id from carvio_telemetry.events where created_at<now()-interval '90 days' limit 100);
                            delete from carvio_telemetry.visitors where id in(select id from carvio_telemetry.visitors where last_seen<now()-interval '180 days' limit 20);
                             insert into carvio_telemetry.visitors(id,is_test) values(p_guest,p_test) on conflict do nothing;
                              select * into visitor from carvio_telemetry.visitors where id=p_guest for update;
                               if visitor.is_test<>p_test then return jsonb_build_object('rotate',true); end if;
                                if visitor.user_id is not null and visitor.user_id is distinct from actor then return jsonb_build_object('rotate',true); end if;
                                 if p_action in ('identify','signed_visit') and (actor is null or actor is distinct from p_expected) then raise insufficient_privilege using message='Verified identity required'; end if;
                                  foreach e in array array(select value from jsonb_array_elements(p_events)) loop
                                    -- Defense in depth behind the server validator, not an arbitrary JSON ingestion function.
                                      if e->>'id' !~* '^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
                                         or e->>'eventName' not in ('guest_visit','search_submitted','search_opened_by_source','return_visit','search_return_observed','job_link_pasted','job_link_review_started','opportunity_saved','first_meaningful_action','career_tool_opened','landing_cta_clicked','job_opened','signup_cta_viewed','signup_cta_clicked','signup_started','job_unsaved','signup_offer_dismissed','radar_offer_impression','radar_offer_clicked','employer_return_prompt_shown','employer_return_applied_self_reported','employer_return_not_yet','employer_return_saved')
                                            or (e->>'eventName'='search_opened_by_source' and coalesce(e->>'sourceType','') not in ('linkedin','indeed','google','company','company-careers')) then raise invalid_parameter_value; end if;
                                              if e->>'eventName'='return_visit' then continue; end if; -- Returns are determined by server time, never by client claims.
                                                row_id:=(e->>'id')::uuid;
                                                  if exists(select 1 from carvio_telemetry.events where id=row_id) then continue; end if;
                                                    if e->>'eventName'='guest_visit' then
                                                       if visitor.last_visit is not null and visitor.last_seen>now()-interval '30 minutes' then continue; end if;
                                                          was_return:=visitor.last_visit is not null;
                                                             update carvio_telemetry.visitors set last_visit=now() where id=p_guest;
                                                                visitor.last_visit:=now();
                                                                   if was_return then insert into carvio_telemetry.events(id,visitor_id,event_name) values(md5(row_id::text||':return')::uuid,p_guest,'return_visit') on conflict do nothing; end if;
                                                                     end if;
                                                                       insert into carvio_telemetry.events(id,visitor_id,event_name,source_type,method,elapsed_seconds)
                                                                          values(row_id,p_guest,e->>'eventName',case when e->>'eventName'='search_opened_by_source' then e->>'sourceType' end,e->>'method',(e->>'elapsedSeconds')::integer) on conflict do nothing;
                                                                            get diagnostics amount=row_count; added:=added+amount;
                                                                             end loop;
                                                                              if p_action<>'bootstrap' then update carvio_telemetry.visitors set last_seen=now() where id=p_guest; end if;
                                                                               if p_action='identify' then
                                                                                 begin
                                                                                   update carvio_telemetry.visitors set user_id=actor,linked_at=coalesce(linked_at,now()),
                                                                                      signup_conversion=case when user_id is null then exists(select 1 from auth.users u where u.id=actor and u.created_at>=visitor.first_seen)
                                                                                          and exists(select 1 from carvio_telemetry.events where visitor_id=p_guest)
                                                                                              and not exists(select 1 from carvio_telemetry.visitors v where v.user_id=actor and v.signup_conversion and v.id<>p_guest) else signup_conversion end
                                                                                                 where id=p_guest and (user_id is null or user_id=actor);
                                                                                                   exception when unique_violation then
                                                                                                      update carvio_telemetry.visitors set user_id=actor,linked_at=coalesce(linked_at,now()),signup_conversion=false where id=p_guest and user_id is null;
                                                                                                        end;
                                                                                                         end if;
                                                                                                          -- #191 follow-up: the two rows below are written by the server, never sent by a
                                                                                                          -- client. signup_completed is one row per visitor, on the identify call that links it
                                                                                                          -- to an account created after its first visit; signed_visit is one row per visitor per
                                                                                                          -- UTC day, so repeat page loads collapse onto the same id.
                                                                                                          if p_action='identify' then
                                                                                                            insert into carvio_telemetry.events(id,visitor_id,event_name)
                                                                                                              select md5(p_guest::text||':signup_completed')::uuid,p_guest,'signup_completed'
                                                                                                                where exists(select 1 from carvio_telemetry.visitors v where v.id=p_guest and v.user_id=actor and v.signup_conversion)
                                                                                                                on conflict do nothing;
                                                                                                          end if;
                                                                                                          if p_action='signed_visit' then
                                                                                                            begin
                                                                                                              update carvio_telemetry.visitors set user_id=actor,linked_at=coalesce(linked_at,now())
                                                                                                                where id=p_guest and user_id is null;
                                                                                                            exception when unique_violation then
                                                                                                              null;
                                                                                                            end;
                                                                                                            insert into carvio_telemetry.events(id,visitor_id,event_name)
                                                                                                              values(md5(p_guest::text||':signed_visit:'||to_char(now() at time zone 'UTC','YYYY-MM-DD'))::uuid,p_guest,'signed_visit')
                                                                                                              on conflict do nothing;
                                                                                                          end if;
                                                                                                          -- #191 follow-up: the employer exit. The open route records it server-side right
                                                                                                          -- before it redirects, so it survives the navigation and needs no JavaScript.
                                                                                                          -- One row per visitor per UTC day: the metric is how many searchers leave to an
                                                                                                          -- employer, not how many links each one pressed.
                                                                                                          if p_action='employer_open' then
                                                                                                            insert into carvio_telemetry.events(id,visitor_id,event_name,method)
                                                                                                              values(md5(p_guest::text||':employer_open:'||to_char(now() at time zone 'UTC','YYYY-MM-DD'))::uuid,p_guest,'employer_site_opened','employer_site')
                                                                                                              on conflict do nothing;
                                                                                                          end if;
                                                                                                          return jsonb_build_object('accepted',added);
                                                                                                          end $function$;

commit;
