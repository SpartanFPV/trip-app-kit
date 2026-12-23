// Official safety sources, read by the server (/api/safety) and by the build snapshot. No API keys.
// Only country names leave this code; nothing about the travelers does.
//
// Rule for every source: null means "could not be read" and the page says so with a link. An empty list means the
// source answered and has nothing. The two are never mixed up, because "we could not check" is not "all clear".

export const SOURCES = {
  advisories: "https://travel.state.gov/_res/rss/TAsTWs.xml",      // US State Department travel advisories
  ntas: "https://www.dhs.gov/ntas/1.1/alerts.xml",                 // US DHS National Terrorism Advisory System
  cdc: "https://wwwnc.cdc.gov/travel/rss/notices.xml",             // CDC travel health notices
  embassy: (code) => `https://${code}.usembassy.gov/category/alert/feed/`,           // the alerts STEP members get by email
  uk: (slug) => `https://www.gov.uk/api/content/foreign-travel-advice/${slug}`,      // UK FCDO, for its terrorism section
};
const LEVELS = { 1: "Exercise Normal Precautions", 2: "Exercise Increased Caution", 3: "Reconsider Travel", 4: "Do Not Travel" };
const MONTHS = "JanFebMarAprMayJunJulAugSepOctNovDec";
const ALERT_DAYS = 60, ALERT_MAX = 5;

const unwrap = (s) => (s || "").replace(/^\s*<!\[CDATA\[/, "").replace(/\]\]>\s*$/, "");
const NAMED = { nbsp: " ", lt: "<", gt: ">", quot: '"', apos: "'", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”", ndash: "–", mdash: "—", amp: "&" };
export function text(s) {
  return unwrap(s).replace(/<[^>]+>/g, " ")
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
    .replace(/&([a-z]+);/gi, (m, n) => NAMED[n.toLowerCase()] ?? m)
    .replace(/\s+/g, " ").replace(/\s+([.,;:])/g, "$1").trim();
}
function tag(item, name) {
  const m = item.match(new RegExp("<" + name + "(?:\\s[^>]*)?>([\\s\\S]*?)</" + name + ">"));
  return m ? m[1] : "";
}
const items = (xml) => String(xml).split(/<item[\s>]/).slice(1);
function isoDay(s) {
  const d = text(s).match(/(\d{1,2})\s+([A-Z][a-z]{2})\s+(\d{4})/), mon = d ? MONTHS.indexOf(d[2]) / 3 + 1 : 0;
  return d && mon >= 1 ? `${d[3]}-${String(mon).padStart(2, "0")}-${d[1].padStart(2, "0")}` : null;
}
const https = (s) => { const u = text(s); return /^https:\/\//.test(u) ? u : null; };

// -> { "Portugal": { level, label, reasons, summary, date, link } } for the wanted names; a missing country is left out.
// Throws if the feed has no items, so a challenge page is never read as "no advisory".
export function parseAdvisories(xml, wanted) {
  const list = items(xml);
  if (!list.length) throw new Error("advisories: feed has no items");
  const out = {};
  for (const raw of list) {
    const m = text(tag(raw, "title")).match(/^(.+?)(?:\s+Travel Advisory)?\s+-\s+Level\s+([1-4])\b/i);
    if (!m || !wanted.includes(m[1].trim())) continue;
    if (out[m[1].trim()]?.level >= +m[2]) continue; // a name listed twice: keep the higher level
    const level = +m[2], html = unwrap(tag(raw, "description")).replace(/<h\d[^>]*>[\s\S]*?<\/h\d>/gi, " ")
      .replace(/(<p[^>]*>\s*(?:<span[^>]*>\s*)*)<(b|strong)>[^<]{1,60}<\/\2>(\s*(?:<br\s*\/?>|<\/span>|<\/p>))/gi, "$1$3"); // a bold line on its own is a heading too
    const prose = text(html.replace(/<ul[^>]*>[\s\S]*?<\/ul>/gi, " ").replace(/<\/p>/gi, " "));
    const sentences = prose.split(/(?<=[.:])\s+/).filter((s) => s && !/:$/.test(s));
    const filler = /^(Review our|Read the|See the) /i; // links to page sections that are not shown here
    // Some countries (Portugal, for one) keep the substance in a bullet list after one opening line.
    if (prose.length < 120) for (const li of html.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi)) sentences.push(...text(li[1]).split(/(?<=\.)\s+/));
    let summary = "";
    for (const s of sentences) { if (filler.test(s)) continue; if (summary && (summary + " " + s).length > 340) break; summary = (summary + " " + s).trim(); }
    const due = prose.match(/due to (.+?)\s*\./i);
    out[m[1].trim()] = { level, label: LEVELS[level], reasons: due ? due[1].trim() : "", summary, date: isoDay(tag(raw, "pubDate")), link: https(tag(raw, "link")) };
  }
  return out;
}
export function advisoryNames(xml) {
  return items(xml).map((raw) => text(tag(raw, "title")).match(/^(.+?)(?:\s+Travel Advisory)?\s+-\s+Level\s+[1-4]\b/i)?.[1].trim()).filter(Boolean);
}

// Embassy alerts from the last 60 days, newest first: [{ title, date, link }].
export function parseEmbassy(xml, now) {
  if (!/<rss[\s>]/.test(xml)) throw new Error("embassy: not a feed");
  const since = new Date(now - ALERT_DAYS * 864e5).toISOString().slice(0, 10);
  return items(xml).map((raw) => ({ title: text(tag(raw, "title")), date: isoDay(tag(raw, "pubDate")), link: https(tag(raw, "link")) }))
    .filter((a) => a.title && a.date && a.date >= since).sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, ALERT_MAX);
}

// The terrorism section of the UK Foreign Office page: { lines: [...], updated, link }.
export function parseUk(json, slug) {
  const part = (json.details?.parts || []).find((p) => p.slug === "safety-and-security");
  const body = Array.isArray(part?.body) ? part.body.find((b) => /html/.test(b.content_type))?.content : part?.body;
  const sec = body && body.match(/<h2[^>]*id="terrorism"[^>]*>[\s\S]*?(?=<h2|$)/i);
  if (!sec) throw new Error("uk: no terrorism section");
  // Prefer the country's own paragraphs ("Terrorism in Portugal") to the text repeated for every country.
  const own = sec[0].match(/<h3[^>]*>\s*(?:Terrorism|Terrorist)[^<]*<\/h3>([\s\S]*)$/i);
  const from = (h) => [...h.matchAll(/<(?:p|li)[^>]*>([\s\S]*?)<\/(?:p|li)>/gi)].map((m) => text(m[1])).filter(Boolean);
  const lines = (own && from(own[1]).length ? from(own[1]) : from(sec[0])).slice(0, 4);
  if (!lines.length) throw new Error("uk: empty terrorism section");
  return { lines, updated: (json.public_updated_at || "").slice(0, 10) || null, link: `https://www.gov.uk/foreign-travel-advice/${slug}/safety-and-security` };
}

// Current US domestic terrorism alerts: [{ title, link }]. The usual answer is an empty list.
export function parseNtas(xml) {
  if (!/<alerts[\s>/]/.test(xml)) throw new Error("ntas: not the alerts feed");
  return [...String(xml).matchAll(/<alert\s([^>]*)>([\s\S]*?)<\/alert>/g)].map((m) => {
    const link = m[1].match(/(?:link|href)="(https:[^"]+)"/), type = m[1].match(/type="([^"]+)"/);
    return { title: (text(tag(m[2], "summary")) || (type ? type[1] : "") || "National terrorism advisory in effect").slice(0, 400), link: link ? link[1] : "https://www.dhs.gov/ntas" };
  });
}

export function parseCdc(xml) {
  const list = items(xml);
  if (!list.length) throw new Error("cdc: feed has no items");
  return list.map((raw) => ({ title: text(tag(raw, "title")), summary: text(tag(raw, "description")), date: isoDay(tag(raw, "pubDate")), link: https(tag(raw, "link")) })).filter((n) => /^Level [1-4]/.test(n.title));
}
const word = (name) => new RegExp("(^|[^\\p{L}])" + name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "($|[^\\p{L}])", "u");

// countries: [{ name, advisory, embassyCode, ukSlug }]. advisory, embassyCode and ukSlug may be null (for example at home).
// -> { updated, partial, countries: { name: { advisory, alerts, uk, health } }, ntas }
// A source set to null in the trip file comes back undefined (not asked); a failed one comes back null.
export async function getSafety(countries, fetchFn, now = Date.now()) {
  const read = async (url, as) => {
    const res = await fetchFn(url, { signal: AbortSignal.timeout(9000), headers: { "User-Agent": "Mozilla/5.0 (compatible; trip-page advisory reader)" } });
    if (!res.ok) throw new Error(url + " answered " + res.status);
    return res[as]();
  };
  let failed = 0, asked = 0;
  const quiet = (p) => { asked++; return p.catch(() => { failed++; return null; }); };
  const wanted = countries.map((c) => c.advisory).filter(Boolean);
  const [adv, ntas, cdc, per] = await Promise.all([
    wanted.length ? quiet(read(SOURCES.advisories, "text").then((x) => parseAdvisories(x, wanted))) : undefined,
    quiet(read(SOURCES.ntas, "text").then(parseNtas)),
    quiet(read(SOURCES.cdc, "text").then(parseCdc)),
    Promise.all(countries.map((c) => Promise.all([
      c.embassyCode ? quiet(read(SOURCES.embassy(c.embassyCode), "text").then((x) => parseEmbassy(x, now))) : undefined,
      c.ukSlug ? quiet(read(SOURCES.uk(c.ukSlug), "json").then((j) => parseUk(j, c.ukSlug))) : undefined,
    ]))),
  ]);
  if (failed === asked) throw new Error("safety: no source answered");
  const out = {};
  countries.forEach((c, i) => {
    const a = c.advisory ? (adv && adv[c.advisory]) || null : undefined;
    if (c.advisory && adv && !a) failed++; // the feed answered but this country is not in it
    out[c.name] = { advisory: a, alerts: per[i][0], uk: per[i][1], health: cdc && cdc.filter((n) => word(c.advisory || c.name).test(n.title)) };
  });
  return { updated: new Date(now).toISOString(), partial: failed > 0, countries: out, ntas };
}
