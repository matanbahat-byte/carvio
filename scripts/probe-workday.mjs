// Read-only probe of public Workday career sites: for each candidate, one search for "Israel" and a count of postings whose
// primary location is Israel. Slow (1.5 s between requests), stops after 3 throttles (429) in a row. No logins, no secrets.
import fs from 'node:fs';
const C = [
  ['nvidia', 'wd5', 'NVIDIAExternalCareerSite'], ['intel', 'wd1', 'External'], ['amat', 'wd1', 'External'], ['kla', 'wd1', 'Search'],
  ['salesforce', 'wd12', 'External_Career_Site'], ['qualcomm', 'wd12', 'External'], ['paypal', 'wd1', 'jobs'], ['dell', 'wd1', 'External'],
  ['micron', 'wd1', 'External'], ['marvell', 'wd1', 'MarvellCareers'], ['broadcom', 'wd1', 'External_Career'], ['motorolasolutions', 'wd5', 'Careers'],
  ['cadence', 'wd1', 'External_Careers'], ['synopsys', 'wd1', 'External'], ['mastercard', 'wd1', 'CorporateCareers'], ['adobe', 'wd5', 'external_experienced'],
  ['autodesk', 'wd1', 'Ext'], ['honeywell', 'wd5', 'Honeywell'], ['thermofisher', 'wd5', 'ThermoFisherCareers'], ['bnymellon', 'wd1', 'BNY_Mellon_Talent'],
  ['teva', 'wd3', 'Teva'], ['teva', 'wd3', 'External'], ['citi', 'wd5', '2'], ['visa', 'wd5', 'Visa_Careers'], ['ebay', 'wd5', 'apply'],
  ['capitalone', 'wd12', 'Capital_One'], ['workday', 'wd5', 'Workday'], ['ge', 'wd5', 'GE_ExternalSite'], ['wix', 'wd3', 'Wix'], ['jnj', 'wd5', 'JNJ'],
];
const lines = ['| tenant | host | site | result | total | Israel-path |', '|---|---|---|---|---|---|'];
let throttled = 0;
for (const [t, h, s] of C) {
  if (throttled >= 3) { lines.push(`| ${t} | ${h} | ${s} | skipped (throttled) | | |`); continue; }
  let row;
  try {
    const r = await fetch(`https://${t}.${h}.myworkdayjobs.com/wday/cxs/${t}/${s}/jobs`, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ appliedFacets: {}, limit: 20, offset: 0, searchText: 'Israel' }), signal: AbortSignal.timeout(15000) });
    if (r.status === 429) { throttled++; row = '429'; } else { throttled = 0; if (!r.ok) row = 'http ' + r.status; else { const j = await r.json(); const il = (j.jobPostings || []).filter(p => /^\/job\/Israel-/i.test(p.externalPath || '')).length; row = `ok | ${j.total} | ${il} of first ${(j.jobPostings || []).length}`; } }
  } catch (e) { row = 'error ' + String(e.message).slice(0, 40); }
  const parts = row.split(' | ');
  lines.push(`| ${t} | ${h} | ${s} | ${parts[0]} | ${parts[1] || ''} | ${parts[2] || ''} |`);
  console.log(lines[lines.length - 1]);
  await new Promise(r => setTimeout(r, 1500));
}
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, '## Workday probe\n' + lines.join('\n') + '\n');
