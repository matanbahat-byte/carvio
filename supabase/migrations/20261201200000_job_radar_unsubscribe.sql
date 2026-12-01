-- One-click unsubscribe for job alert emails. Apply to carvio-dev only until production is separately approved.
-- Each preference row gets an unguessable token. The email carries it in List-Unsubscribe and the footer stop link.
-- No service-role key is needed in the web app: the function is narrow and only turns alerts OFF.
begin;
alter table public.job_radar_preferences add column if not exists unsubscribe_token uuid not null default gen_random_uuid();
create unique index if not exists job_radar_preferences_unsubscribe_token_key on public.job_radar_preferences(unsubscribe_token);

create or replace function public.unsubscribe_radar_by_token(p_token uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare r public.job_radar_preferences%rowtype;
begin
  if p_token is null then return false; end if;
  update public.job_radar_preferences set enabled = false, revoked_at = now(), updated_at = now()
  where unsubscribe_token = p_token and enabled returning * into r;
  if found then
    insert into public.job_radar_consent_events(user_id,enabled,preferences,frequency_per_week,language,consent_version)
    values(r.user_id,false,r.preferences,r.frequency_per_week,r.language,r.consent_version);
    return true;
  end if;
  -- Already off counts as success so repeated clicks and mail-provider retries are harmless.
  return exists(select 1 from public.job_radar_preferences where unsubscribe_token = p_token);
end;
$$;
revoke all on function public.unsubscribe_radar_by_token(uuid) from public;
grant execute on function public.unsubscribe_radar_by_token(uuid) to anon, authenticated, service_role;
commit;
