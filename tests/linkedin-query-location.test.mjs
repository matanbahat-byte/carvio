import test from 'node:test';
import assert from 'node:assert/strict';
import { emptySearchProfile, jobSearchSources } from '../lib/job-search.ts';

const search = (country, location, role = 'HRBP') => {
  const profile = { ...emptySearchProfile, role, filterRole: role, country, location };
  return jobSearchSources(profile, 'en').find(source => source.id === 'linkedin');
};

test('a search aimed abroad names the destination inside the LinkedIn keywords', () => {
  const denmark = search('Denmark', 'Copenhagen');
  const keywords = new URL(denmark.url).searchParams.get('keywords');
  assert.match(keywords, /Copenhagen, Denmark/);
  assert.ok(!/Denmark Denmark/.test(keywords), 'the country must not be said twice');
  // the location parameter stays, for when classic search is the one answering
  assert.equal(new URL(denmark.url).searchParams.get('location'), 'Copenhagen, Denmark');
  const jersey = search('United States', 'New Jersey', 'Software Engineer');
  assert.match(new URL(jersey.url).searchParams.get('keywords'), /New Jersey, United States/);
});

test('an Israeli search keeps its keywords free of the city, because the member location is the market', () => {
  const israel = search('Israel', 'Tel Aviv', 'מנהל תפעול');
  const keywords = new URL(israel.url).searchParams.get('keywords');
  assert.ok(!keywords.includes('Tel Aviv'), `keywords must not carry the city: ${keywords}`);
  assert.equal(new URL(israel.url).searchParams.get('location'), 'Tel Aviv, Israel');
});

test('the LinkedIn description tells the reader the place is in the search text', () => {
  const denmark = search('Denmark', 'Copenhagen');
  assert.match(denmark.description, /written into the search text/);
});
