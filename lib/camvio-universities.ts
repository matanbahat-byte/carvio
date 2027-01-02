// The five pilot campuses. Each page is a marketing surface, not a partnership:
// the disclosure line on every page says CAMVIO is not affiliated with or
// endorsed by the university, and no logo is used.
export type CamvioUniversity = {
  slug: string;
  name: string;
  short: string;
  area: string;
  region: string;
  majors: string[];
};

export const CAMVIO_UNIVERSITIES: CamvioUniversity[] = [
  {
    slug: 'nyu',
    name: 'New York University',
    short: 'NYU',
    area: 'NYC',
    region: 'Manhattan, New York',
    majors: ['business-administration', 'computer-science', 'economics', 'finance', 'marketing', 'communications'],
  },
  {
    slug: 'columbia',
    name: 'Columbia University',
    short: 'Columbia',
    area: 'NYC',
    region: 'Manhattan, New York',
    majors: ['computer-science', 'economics', 'finance', 'engineering', 'public-policy', 'biology'],
  },
  {
    slug: 'rutgers',
    name: 'Rutgers University',
    short: 'Rutgers',
    area: 'NJ',
    region: 'New Brunswick and Piscataway, New Jersey',
    majors: ['engineering', 'computer-science', 'business-administration', 'biology', 'statistics', 'psychology'],
  },
  {
    slug: 'baruch',
    name: 'Baruch College',
    short: 'Baruch',
    area: 'NYC',
    region: 'Manhattan, New York',
    majors: ['finance', 'accounting', 'marketing', 'business-administration', 'data-science'],
  },
  {
    slug: 'fordham',
    name: 'Fordham University',
    short: 'Fordham',
    area: 'NYC',
    region: 'The Bronx and Manhattan, New York',
    majors: ['psychology', 'business-administration', 'communications', 'finance', 'social-sciences'],
  },
];

export function camvioUniversity(slug: string): CamvioUniversity | undefined {
  return CAMVIO_UNIVERSITIES.find(u => u.slug === slug);
}
