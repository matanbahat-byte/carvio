import test from 'node:test';
import assert from 'node:assert/strict';
import { englishOnlyTerms, usLocation, usSearchSources, usStateCode } from '../lib/camvio-market.ts';

const HEBREW = /[\u0590-\u05FF]/;

test('US locations are read the way people type them', () => {
  assert.deepEqual(usLocation('Jersey City, NJ'), { city: 'Jersey City', state: 'New Jersey', stateCode: 'NJ', zip: '', display: 'Jersey City, NJ' });
  assert.deepEqual(usLocation('Jersey City, New Jersey'), { city: 'Jersey City', state: 'New Jersey', stateCode: 'NJ', zip: '', display: 'Jersey City, NJ' });
  assert.deepEqual(usLocation('Newark 07102'), { city: 'Newark', state: '', stateCode: '', zip: '07102', display: 'Newark' });
  assert.deepEqual(usLocation('07302'), { city: '', state: '', stateCode: '', zip: '07302', display: '07302' });
  assert.deepEqual(usLocation('New Brunswick, NJ 08901'), { city: 'New Brunswick', state: 'New Jersey', stateCode: 'NJ', zip: '08901', display: 'New Brunswick, NJ' });
  // A state on its own is a state, not a city: "New Jersey, New Jersey" must never appear.
  assert.deepEqual(usLocation('New Jersey'), { city: '', state: 'New Jersey', stateCode: 'NJ', zip: '', display: 'New Jersey' });
  assert.deepEqual(usLocation('NY'), { city: '', state: 'New York', stateCode: 'NY', zip: '', display: 'New York' });
  assert.equal(usStateCode('nj'), 'NJ');
  assert.equal(usStateCode('New York'), 'NY');
  assert.equal(usStateCode('ZZ'), '');
});

test('a Hebrew role term can never reach a US search link', () => {
  assert.deepEqual(englishOnlyTerms(['Data Analyst', 'אנליסט נתונים', 'QA Engineer']), ['Data Analyst', 'QA Engineer']);
  assert.deepEqual(usSearchSources({ role: 'אנליסט נתונים', location: 'Jersey City, NJ' }), []);
  assert.deepEqual(usSearchSources({ role: '', location: 'Newark, NJ' }), []);
});

test('every US source is an English link with the US location and miles', () => {
  const sources = usSearchSources({ role: 'Data Analyst', location: 'Jersey City, NJ', radiusMiles: 25, datePosted: '7d', entryLevel: true });
  assert.deepEqual(sources.map(s => s.id), ['indeed', 'linkedin', 'glassdoor', 'google', 'handshake']);
  for (const source of sources) {
    const url = decodeURIComponent(source.url);
    assert.ok(source.url.startsWith('https://'), source.id);
    assert.equal(HEBREW.test(url), false, `${source.id} URL carries Hebrew`);
    assert.equal(HEBREW.test(source.note), false, `${source.id} note carries Hebrew`);
  }

  const byId = Object.fromEntries(sources.map(s => [s.id, new URL(s.url)]));
  assert.equal(byId.indeed.host, 'www.indeed.com');
  assert.equal(byId.indeed.searchParams.get('q'), 'Data Analyst');
  assert.equal(byId.indeed.searchParams.get('l'), 'Jersey City, NJ');
  assert.equal(byId.indeed.searchParams.get('radius'), '25');
  assert.equal(byId.indeed.searchParams.get('fromage'), '7');

  assert.equal(byId.linkedin.searchParams.get('location'), 'Jersey City, New Jersey, United States');
  assert.equal(byId.linkedin.searchParams.get('distance'), '25');
  assert.equal(byId.linkedin.searchParams.get('f_E'), '2');

  // Google needs hl/gl or a Hebrew browser gets a Hebrew page for the same query.
  assert.equal(byId.google.searchParams.get('hl'), 'en');
  assert.equal(byId.google.searchParams.get('gl'), 'us');
  assert.equal(byId.google.searchParams.get('ibp'), 'htl;jobs');

  assert.equal(byId.glassdoor.searchParams.get('locKeyword'), 'Jersey City, NJ');
  assert.equal(byId.handshake.searchParams.get('location'), 'Jersey City, NJ');
});

test('a ZIP is sent to Indeed and a city with a state to the rest', () => {
  const sources = usSearchSources({ role: 'Financial Analyst', location: '07302' });
  const indeed = new URL(sources.find(s => s.id === 'indeed').url);
  const linkedin = new URL(sources.find(s => s.id === 'linkedin').url);
  assert.equal(indeed.searchParams.get('l'), '07302');
  assert.equal(linkedin.searchParams.get('location'), 'United States');
  assert.equal(indeed.searchParams.get('radius'), '25', 'default radius is in miles');
});

test('the radius stays in miles and inside a sane range', () => {
  const tiny = new URL(usSearchSources({ role: 'Data Analyst', location: 'Newark, NJ', radiusMiles: 0 }).find(s => s.id === 'indeed').url);
  const huge = new URL(usSearchSources({ role: 'Data Analyst', location: 'Newark, NJ', radiusMiles: 500 }).find(s => s.id === 'indeed').url);
  assert.equal(tiny.searchParams.get('radius'), '1');
  assert.equal(huge.searchParams.get('radius'), '100');
});

test('the LinkedIn note warns that a signed-in member location wins', () => {
  const linkedin = usSearchSources({ role: 'Data Analyst', location: 'Newark, NJ' }).find(s => s.id === 'linkedin');
  assert.match(linkedin.note, /signed in/);
  assert.match(linkedin.note, /location/i);
});

test('the New Jersey links never repeat the state', () => {
  for (const area of ['New Jersey', 'NJ', 'New York, NY', 'Newark, NJ']) {
    for (const source of usSearchSources({ role: 'Marketing Intern', location: area })) {
      const decoded = decodeURIComponent(source.url);
      assert.doesNotMatch(decoded, /New Jersey, New Jersey|New York, New York, New York/i, `${source.id} for ${area}`);
    }
  }
  const linkedin = usSearchSources({ role: 'Marketing Intern', location: 'New Jersey' }).find(s => s.id === 'linkedin');
  assert.equal(new URL(linkedin.url).searchParams.get('location'), 'New Jersey, United States');
  const nyc = usSearchSources({ role: 'Marketing Intern', location: 'New York, NY' }).find(s => s.id === 'linkedin');
  assert.equal(new URL(nyc.url).searchParams.get('location'), 'New York, New York, United States');
});
