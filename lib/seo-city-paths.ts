// City page paths and definitions only. Kept free of index imports so the SEO HTML test,
// which runs with Node's type stripping, can load it without pulling the whole data layer.
export type CitySlug = 'tel-aviv';

export type CityDefinition = { he: string; en: string; match: RegExp };

export const SEO_CITIES: Record<CitySlug, CityDefinition> = {
  'tel-aviv': { he: 'תל אביב', en: 'Tel Aviv', match: /tel[ -]?aviv|תל[ -]?אביב/i },
};

export type CityPage = { slug: string; city: CitySlug };

// Two pages only, each picked on measured demand and inventory depth.
export const SEO_CITY_PAGES: readonly CityPage[] = [
  { slug: 'product-manager', city: 'tel-aviv' },
  { slug: 'software-engineer', city: 'tel-aviv' },
];

export const cityPageByPath = (slug: string, city: string): CityPage | null =>
  SEO_CITY_PAGES.find(page => page.slug === slug && page.city === city) ?? null;

export const cityPagePath = (page: CityPage) => `/israel-jobs/${page.slug}/${page.city}`;

export const cityPagesForSlug = (slug: string) => SEO_CITY_PAGES.filter(page => page.slug === slug);

export const otherCityPages = (slug: string) => SEO_CITY_PAGES.filter(page => page.slug !== slug);
