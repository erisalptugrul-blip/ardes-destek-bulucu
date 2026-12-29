// Basit istek sınırı (bellekte, sunucu başına). Tek sunuculu kurulum içindir.
const hits = new Map<string, number[]>();

/** true: izin var. Pencere içinde `max` isteği aşan anahtar reddedilir. */
export function allow(key: string, max: number, windowMs: number, now = Date.now()): boolean {
  if (hits.size > 10_000) for (const [k, t] of hits) if ((t.at(-1) ?? 0) < now - windowMs) hits.delete(k);
  const recent = (hits.get(key) ?? []).filter((t) => t > now - windowMs);
  if (recent.length >= max) return false;
  recent.push(now);
  hits.set(key, recent);
  return true;
}

/** Ters vekilin (Vercel, Nginx) ilettiği istemci adresi */
export const clientIp = (h: Headers) => h.get("x-nf-client-connection-ip") || h.get("x-forwarded-for")?.split(",")[0].trim() || h.get("x-real-ip") || "yerel";
