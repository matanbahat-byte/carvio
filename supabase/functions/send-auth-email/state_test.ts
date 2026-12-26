import { PGlite } from 'npm:@electric-sql/pglite@0.6.4';
import { equal, rejects } from 'node:assert/strict';

Deno.test('Postgres migration: service-only RPC, quota, atomic claims, private state, rollback and clean reapply', async () => {
  const pg = new PGlite();
  const migration = await Deno.readTextFile(new URL('../../migrations/20261226080000_carvio_auth_mail_dedupe.sql', import.meta.url));
  const rollback = await Deno.readTextFile(new URL('../../../docs/carvio-auth-mail-rollback.sql', import.meta.url));
  try {
    await pg.exec('create role anon; create role authenticated; create role service_role;');
    await pg.exec(migration);
    const key = 'a'.repeat(64); const actor = 'b'.repeat(64); const actor2 = 'c'.repeat(64);
    const uuid = () => crypto.randomUUID();
    const claim = async (key: string, actor: string, id: string, hour = 8, day = 12, per = 3) => (await pg.query<{result:string}>('select public.carvio_auth_mail_claim($1,$2,$3,$4,$5,$6) as result',[key,actor,id,hour,day,per])).rows[0].result;
    const finish = async (key: string, id: string, state: string) => (await pg.query<{result:boolean}>('select public.carvio_auth_mail_finish($1,$2,$3) as result',[key,id,state])).rows[0].result;
    for (const role of ['anon','authenticated']) {
      await pg.exec(`set role ${role}`);
      await rejects(claim(key,actor,uuid()), /permission denied/);
      await pg.exec('reset role');
    }
    await pg.exec('set role service_role');
    await rejects(pg.query('select count(*) from carvio_auth_mail.delivery'), /permission denied/);
    const first = uuid(); equal(await claim(key,actor,first),'reserved');
    equal(await claim(key,actor,uuid()),'busy');
    equal(await finish(key,uuid(),'sent'),false);
    equal(await finish(key,first,'sent'),true);
    equal(await claim(key,actor,uuid()),'sent');
    const key2 = 'd'.repeat(64); const second = uuid();
    equal(await claim(key2,actor,second),'reserved'); equal(await finish(key2,second,'retryable'),true);
    const newAttempt = uuid(); equal(await claim(key2,actor,newAttempt),'reserved');
    equal(await finish(key2,newAttempt,'ambiguous'),true); equal(await claim(key2,actor,uuid()),'ambiguous');
    equal(await claim('e'.repeat(64),actor,uuid()),'limited');
    equal(await claim('e'.repeat(64),actor2,uuid(),3),'limited');
    equal(await claim('f'.repeat(64),actor2,uuid(),8,3),'limited');
    const pair = await Promise.all([claim('e'.repeat(64),actor2,uuid()),claim('e'.repeat(64),actor2,uuid())]);
    equal(pair.includes('reserved') && pair.includes('busy'),true);
    await pg.exec('reset role');
    equal((await pg.query<{n:number}>('select count(*)::int as n from carvio_auth_mail.attempt')).rows[0].n,4);
    await pg.exec("update carvio_auth_mail.delivery set updated_at=now()-interval '80 hours'; update carvio_auth_mail.attempt set created_at=now()-interval '80 hours';");
    equal(await claim(key,actor,uuid()),'reserved');
    equal((await pg.query<{n:number}>('select count(*)::int as n from carvio_auth_mail.attempt')).rows[0].n,1);
    await pg.exec(rollback);
    await rejects(claim(key,actor,uuid()), /does not exist/);
    await pg.exec(migration);
    equal(await claim(key,actor,uuid()),'reserved');
  } finally { await pg.close(); }
});
