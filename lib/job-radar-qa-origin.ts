// Only a single deployment-specific preview hostname in CARVIO's Vercel team can be bound.
// An operator must separately verify that the exact deployment reads the same carvio-dev project.
// Branch aliases, production host, loopback, paths, trailing slash and other teams are refused.
export function radarQaLinkOrigin(value:string|undefined):string|null {
 return value&&/^https:\/\/carvio-[a-z0-9]{9,12}-carvio-matan\.vercel\.app$/.test(value)?value:null;
}
