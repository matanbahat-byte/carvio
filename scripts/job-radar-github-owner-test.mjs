import {runRadarGithubOwnerTest} from '../lib/job-radar-github-owner-test.ts';
const e=process.env;
const result=await runRadarGithubOwnerTest({expectedRun:e.OWNER_APPROVED_RUN_ID??'',runId:e.GITHUB_RUN_ID??'',attempt:e.GITHUB_RUN_ATTEMPT??'',
 recipient:e.OWNER_RECIPIENT??'',approvedRecipient:e.OWNER_APPROVED_RECIPIENT??'',opensAt:e.OWNER_OPENS_AT??'',closesAt:e.OWNER_CLOSES_AT??'',now:Date.now,
 credentials:{clientId:e.RADAR_GMAIL_CLIENT_ID??'',clientSecret:e.RADAR_GMAIL_CLIENT_SECRET??'',refreshToken:e.RADAR_GMAIL_REFRESH_TOKEN??''},request:fetch});
console.log(JSON.stringify(result));
if(result.outcome!=='accepted')process.exitCode=1;
