"""Run only after the disposable Unix-socket migration harness, never against hosted DBs."""
import os, subprocess, json, time

socket = os.environ['RADAR_RECEIPT_DEV_SOCKET']
assert socket.startswith('/tmp/radar-rpc-exact.')
psql = ['psql','-XqAt','-v','ON_ERROR_STOP=1','-h',socket,'-d','postgres']

def q(sql, label='radar-fixture'):
    return subprocess.check_output(psql+['-c',sql],text=True,env={**os.environ,'PGAPPNAME':label}).strip()

version = '2026-12-15T01:00:00Z'
day = '2026-12-15'
users = [f'aabb0000-1111-4444-8888-00000000000{i}' for i in (1,2)]
for uid in users:
    q(f"insert into auth.users values('{uid}','{uid}@example.invalid',now(),false); insert into public.job_radar_preferences(user_id,enabled,preferences,frequency_per_week,language,consent_version,consented_at,updated_at) values('{uid}',true,'{{}}',7,'en','job-radar-v2','{version}','{version}');")

def claim(uid):
    return f"select coalesce(public.claim_radar_dispatch('{uid}','{day}','live','{version}')::text,'blocked');"

def accept(uid, key):
    body = json.dumps([dict(user_id=uid,evidence_id=key,slot_date=day,state='gmail_accepted',accepted_at='2026-12-15T09:52:00Z',cards=[dict(id='fixture:race',url='https://example.invalid/fixture')])])
    return f"select public.import_radar_manual_receipts($json${body}$json$::jsonb);"

def race(first, second, blocked, ok):
    a = subprocess.Popen(psql,text=True,stdin=subprocess.PIPE,stdout=subprocess.PIPE)
    b = None
    try:
        a.stdin.write('begin; set local role service_role; '+first+'\n'); a.stdin.flush()
        assert a.stdout.readline().strip() not in ('','blocked')
        b = subprocess.Popen(psql+['-c','set role service_role; '+second],text=True,stdout=subprocess.PIPE,stderr=subprocess.PIPE,env={**os.environ,'PGAPPNAME':'radar-race-waiter'})
        for _ in range(60):
            if q("select count(*) from pg_stat_activity where application_name='radar-race-waiter' and wait_event_type='Lock'")=='1': break
            time.sleep(.03)
        else: raise AssertionError('no observed lock wait')
        a.stdin.write('commit;\n'); a.stdin.close(); assert a.wait(timeout=3)==0
        output,error = b.communicate(timeout=3)
        assert b.returncode==ok and blocked in (output if ok==0 else error), (output,error,b.returncode)
        print('PASS actual RPC lock overlap:',blocked)
    finally:
        if a.poll() is None:a.kill();a.wait()
        if b is not None and b.poll() is None:b.kill();b.wait()

race(accept(users[0],'fixture-race-01'),claim(users[0]),'blocked',0)
race(claim(users[1]),accept(users[1],'fixture-race-02'),'reconcile_automatic_attempt_first',1)
