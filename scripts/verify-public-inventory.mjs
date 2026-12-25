// No network or writes. Point CARVIO_RELEASE_SNAPSHOT at the exact candidate tape for the release audit.
import fs from 'node:fs';
import { hasEmployerCollectionMetadata, verifiedPublicIndex, intakeJobs, snapshotAllowed } from '../lib/public-job-inventory.ts';
const snapshot=JSON.parse(fs.readFileSync(process.env.CARVIO_RELEASE_SNAPSHOT || 'data/israel-jobs-index.json','utf8'));
const release=process.argv.includes('--release') || process.env.VERCEL_ENV==='production';
const env={platform:release?'production':process.env.VERCEL_ENV ?? process.env.CARVIO_LOCAL_PREVIEW_CONTEXT,optIn:process.env.CARVIO_REVIEW_JOB_FIXTURE};
if (!snapshotAllowed(snapshot.dataset,env) || (snapshot.dataset !== "review_fixture" && !hasEmployerCollectionMetadata(snapshot))) throw new Error('Disallowed job data provenance for this target');
const verified=verifiedPublicIndex(snapshot);const intake=intakeJobs(verified);const timestamp=Date.parse(snapshot.generatedAt);
const unavailableRows=snapshot.jobs.filter(j=>verified.unavailableBoards.includes(j.id.split(':',2).join(':'))).length;
const ageMs=Date.now()-timestamp;
const failures=[];
if(!verified.jobs.length || !verified.companyCount || !Number.isFinite(ageMs) || ageMs < -300_000) failures.push('no verified employer inventory or invalid refresh timestamp');
if(release && ageMs>172_800_000) failures.push('inventory snapshot is older than 48 hours');
const extraExcluded=snapshot.jobs.length-verified.jobs.length-unavailableRows;
if(release && extraExcluded>0) failures.push('duplicate, closed or invalid rows require reconciliation before release');
console.log(JSON.stringify({target:release?'release':'check',snapshotTime:snapshot.generatedAt,snapshotJobs:snapshot.jobs.length,verifiedJobs:verified.jobs.length,verifiedCompanies:verified.companyCount,unavailableBoards:verified.unavailableBoards.length,unavailableRows,additionalExcluded:extraExcluded,knownNew24h:intake.jobs.length,completeIntake:intake.complete,showExactIntake:intake.complete&&intake.jobs.length>0,failures}));
if(failures.length) process.exitCode=1;
