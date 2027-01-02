// US-market external search links for CAMVIO.
//
// Three rules, and every one of them is tested:
// 1. English only. A role term that is not Latin script never reaches a US link,
//    whatever a caller passes in.
// 2. US geography as each site expects it: state abbreviations, ZIP codes and a
//    radius in miles, never kilometres.
// 3. The link carries only what that site can actually accept. Where a site
//    ignores the location, the note on the link says so instead of pretending.

export type UsLocation = { city: string; state: string; stateCode: string; zip: string; display: string };

const STATE_NAMES: Record<string, string> = {
  AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado',
  CT: 'Connecticut', DE: 'Delaware', DC: 'District of Columbia', FL: 'Florida', GA: 'Georgia',
  HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky',
  LA: 'Louisiana', ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota',
  MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire',
  NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota',
  OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island',
  SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont',
  VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming',
};

const CODE_BY_NAME = Object.fromEntries(Object.entries(STATE_NAMES).map(([code, name]) => [name.toLowerCase(), code]));

/** Anything that is not Latin script is dropped before it can reach a US search link. */
export function englishOnlyTerms(terms: string[]): string[] {
  return terms
    .map(term => term.trim())
    .filter(Boolean)
    .filter(term => !/[^\u0000-\u024F]/.test(term));
}

export function usStateCode(value: string): string {
  const clean = value.trim().replace(/\./g, '');
  if (/^[A-Za-z]{2}$/.test(clean) && STATE_NAMES[clean.toUpperCase()]) return clean.toUpperCase();
  return CODE_BY_NAME[clean.toLowerCase()] || '';
}

/**
 * Reads the location forms a US job seeker actually types: "Jersey City",
 * "Jersey City, NJ", "Jersey City, New Jersey", "07302", "Newark 07102".
 */
export function usLocation(input: string): UsLocation {
  const raw = (input || '').trim().replace(/\s+/g, ' ');
  const zipMatch = raw.match(/\b(\d{5})(?:-\d{4})?\b/);
  const zip = zipMatch ? zipMatch[1] : '';
  const withoutZip = zip ? raw.replace(zipMatch![0], ' ').replace(/,\s*,/g, ',').replace(/[,\s]+$/, '').trim() : raw;
  const parts = withoutZip.split(',').map(part => part.trim()).filter(Boolean);
  const stateCode = parts.length > 1 ? usStateCode(parts[parts.length - 1]) : usStateCode(withoutZip);
  // "New Jersey" names a state, not a city. Reading it as a city is what put
  // "New Jersey, New Jersey, United States" into the LinkedIn link.
  const stateOnly = !!stateCode && parts.length === 1;
  const city = (stateOnly ? '' : stateCode && parts.length > 1 ? parts.slice(0, -1).join(', ') : parts[0] || '').trim();
  const state = stateCode ? STATE_NAMES[stateCode] : '';
  const display = [city, stateOnly ? state : stateCode].filter(Boolean).join(', ') || zip;
  return { city, state, stateCode, zip, display };
}

export type UsSearchSource = {
  id: 'indeed' | 'linkedin' | 'glassdoor' | 'google' | 'handshake';
  name: string;
  url: string;
  note: string;
};

export type UsSearchInput = {
  role: string;
  location: string;
  radiusMiles?: number;
  datePosted?: 'any' | '24h' | '7d' | '30d';
  employmentType?: '' | 'fulltime' | 'parttime' | 'internship';
  entryLevel?: boolean;
};

const indeedAge: Record<string, string> = { '24h': '1', '7d': '7', '30d': '30' };

export function usSearchSources(input: UsSearchInput): UsSearchSource[] {
  const role = englishOnlyTerms([input.role])[0] || '';
  if (!role) return [];
  const place = usLocation(input.location);
  const radius = Math.min(100, Math.max(1, Math.round(input.radiusMiles ?? 25)));
  const indeedLocation = place.zip || place.display;
  const linkedInLocation = [place.city, place.state, 'United States'].filter(Boolean).join(', ') || 'United States';

  const indeed = new URLSearchParams({ q: role, sort: 'date' });
  if (indeedLocation) indeed.set('l', indeedLocation);
  indeed.set('radius', String(radius));
  if (input.datePosted && indeedAge[input.datePosted]) indeed.set('fromage', indeedAge[input.datePosted]);
  if (input.employmentType) indeed.set('jt', input.employmentType);

  const linkedin = new URLSearchParams({ keywords: role, location: linkedInLocation, distance: String(radius), sortBy: 'DD' });
  if (input.datePosted && indeedAge[input.datePosted]) linkedin.set('f_TPR', `r${Number(indeedAge[input.datePosted]) * 86400}`);
  if (input.employmentType === 'internship') linkedin.set('f_JT', 'I');
  if (input.employmentType === 'fulltime') linkedin.set('f_JT', 'F');
  if (input.employmentType === 'parttime') linkedin.set('f_JT', 'P');
  if (input.entryLevel) linkedin.set('f_E', '2');

  // Glassdoor and Google take free-text location, so the state abbreviation travels with the city.
  const glassdoor = new URLSearchParams({ 'sc.keyword': role });
  if (place.display) glassdoor.set('locKeyword', place.display);

  const googleQuery = [role, 'jobs', place.display || 'New Jersey'].filter(Boolean).join(' ');
  // hl/gl keep Google in English and on the US index; without them a Hebrew browser
  // gets a Hebrew page for the same query (checked 2027-01-01).
  const google = new URLSearchParams({ q: googleQuery, hl: 'en', gl: 'us', ibp: 'htl;jobs' });

  const handshake = new URLSearchParams({ q: role });
  if (place.display) handshake.set('location', place.display);

  return [
    {
      id: 'indeed', name: 'Indeed',
      url: `https://www.indeed.com/jobs?${indeed.toString()}`,
      note: `Search runs on indeed.com with ${indeedLocation || 'the United States'} and a ${radius}-mile radius. Indeed controls its own filters; check the location on each posting.`,
    },
    {
      id: 'linkedin', name: 'LinkedIn',
      url: `https://www.linkedin.com/jobs/search/?${linkedin.toString()}`,
      note: `Location is sent as ${linkedInLocation} with a ${radius}-mile radius. LinkedIn applies the location of the member who is signed in, so a signed-in visitor outside the US can still see their own country: check the location chip on the results page and change it there.`,
    },
    {
      id: 'glassdoor', name: 'Glassdoor',
      url: `https://www.glassdoor.com/Job/jobs.htm?${glassdoor.toString()}`,
      note: 'Glassdoor reads the location from the page, not from a fixed geo id, and it can ask you to confirm you are a person. Confirm it shows the right area before reading results.',
    },
    {
      id: 'google', name: 'Google Jobs',
      url: `https://www.google.com/search?${google.toString()}`,
      note: 'Opens the Google Jobs panel in English with the US index. Google still uses your own location for the area chip; change it there if it guesses wrong.',
    },
    {
      id: 'handshake', name: 'Handshake',
      url: `https://app.joinhandshake.com/jobs?${handshake.toString()}`,
      note: 'Handshake only shows jobs to signed-in students at a partner campus; the link carries the role and area but needs your campus account.',
    },
  ];
}
