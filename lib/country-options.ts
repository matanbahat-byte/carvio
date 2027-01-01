const countryNamesEn = new Intl.DisplayNames(["en"], { type: "region" });
const countryNamesHe = new Intl.DisplayNames(["he"], { type: "region" });
const countryRegions = "AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW".split(" ").map(code => ({ code, name: countryNamesEn.of(code) || code }));
export const countryOptions = countryRegions.map(region => region.name).sort((a,b) => a === b ? 0 : a === "Israel" ? -1 : b === "Israel" ? 1 : a.localeCompare(b, "en"));
/** The English country name for an ISO code, so a visitor's network country can prefill a picker. */
export function countryFromCode(code: string) {
  const region = countryRegions.find(item => item.code === code.trim().toUpperCase());
  return region ? region.name : "";
}

/** A country name the way the reader sees it, without the flag prefix. */
function countryName(country: string, language: string) {
  const region = countryRegions.find(item => item.name === country);
  return language === "he" && region ? countryNamesHe.of(region.code) || country : country;
}

/** The picker order follows the label the reader actually sees, so the Hebrew list reads in Hebrew
 *  alphabetical order instead of looking shuffled by English names. Israel stays pinned first. */
export function countryOptionsFor(language: string) {
  const locale = language === "he" ? "he" : "en";
  return [...countryOptions].sort((a, b) =>
    a === b ? 0 : a === "Israel" ? -1 : b === "Israel" ? 1 : countryName(a, language).localeCompare(countryName(b, language), locale));
}

export function countryLabel(country: string, language: string) { const region = countryRegions.find(item => item.name === country); const name = language === "he" && region ? countryNamesHe.of(region.code) || country : country; const flag = region ? String.fromCodePoint(...Array.from(region.code, letter => 0x1F1E6 + letter.charCodeAt(0) - 65)) : ""; return flag ? `${flag} ${name}` : name; }

export function analyticsCountryCode(name: string) {
  const value = name.trim().toUpperCase();
  return countryRegions.find(region => region.code === value || region.name.toUpperCase() === value || countryNamesHe.of(region.code)?.toUpperCase() === value)?.code ?? null;
}
