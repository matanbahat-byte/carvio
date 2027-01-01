import test from 'node:test';
import assert from 'node:assert/strict';
import { endpoint, parseFeed, verifyFeedJob } from '../lib/additional-job-feeds.ts';

test('employer feeds enforce location and official URLs', () => {
  const published_on = new Date().toISOString();
  const job = {country:'Israel',title:'Engineer',shortcode:'ABC',url:'https://apply.workable.com/j/ABC',published_on};
  const feed = jobs => parseFeed('workable:sample',{name:'Sample',jobs}).jobs;
  assert.equal(feed([job,{...job,country:'UK'},{...job,url:'https://example.org'}]).length,1);
  assert.throws(() => endpoint('smart:../private'));
  assert.throws(() => endpoint('eightfold:unknown'));
  const amazon = {id_icims:'123',country_code:'ISR',title:'Engineer',job_path:'/en/jobs/123/engineer',posted_date:published_on};
  assert.equal(parseFeed('amazon:amazon',{jobs:[amazon,{...amazon,job_path:'/en/jobs/123/../foo'}]}).jobs.length,1);
});
test('different regional feeds use stable requisitions and verify live job identity', async t => {
  const position = {id:123,displayJobId:'JR123',positionUrl:'/careers/job/123',locations:['Israel, Haifa'],name:'Developer',postedTs:Math.floor(Date.now()/1000)};
  const [job] = parseFeed('eightfold:nvidia',{data:{positions:[position]}}).jobs;
  assert.equal(job.id,'eightfold:nvidia:JR123');
  t.mock.method(globalThis,'fetch', async () => Response.json({data:position}));
  assert.equal(await verifyFeedJob(job),true);
  assert.equal(await verifyFeedJob({...job,id:'eightfold:nvidia:JR456'}),false);
  assert.equal(await verifyFeedJob({...job,url:'https://example.org/careers/job/123'}),false);
});

test('Elbit accepts active local roles only, deduplicates and verifies the exact job link', async t => {
  const today = new Date().toISOString();
  const job = {jobId:21123,jobCode:'7291',jobTitle:'Planner',status:1,area:'North',
    extendedProperties:[{PropertyName:'Cities',Value:'416'}],description:'job duties '.repeat(12),
    openDate:today,updateDate:today};
  const key = 'elbit:systems';
  const rows = [job,...[{status:0},{area:'Relocation'},{extendedProperties:[]},{updateDate:'2000-01-01'},
    {description:''},{jobTitle:'PLANNER'}].map((changes,i)=>({...job,...changes,jobId:i+1,jobCode:String(i+1)}))];
  const {jobs} = parseFeed(key,rows);
  assert.equal(jobs.length,1);
  assert.equal(jobs[0].location,'Haifa, Israel');
  assert.equal(jobs[0].url,'https://elbitsystemscareer.com/job/?jid=21123');
  t.mock.method(globalThis,'fetch',async url => {
    assert.equal(url,'https://elbitsystemscareer.com/cron/jobs.json');
    return Response.json(rows);
  });
  assert.equal(await verifyFeedJob(jobs[0]),true);
  assert.equal(await verifyFeedJob({...jobs[0],url:'https://example.org/'}),false);
  assert.equal(await verifyFeedJob({...jobs[0],id:'elbit:systems:100'}),false);
});
