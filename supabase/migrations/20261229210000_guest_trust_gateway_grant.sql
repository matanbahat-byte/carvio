-- #191 follow-up: let the guest gateway call the trust recorder.
--
-- 20261229190000_guest_trust_classification.sql revokes EXECUTE on
-- public.carvio_record_guest_trust from public, anon and authenticated, and never grants
-- it back to anon. Every other gateway entry point is granted to anon
-- (carvio_collect_guest, carvio_collect_guest_country, carvio_count_whatsapp_banner),
-- because /api/guest-events calls PostgREST with the project's anon key. Without this
-- grant the recording RPC is refused and the route's catch block swallows the error, so
-- guest ingestion keeps working and nothing is ever classified.
--
-- The function stays safe to expose: it is `security definer` with an empty search_path
-- and starts with carvio_telemetry.require_country_gateway(p_key), the same shared-secret
-- guard every collector uses.

begin;

grant execute on function public.carvio_record_guest_trust(text,uuid,uuid,text,integer,jsonb,text,text,integer,text,boolean) to anon;

commit;
