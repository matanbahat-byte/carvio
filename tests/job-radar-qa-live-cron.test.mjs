import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
let PGlite;
try {({PGlite}=createRequire(`${process.env.CARVIO_QA_DB_ROOT||'/tmp/carvio-db-qa'}/package.json`)('@electric-sql/pglite'));} catch { /* optional disposable Postgres test dependency */ }

test('QA SQL command is durably single enqueue; wrong time and degraded Vault consume no provider effort',{skip:!PGlite},async()=>{
 const db=new PGlite();
 const template=(await readFile(new URL('../scripts/radar-qa-live-one-shot.review.sql',import.meta.url),'utf8')).match(/\$cmd\$([\s\S]*?)\$cmd\$/)[1];
 const apply=(id,clock)=>template.replaceAll('<RUN_ID>',id).replaceAll('clock_timestamp()',`timestamptz '${clock}'`).replaceAll('<TICK_UTC>','2026-12-22T07:15:00Z').replaceAll('<STOP_UTC>','2026-12-22T07:16:00Z');
 try {
  await db.exec(`create schema radar_qa_live_probe; create table radar_qa_live_probe.receipt(run_id text primary key,request_id bigint,queued_at timestamptz);
   create schema cron;create function cron.unschedule(text) returns boolean language sql as $$select true$$;
   create schema net;create table net.requests(id bigint generated always as identity,url text,headers jsonb,timeout_milliseconds int);
   create function net.http_post(url text,headers jsonb,timeout_milliseconds int) returns bigint language sql as $$insert into net.requests(url,headers,timeout_milliseconds) values(url,headers,timeout_milliseconds) returning id$$;
   create schema vault;create table vault.decrypted_secrets(name text primary key,decrypted_secret text);
   insert into vault.decrypted_secrets values('radar_qa_live_nonce','offline-not-an-actual-provider-secret');`);
  await db.exec(apply('one-proof-attempt','2026-12-22T07:15:01Z'));await db.exec(apply('one-proof-attempt','2026-12-22T07:15:02Z'));
  await db.exec(apply('late-proof-attempt','2026-12-22T07:16:00Z'));
  await db.exec(`delete from vault.decrypted_secrets`);
  await db.exec(apply('failed-vault-proof','2026-12-22T07:15:04Z'));
  await db.exec(`insert into vault.decrypted_secrets values('radar_qa_live_nonce','offline-not-an-actual-provider-secret')`);
  await db.exec(apply('failed-vault-proof','2026-12-22T07:15:05Z'));
  assert.deepEqual((await db.query(`select run_id,request_id::int as n from radar_qa_live_probe.receipt order by run_id`)).rows,[{run_id:'failed-vault-proof',n:null},{run_id:'one-proof-attempt',n:1}]);
  const {rows}=await db.query(`select url,headers->>'X-Radar-QA-Run' as proof,timeout_milliseconds from net.requests`);
  assert.deepEqual(rows,[{url:'https://pzykndfxenwqnpvrbkby.supabase.co/functions/v1/radar-qa-live-preview',proof:'one-proof-attempt',timeout_milliseconds:120000}]);
 }finally{await db.close();}
});
