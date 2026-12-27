import assert from 'node:assert/strict';
import { test } from 'node:test';
import { indexedJobSearchReturn } from '../lib/indexed-job-search-return.ts';

test('indexed detail returns to the matching public surface with bounded filters', () => {
  const original = indexedJobSearchReturn({fromSearch:'Data Analyst',fromCity:'Tel Aviv'},'he');
  assert.equal(original.returnHref,'/find?lang=he&q=Data+Analyst&city=Tel+Aviv&country=Israel');
  const find = indexedJobSearchReturn({from:'find',fromSearch:'Data Analyst',fromSince:'7d',fromPage:'8'},'en');
  assert.equal(find.returnHref,'/find?lang=en&q=Data+Analyst&since=7d&country=Israel');
  const directory = indexedJobSearchReturn({from:'directory',fromSearch:'Data Analyst',fromCity:'Tel Aviv',fromSince:'24h',fromPage:'2',fromCountry:'Israel',url:'https://example.invalid'},'en');
  assert.equal(directory.returnHref,'/israel-jobs?lang=en&q=Data+Analyst&city=Tel+Aviv&since=24h&country=Israel&page=2#index-results');
  assert.equal(indexedJobSearchReturn({from:'https://example.invalid',fromSince:'today',fromPage:'-1'},'he').returnHref,'');
  assert.equal(indexedJobSearchReturn({from:'directory',fromCity:'Haifa'},'he').returnHref,'/israel-jobs?lang=he&city=Haifa#index-results');
});
