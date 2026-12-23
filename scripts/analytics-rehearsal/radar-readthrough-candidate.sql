-- Read-through rehearsal for a verified JobFlow schema. No new Radar events, writes,
-- schedule or dispatch. Only install where the existing Radar source and cohort gate exist.
create view carvio_telemetry.radar_advanced_first_consents as
with first_consents as (
 select distinct on (e.user_id) e.recorded_at,e.preferences->>'role' as requested_role,e.preferences->>'country' as requested_country
 from public.job_radar_consent_events e
 where e.enabled and e.consent_version='job-radar-v1' and radar_private.account_cohort(e.user_id)='real'
 order by e.user_id,e.recorded_at,e.id
)
select (f.recorded_at at time zone 'Asia/Jerusalem')::date as report_day,r.canonical_role,
 case lower(trim(f.requested_country)) when 'israel' then 'IL' when 'ישראל' then 'IL' when 'il' then 'IL'
  when 'united states' then 'US' when 'ארצות הברית' then 'US' when 'us' then 'US'
  when 'germany' then 'DE' when 'גרמניה' then 'DE' when 'de' then 'DE'
  when 'united kingdom' then 'GB' when 'בריטניה' then 'GB' when 'gb' then 'GB' end as search_country
from first_consents f left join carvio_telemetry.advanced_search_roles r on r.canonical_role=lower(trim(f.requested_role));
revoke all on carvio_telemetry.radar_advanced_first_consents from public,anon,authenticated,service_role;

create view carvio_telemetry.email_alert_role_country as
select f.report_day,f.canonical_role,f.search_country,count(*) as new_subscriptions
from carvio_telemetry.radar_advanced_first_consents f
join carvio_telemetry.advanced_coverage c on c.report_day=f.report_day and c.stream='email' and not c.is_test
group by f.report_day,f.canonical_role,f.search_country;
revoke all on carvio_telemetry.email_alert_role_country from public,anon,authenticated,service_role;

create or replace view carvio_telemetry.email_subscription_metrics as
with day_dispatch as (
 select ((case when d.state='sent' then d.sent_at else d.finished_at end) at time zone 'Asia/Jerusalem')::date as report_day,d.state
 from public.job_radar_dispatches d
 where d.mode='live' and d.state in ('sent','failed','skipped') and radar_private.account_cohort(d.user_id)='real'
)
select c.report_day,c.recorded_at as observation_at,'existing_radar_aggregate'::text as source,
 (select count(*)::int from carvio_telemetry.radar_advanced_first_consents f where f.report_day=c.report_day) as consent_joined,
 (select count(*)::int from day_dispatch d where d.report_day=c.report_day and d.state='sent') as sent,
 (select count(*)::int from day_dispatch d where d.report_day=c.report_day and d.state='failed') as failed,
 (select count(*)::int from day_dispatch d where d.report_day=c.report_day and d.state='skipped') as skipped
from carvio_telemetry.advanced_coverage c where c.stream='email' and not c.is_test;
revoke all on carvio_telemetry.email_subscription_metrics from public,anon,authenticated,service_role;
