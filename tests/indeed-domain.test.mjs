import test from 'node:test';
import assert from 'node:assert/strict';
import { emptySearchProfile, indeedDomainFor, jobSearchSources, companyJobSearchRoute } from '../lib/job-search.ts';

const profile = (country, location = '', radius = '') => ({ ...emptySearchProfile, role: 'Product Manager', filterRole: 'Product Manager', country, location, radius });

test('a country with its own Indeed site gets that site, never www', () => {
  assert.equal(indeedDomainFor('Austria'), 'at.indeed.com');
  assert.equal(indeedDomainFor('Denmark'), 'dk.indeed.com');
  assert.equal(indeedDomainFor('United Kingdom'), 'uk.indeed.com');
  assert.equal(indeedDomainFor('Israel'), 'il.indeed.com');
  assert.equal(indeedDomainFor('United States'), 'www.indeed.com');
});

test('a country with no regional Indeed site gets no Indeed link instead of a US page', () => {
  assert.equal(indeedDomainFor('Cyprus'), '');
  assert.equal(indeedDomainFor('Bulgaria'), '');
  const cyprus = jobSearchSources(profile('Cyprus'), 'en');
  assert.equal(cyprus.some(source => source.id === 'indeed'), false);
  assert.ok(cyprus.some(source => source.id === 'linkedin'));
  assert.ok(cyprus.some(source => source.id === 'google'));
});

test('the Austria link points at at.indeed.com with the country as the location', () => {
  const austria = jobSearchSources(profile('Austria'), 'en').find(source => source.id === 'indeed');
  const url = new URL(austria.url);
  assert.equal(url.hostname, 'at.indeed.com');
  assert.equal(url.searchParams.get('l'), 'Austria');
  assert.equal(url.searchParams.has('radius'), false, 'an empty radius must not be sent at all');
  const withRadius = jobSearchSources(profile('Austria', '', '25'), 'en').find(source => source.id === 'indeed');
  assert.equal(new URL(withRadius.url).searchParams.get('radius'), '25', 'a real radius still travels');
});

test('the employer route skips Indeed for a country without a regional site', () => {
  const route = companyJobSearchRoute(profile('Cyprus'), 'Example', 0);
  assert.ok(!route.url.includes('indeed.com'), route.url);
});
