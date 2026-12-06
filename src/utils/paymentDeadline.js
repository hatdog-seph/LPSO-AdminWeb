// A citation must be paid online within 7 days of the motorist receiving it
// (same rule as the motorist portal). After that it is locked and can only be
// settled at the LPSO office. The admin web shows these as "Overdue".
export const LOCK_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

export function paymentDeadline(c) {
  const start = c?.receivedAt || c?.issuedAt;
  if (!start) return null;
  const t = new Date(start).getTime();
  return Number.isNaN(t) ? null : new Date(t + LOCK_DAYS * DAY_MS);
}

export function isPastDeadline(c, now = Date.now()) {
  const d = paymentDeadline(c);
  return !!d && d.getTime() < now;
}

// "Pending" citations past their deadline are shown as "Overdue".
// The database keeps "Pending"; dbStatus holds what is actually stored.
export function withDisplayStatus(c, now = Date.now()) {
  if (c.status === "Pending" && isPastDeadline(c, now)) {
    return { ...c, status: "Overdue", dbStatus: "Pending" };
  }
  return c;
}

// whole days past the deadline (at least 1 once overdue), 0 if not overdue
export function overdueDays(c, now = Date.now()) {
  const d = paymentDeadline(c);
  if (!d || d.getTime() >= now) return 0;
  return Math.max(1, Math.floor((now - d.getTime()) / (24 * 60 * 60 * 1000)));
}
