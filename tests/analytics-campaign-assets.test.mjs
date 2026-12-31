import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { APPROVED_ANALYTICS_CAMPAIGNS, allowlistedCampaign } from '../lib/analytics-campaigns.ts';
import { classifyAcquisition } from '../lib/acquisition-attribution.ts';

const migration = readFileSync(new URL('../supabase/migrations/20261229220000_analytics_campaign_assets.sql', import.meta.url), 'utf8');

function labelRows() {
  const rows = [];
  for (const line of migration.split('\n')) {
    const match = line.match(/\(\s*(\d+),\s*'([^']*)',\s*'([^']*)',\s*'([^']*)',\s*'([^']*)'\s*\)/);
    if (match) rows.push({ key: Number(match[1]), tuple: [match[2], match[3], match[4], match[5]] });
  }
  return rows;
}

test('every label row points at the same tag set the app approves for that campaign key', () => {
  const rows = labelRows();
  assert.equal(rows.length, 20, 'expected 20 new asset labels');
  for (const row of rows) {
    assert.deepEqual(APPROVED_ANALYTICS_CAMPAIGNS[row.key - 1], row.tuple, `campaign key ${row.key} is out of step with the app allowlist`);
  }
});

test('the asset tags resolve to a campaign key, and an unlisted asset still does not', () => {
  const youtube = allowlistedCampaign('?utm_source=youtube&utm_medium=organic_social&utm_campaign=carvio_p0&utm_content=short_03');
  assert.deepEqual(youtube, { source: 'youtube', medium: 'organic_social', campaign: 'carvio_p0', content: 'short_03' });
  assert.equal(APPROVED_ANALYTICS_CAMPAIGNS.indexOf(APPROVED_ANALYTICS_CAMPAIGNS.find(tag => tag[0] === 'youtube' && tag[3] === 'short_03')) + 1, 15);
  assert.equal(allowlistedCampaign('?utm_source=youtube&utm_medium=organic_social&utm_campaign=carvio_p0&utm_content=short_99'), null);
  assert.equal(allowlistedCampaign('?utm_source=youtube&utm_medium=organic_social&utm_campaign=carvio_p0&utm_content=<script>'), null);
  assert.equal(allowlistedCampaign('?utm_source=community&utm_medium=referral&utm_campaign=carvio_p0&utm_content=hr_02').source, 'community');
  assert.equal(allowlistedCampaign('?utm_source=email&utm_medium=email&utm_campaign=carvio_p0&utm_content=outreach_01').content, 'outreach_01');
});

test('a tagged YouTube visit is attributed to youtube, not to referral', () => {
  const tagged = classifyAcquisition({ search: '?utm_source=youtube&utm_medium=organic_social&utm_campaign=carvio_p0&utm_content=video_01', pathname: '/', origin: 'https://carviojobs.com' });
  assert.equal(tagged.source, 'youtube');
  assert.equal(tagged.confidence, 'tagged');
  const referred = classifyAcquisition({ referrer: 'https://www.youtube.com/watch?v=abc', pathname: '/', origin: 'https://carviojobs.com' });
  assert.equal(referred.source, 'youtube');
  const short = classifyAcquisition({ referrer: 'https://youtu.be/abc', pathname: '/', origin: 'https://carviojobs.com' });
  assert.equal(short.source, 'youtube');
});

test('the existing twelve tag sets are untouched', () => {
  assert.deepEqual(APPROVED_ANALYTICS_CAMPAIGNS.slice(0, 12), [
    ['linkedin', 'organic_social', 'carvio_p0', 'comment'],
    ['linkedin', 'organic_social', 'carvio_p0', 'post'],
    ['whatsapp', 'messaging', 'carvio_p0', 'channel'],
    ['whatsapp', 'messaging', 'carvio_p0', 'group'],
    ['facebook', 'organic_social', 'carvio_p0', ''],
    ['instagram', 'organic_social', 'carvio_p0', ''],
    ['email', 'email', 'carvio_p0', ''],
    ['linkedin', 'organic_social', 'job_search_reset', 'launch'],
    ['facebook', 'organic_social', 'job_search_reset', 'launch'],
    ['community', 'referral', 'job_search_reset', 'partner'],
    ['linkedin', 'company_page', 'profile', ''],
    ['linkedin', 'organic_social', '7min_reset', 'carousel'],
  ]);
});

test('each LinkedIn comment has its own label, and an unlisted number is rejected', () => {
  const first = allowlistedCampaign('?utm_source=linkedin&utm_medium=organic_social&utm_campaign=carvio_p0&utm_content=comment_01');
  const second = allowlistedCampaign('?utm_source=linkedin&utm_medium=organic_social&utm_campaign=carvio_p0&utm_content=comment_02');
  assert.equal(first?.content, 'comment_01');
  assert.equal(second?.content, 'comment_02');
  assert.notEqual(first?.content, second?.content);
  assert.equal(allowlistedCampaign('?utm_source=linkedin&utm_medium=organic_social&utm_campaign=carvio_p0&utm_content=comment')?.content, 'comment');
  assert.equal(allowlistedCampaign('?utm_source=linkedin&utm_medium=organic_social&utm_campaign=carvio_p0&utm_content=comment_99'), null);
  assert.equal(allowlistedCampaign('?utm_source=linkedin&utm_medium=organic_social&utm_campaign=carvio_p0&utm_content=comment_free_text'), null);
});
