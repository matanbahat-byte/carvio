-- #191 identify follow-up: let a signed-in visitor's own token reach the collector.
--
-- The identify call carries the person's access token, so PostgREST executes the RPC as
-- role "authenticated" - the collector compares auth.uid() with p_expected. Both collector
-- entry points were revoked from "authenticated" and granted only to anon, so every
-- identify attempt was permission-denied upstream and /api/guest-events answered 503.
--
-- The functions stay guarded by the shared gateway secret (p_key) inside the collector,
-- so this adds no surface beyond what the anon key already reaches.
--
-- Applied by hand in production on 2026-12-30 before this file existed; merging only
-- brings the repository in line with the database.

begin;

grant execute on function public.carvio_collect_guest(text,uuid,text,jsonb,text,boolean,uuid) to authenticated;
grant execute on function public.carvio_collect_guest_country(text,uuid,text,jsonb,text,boolean,uuid,text) to authenticated;

commit;
