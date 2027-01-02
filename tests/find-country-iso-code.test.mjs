import test from 'node:test';
import assert from 'node:assert/strict';
import { providerCountry, jobSearchSources, emptySearchProfile } from '../lib/job-search.ts';

test('an ISO country code in the URL resolves to the same market as its name', () => {
  assert.equal(providerCountry('IL'), 'Israel');
  assert.equal(providerCountry('il'), 'Israel');
  assert.equal(providerCountry('US'), 'United States');
  assert.equal(providerCountry('NL'), 'Netherlands');
  assert.equal(providerCountry('GB'), 'United Kingdom');
  assert.equal(providerCountry(' ישראל '), 'Israel');
  assert.equal(providerCountry('Nowhere'), 'Nowhere');
});

test('a country=IL search routes like Israel, including the local Indeed and the Hebrew terms', () => {
  const profile = { ...emptySearchProfile, role: 'Software Engineer', filterRole: 'Software Engineer', country: providerCountry('IL'), location: 'Tel Aviv', alternativeRoles: 'מפתח תוכנה' };
  const routes = jobSearchSources(profile, 'he');
  const indeed = new URL(routes.find(r => r.id === 'indeed').url);
  const linkedin = routes.find(r => r.id === 'linkedin');
  assert.equal(indeed.hostname, 'il.indeed.com');
  assert.match(linkedin.query, /מפתח תוכנה/);
});
