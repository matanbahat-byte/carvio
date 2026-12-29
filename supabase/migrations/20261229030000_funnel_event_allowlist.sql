-- Funnel measurement: allow the four client events that complete the growth funnel.
-- Deploy this migration before the app build that emits them; the events table constraint
-- rejects unknown names, so the app change is inert until this runs.
-- No table, policy, grant, retention or collector change. Names only.
begin;
alter table carvio_telemetry.events drop constraint if exists allowed_guest_events;
alter table carvio_telemetry.events add constraint allowed_guest_events check (event_name in (
  'guest_visit','search_submitted','search_opened_by_source','return_visit','search_return_observed',
  'job_link_pasted','job_link_review_started','opportunity_saved','first_meaningful_action',
  'career_tool_opened','landing_cta_clicked',
  'job_opened','signup_cta_viewed','signup_cta_clicked','signup_started'
));
commit;
