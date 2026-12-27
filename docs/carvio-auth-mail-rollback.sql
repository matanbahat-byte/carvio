-- Manual, only for the approved environment. Disable the Auth hook first,
-- then disable the Edge Function and wait for all invocations to drain.
-- The following drops the short-lived protected mail attempt ledger.
begin;
drop function if exists public.carvio_auth_mail_finish(text,uuid,text);
drop function if exists public.carvio_auth_mail_claim(text,text,uuid,integer,integer,integer);
drop table if exists carvio_auth_mail.attempt;
drop table if exists carvio_auth_mail.delivery;
drop schema if exists carvio_auth_mail;
commit;
