export const ordinal = (n) => {
  const v = n % 100;
  if (v >= 11 && v <= 13) return `${n}th`;
  return `${n}${["th", "st", "nd", "rd"][n % 10] || "th"}`;
};

const rawTime = (c) => String(c.issuedAt || `${c.date || ""}T${c.time || ""}`);
const plateKey = (c) => String(c.plateNumber || c.vehicle?.plate || "").replace(/\s+/g, "").toUpperCase();

function violationsOf(c) {
  const list = c.violations && c.violations.length ? c.violations : (c.ordinance ? [c.ordinance] : []);
  const out = [];
  const seen = new Set();
  list.forEach((v) => {
    // one ordinance id = one violation (many violations share the same code)
    const key = v.id || v.desc || v.code;
    if (key && !seen.has(key)) { seen.add(key); out.push({ key, label: v.desc || v.code }); }
  });
  if (!out.length && c.violation && c.violation !== "—") out.push({ key: c.violation, label: c.violation });
  return out;
}

// license number ignoring dashes, spaces and letter case; "" when there is none
const licenseKey = (c) => {
  const k = String(c.license || "").replace(/[\s-]/g, "").toUpperCase();
  return k === "NOLICENSE" || k === "—" ? "" : k;
};

// full name ignoring letter case, periods and extra spaces
export const nameKey = (c) => String(c.motorist || "").toLowerCase().replace(/\./g, "").replace(/,/g, " ").trim().replace(/\s+/g, " ");

// one key per person: license number, or for drivers without a license their
// full name (same rule as the enforcer app)
export const personKey = (c) => {
  const lic = licenseKey(c);
  if (lic) return `L:${lic}|${nameKey(c)}`;
  const n = nameKey(c);
  return n ? `N:${n}` : (c.motoristId ? `M:${c.motoristId}` : "");
};

// Same person: licensed drivers by license number AND full name; drivers
// without a license by full name (letter case, periods, commas and spaces ignored).
const sameMotorist = (a, b) => {
  const la = licenseKey(a);
  // licensed: same license number AND same full name
  if (la) return la === licenseKey(b) && nameKey(a) !== "" && nameKey(a) === nameKey(b);
  if (!licenseKey(b)) {
    const na = nameKey(a);
    if (na && na === nameKey(b)) return true;
  }
  if (a.motoristId && b.motoristId) return a.motoristId === b.motoristId;
  const pa = plateKey(a);
  return !!pa && pa === plateKey(b);
};

/** @returns {Map<string, { level: number, items: {key,label,level}[] }>} keyed by citation id */
export function computeOffenses(citations) {
  const live = (citations || []).filter((c) => c.status !== "Voided");
  const sorted = [...live].sort((a, b) => rawTime(a).localeCompare(rawTime(b)) || String(a.id).localeCompare(String(b.id)));
  const byViolation = new Map();
  const result = new Map();
  sorted.forEach((c) => {
    const items = violationsOf(c).map(({ key, label }) => {
      const earlier = byViolation.get(key) || [];
      return { key, label, level: 1 + earlier.filter((p) => sameMotorist(c, p)).length };
    });
    items.forEach(({ key }) => {
      if (!byViolation.has(key)) byViolation.set(key, []);
      byViolation.get(key).push(c);
    });
    result.set(c.id, { level: items.reduce((m, i) => Math.max(m, i.level), 1), items });
  });
  return result;
}

/** every citation of the same motorist or plate (including this one), oldest first */
export function historyFor(citation, citations) {
  return (citations || [])
    .filter((c) => c.id === citation.id || sameMotorist(citation, c))
    .sort((a, b) => rawTime(a).localeCompare(rawTime(b)));
}
