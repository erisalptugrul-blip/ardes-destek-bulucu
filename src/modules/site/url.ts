/**
 * Sitenin yayındaki adresi: .env içindeki SITE_URL, yoksa (ya da yerel adres kalmışsa) Netlify'ın verdiği adres.
 * Paylaşım görseli, site haritası ve robots.txt kullanır.
 */
export function siteUrl() {
  const own = process.env.SITE_URL;
  return ((own && !own.includes("localhost") ? own : process.env.URL || own) || "http://localhost:3000").replace(/\/+$/, "");
}
