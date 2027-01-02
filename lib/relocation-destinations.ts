// Relocation pilot: the destinations the brief names, and the external search each one
// opens. Nothing here invents inventory: a destination only carries the links a visitor
// can use today, and the eligibility filters stay closed until a listing carries evidence.
import { indeedDomainFor } from './job-search.ts';
export type Destination = {
  id: string;
  he: string;
  en: string;
  country: string; // provider country name used by the external sites
  cities: string[];
};

export const RELOCATION_DESTINATIONS: Destination[] = [
  { id: 'madrid', he: 'מדריד', en: 'Madrid', country: 'Spain', cities: ['Madrid'] },
  { id: 'barcelona', he: 'ברצלונה', en: 'Barcelona', country: 'Spain', cities: ['Barcelona'] },
  { id: 'lisbon', he: 'ליסבון', en: 'Lisbon', country: 'Portugal', cities: ['Lisbon'] },
  { id: 'porto', he: 'פורטו', en: 'Porto', country: 'Portugal', cities: ['Porto'] },
  { id: 'amsterdam', he: 'אמסטרדם', en: 'Amsterdam', country: 'Netherlands', cities: ['Amsterdam'] },
  { id: 'london', he: 'לונדון', en: 'London', country: 'United Kingdom', cities: ['London'] },
  { id: 'berlin', he: 'ברלין', en: 'Berlin', country: 'Germany', cities: ['Berlin'] },
  { id: 'dublin', he: 'דבלין', en: 'Dublin', country: 'Ireland', cities: ['Dublin'] },
  { id: 'limassol', he: 'לימסול', en: 'Limassol', country: 'Cyprus', cities: ['Limassol'] },
  { id: 'new-york', he: 'ניו יורק', en: 'New York', country: 'United States', cities: ['New York'] },
  { id: 'new-jersey', he: 'ניו ג׳רזי', en: 'New Jersey', country: 'United States', cities: ['New Jersey'] },
  { id: 'san-francisco', he: 'סן פרנסיסקו', en: 'San Francisco', country: 'United States', cities: ['San Francisco'] },
];

export const destinationById = (id: string) => RELOCATION_DESTINATIONS.find(d => d.id === id) || null;

/**
 * The external searches a visitor gets for a destination. These are searches on other
 * sites, not postings CARVIO holds, and the page says so.
 */
export function destinationSearches(role: string, destination: Destination) {
  const q = role.trim();
  const city = destination.cities[0];
  const place = `${city}, ${destination.country}`;
  // LinkedIn's AI-powered search ignores the location parameter and applies the signed-in member's own
  // location, but it reads the query text: naming the destination there is what makes a Lisbon search
  // return Lisbon jobs (verified 2 Jan 2027 - location-only returned Israel, place-in-keywords returned Lisboa).
  const linkedin = new URL('https://www.linkedin.com/jobs/search/');
  linkedin.searchParams.set('keywords', `${q} ${city} ${destination.country}`);
  linkedin.searchParams.set('location', place);
  linkedin.searchParams.set('sortBy', 'DD');
  // Indeed keeps the location only on the country's own site. www.indeed.com answers a Lisbon location
  // with US jobs and labels them with the country you typed (verified the same day), so a destination
  // whose country has no regional site gets no Indeed link at all rather than a US page.
  const indeedDomain = indeedDomainFor(destination.country);
  const indeed = new URL(`https://${indeedDomain}/jobs`);
  indeed.searchParams.set('q', q);
  indeed.searchParams.set('l', place);
  // Glassdoor is deliberately absent: with the parameters we can build it answers a Lisbon search with
  // "jobs in United States" and US results, in both the location and the keyword form. Rather than ship a
  // link that points somewhere else, the page offers the two sites that honour the destination.
  return [
    { id: 'linkedin', name: 'LinkedIn', url: linkedin.toString() },
    ...(indeedDomain ? [{ id: 'indeed', name: 'Indeed', url: indeed.toString() }] : []),
  ];
}

/** The evidence categories from the brief, in the order a listing must be read against them. */
export const EVIDENCE_CATEGORIES = [
  { id: 1, he: 'רילוקיישן מוצע במפורש', en: 'Relocation explicitly offered' },
  { id: 2, he: 'חסות ויזה מוצעת במפורש', en: 'Visa sponsorship explicitly offered' },
  { id: 3, he: 'נדרשת או מועדפת עברית', en: 'Hebrew required or preferred' },
  { id: 4, he: 'נדרשת הרשאת עבודה קיימת', en: 'Existing work authorisation required' },
  { id: 5, he: 'עבודה מרחוק מישראל מותרת במפורש', en: 'Remote from Israel explicitly allowed' },
  { id: 6, he: 'זכאות לא ידועה', en: 'Eligibility unknown' },
  { id: 7, he: 'חסות ויזה אינה זמינה במפורש', en: 'Sponsorship explicitly unavailable' },
];
