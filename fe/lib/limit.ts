/**
 * Sliding-window limiter: at most `max` hits per key in `windowMs`. Returns seconds to wait, or 0 when allowed.
 * ponytail: counts live in this server instance's memory, so a restart or a second instance starts from zero.
 * Move to a Vercel Firewall rule or a shared store if someone really tries to drain the demo account.
 */
export function limiter(max: number, windowMs: number) {
  const hits = new Map<string, number[]>();
  return (key: string, now = Date.now()) => {
    for (const [k, t] of hits) if (t[t.length - 1] <= now - windowMs) hits.delete(k);
    const recent = (hits.get(key) ?? []).filter((t) => t > now - windowMs);
    if (recent.length >= max) return Math.ceil((recent[0] + windowMs - now) / 1000);
    hits.set(key, [...recent, now]);
    return 0;
  };
}
