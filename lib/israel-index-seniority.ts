// Explicit title evidence only. This is private to the Israel public index;
// source discovery, saved searches and Job Radar keep their existing logic.
const normalize = (s: string) => s.normalize('NFKC').toLowerCase().replace(/['’׳]/g, '').replace(/[^\p{L}\p{N}+#]+/gu, ' ').trim();
const junior = /\b(?:junior|jr|new (?:college )?grad(?:uate)?|graduate engineer|entry level)\b|(?:^| )(?:גוניור|בוגר(?:ת)? טרי(?:יה)?)(?= |$)/u;
const juniorQuery = /^(?:junior|jr|new (?:college )?grad(?:uate)?|entry level|גוניור)(?: |$)|(?:^| )(?:junior|jr|new (?:college )?grad(?:uate)?|entry level|גוניור)$/u;
const senior = /\b(?:senior|sr|staff|principal|lead|director|head of|vp|chief)\b|(?:^| )(?:בכיר(?:ה)?|ראש צוות|מוביל(?:ה)?)(?= |$)/u;
const student = /\bstudents?\b|(?:^| )(?:סטודנט|סטודנטית|סטודנטים|סטודנטיות)(?= |$)/u;
const sameSoftwareRole = /^(?:software (?:engineer|developer|development engineer)|מהנדס(?:ת)? תוכנה|מפתח(?:ת)? תוכנה)$/u;
const softwareTitle = /\b(?:software (?:engineer(?:ing)?|developer|development engineer)|(?:backend|front ?end|full ?stack|react|c#) developer)\b|(?:^| )(?:מהנדס(?:ת)? תוכנה|מפתח(?:ת)? תוכנה)(?= |$)/u;

export function explicitIndexIntent(query: string): { role: string; match: (title: string) => 0 | 1 | 2 | null } | null {
  const q = normalize(query);
  if (q === 'entry level') return null; // A broad entry-level browse is outside this change.
  if (/^(?:students?|סטודנט|סטודנטית|סטודנטים|סטודנטיות)$/u.test(q)) {
    return { role: '', match: title => student.test(normalize(title)) ? 1 : 0 };
  }
  if (!juniorQuery.test(q)) return null;
  const role = q.replace(juniorQuery, '').trim();
  const software = sameSoftwareRole.test(role);
  return { role, match: title => {
    const value = normalize(title);
    if (!junior.test(value) || senior.test(value)) return 0;
    if (!role) return 1;
    if (software && softwareTitle.test(value)) return 1;
    // A positive level plus the normal title check, never a generic level-only match.
    return null;
  } };
}
