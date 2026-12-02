-- Landing-page job alert signup: daily (7) or weekly (1) choice and consent statement v2.
-- Existing sender gates still require consent_version = 'job-radar-v1' and schedule slots only for 2/3,
-- so v2 signups are stored with consent evidence but are NOT sent anything until sending is separately reviewed.
begin;
alter table public.job_radar_preferences drop constraint if exists job_radar_preferences_frequency_per_week_check;
alter table public.job_radar_preferences add constraint job_radar_preferences_frequency_per_week_check check (frequency_per_week in (1,2,3,7));
alter table public.job_radar_preferences drop constraint if exists job_radar_preferences_consent_version_check;
alter table public.job_radar_preferences add constraint job_radar_preferences_consent_version_check check (consent_version in ('job-radar-v1','job-radar-v2'));

create or replace function public.save_job_radar_preferences(p_enabled boolean, p_preferences jsonb, p_frequency integer, p_language text, p_consent_version text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  owner_id uuid := auth.uid();
  clean jsonb;
  k text;
  v_version text := p_consent_version;
begin
  if owner_id is null or not exists (select 1 from auth.users where id = owner_id and email_confirmed_at is not null and coalesce(is_anonymous, false) = false) then
    raise exception 'Verified account required';
  end if;
  if p_enabled = false then
    select preferences, frequency_per_week, language, consent_version into p_preferences, p_frequency, p_language, v_version
    from public.job_radar_preferences where user_id = owner_id;
    if not found then raise exception 'No saved alerts'; end if;
  end if;
  if p_enabled is null or p_frequency is null or p_frequency not in (1,2,3,7) or p_language is null or p_language not in ('he','en') or v_version is null or v_version not in ('job-radar-v1','job-radar-v2') then
    raise exception 'Invalid preferences';
  end if;
  -- Daily/weekly belong to the v2 statement; the 2-3 per week choices belong to v1.
  if (p_frequency in (1,7) and v_version <> 'job-radar-v2') or (p_frequency in (2,3) and v_version <> 'job-radar-v1') then
    raise exception 'Invalid preferences';
  end if;
  if p_preferences is null or jsonb_typeof(p_preferences) <> 'object' then raise exception 'Invalid search'; end if;
  clean := '{}'::jsonb;
  foreach k in array array['role','country','city','workModel','seniority','employmentType'] loop
    if jsonb_typeof(p_preferences->k) is distinct from 'string' or char_length(p_preferences->>k) > 120 then raise exception 'Invalid search field'; end if;
    clean := clean || jsonb_build_object(k, btrim(p_preferences->>k));
  end loop;
  if clean->>'role' = '' or clean->>'country' = '' then raise exception 'Role and country required'; end if;
  insert into public.job_radar_preferences(user_id,enabled,preferences,frequency_per_week,language,consent_version,consented_at,revoked_at)
  values(owner_id,p_enabled,clean,p_frequency,p_language,v_version,now(),case when not p_enabled then now() end)
  on conflict (user_id) do update set enabled=excluded.enabled, preferences=excluded.preferences,
    frequency_per_week=excluded.frequency_per_week,language=excluded.language,consent_version=excluded.consent_version,
    consented_at=case when p_enabled then now() else public.job_radar_preferences.consented_at end,
    revoked_at=excluded.revoked_at,updated_at=now();
  insert into public.job_radar_consent_events(user_id,enabled,preferences,frequency_per_week,language,consent_version)
  values(owner_id,p_enabled,clean,p_frequency,p_language,v_version);
end;
$$;
revoke all on function public.save_job_radar_preferences(boolean,jsonb,integer,text,text) from public, anon;
grant execute on function public.save_job_radar_preferences(boolean,jsonb,integer,text,text) to authenticated;
commit;
