import test from 'node:test';
import assert from 'node:assert/strict';
import { parseWorkdayJobs, workdayDetail, matchesWorkdayPosting } from '../lib/workday-jobs.ts';
const board={tenant:'sample',site:'External',host:'wd1',company:'Sample'};
const jobPostings=['Yavne-Israel','Germany','Israel-Haifa'].map((city,i)=>({title:'Engineer',externalPath:'/job/'+city+'/Engineer_R'+i,bulletFields:['R'+i]}));
const jobs=parseWorkdayJobs(board,{jobPostings});
test('Workday accepts country suffixes and rejects foreign primary locations',()=>{
  assert.deepEqual(jobs.map(j=>j.location),['Yavne, Israel','Haifa, Israel']);
});
test('Workday verifies the requisition and destination before opening',()=>{
  const job=jobs[0];
  const info={posted:true,canApply:true,jobReqId:'R0',externalUrl:'https://sample.wd1.myworkdayjobs.com/External/job/Yavne-Israel/Engineer_R0'};
  assert.equal(workdayDetail(board,job),'https://sample.wd1.myworkdayjobs.com/wday/cxs/sample/External/job/Yavne-Israel/Engineer_R0');
  assert.equal(workdayDetail(board,{...job,url:'https://example.org/'}),null);
  assert.ok(matchesWorkdayPosting(board,job,{jobPostingInfo:info}));
  for(const patch of [{posted:false},{canApply:false},{jobReqId:'R1'},{externalUrl:'https://example.org/'}]) {
    assert.ok(!matchesWorkdayPosting(board,job,{jobPostingInfo:{...info,...patch}}));
  }
});
