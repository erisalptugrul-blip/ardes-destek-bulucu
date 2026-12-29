// Admin oturumu — ADMIN_SECRET ile imzalanmış, süreli çerez.
//
// • Çerezde şifre YOKTUR: "<bitiş zamanı>.<HMAC-SHA256(ADMIN_SECRET, 'admin:'+bitiş)>"
// • ADMIN_SECRET değişirse tüm oturumlar geçersiz olur.
// • Web Crypto kullanır; proxy.ts'de ve sunucuda aynı kod çalışır.
// • ADMIN_SECRET tanımlı değilse veya 16 karakterden kısaysa admin paneli KAPALIDIR (varsayılan şifre yok).

export const ADMIN_COOKIE = "admin_session";
export const SESSION_TTL_SECONDS = 8 * 60 * 60; // 8 saat

const encoder = new TextEncoder();

export function adminSecret(): string | null {
  const s = process.env.ADMIN_SECRET;
  return s && s.length >= 16 ? s : null;
}

async function hmac(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, encoder.encode(message));
  // Buffer yerine btoa: Edge ve Node çalışma ortamlarının ikisinde de bulunur
  let bin = "";
  for (const b of new Uint8Array(sig)) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Uzunluktan bağımsız, sabit süreli karşılaştırma (zamanlama saldırılarına karşı) */
async function safeEqual(a: string, b: string): Promise<boolean> {
  const [ha, hb] = await Promise.all([
    crypto.subtle.digest("SHA-256", encoder.encode(a)),
    crypto.subtle.digest("SHA-256", encoder.encode(b)),
  ]);
  const x = new Uint8Array(ha);
  const y = new Uint8Array(hb);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

export async function createSessionToken(now = Date.now()): Promise<string> {
  const secret = adminSecret();
  if (!secret) throw new Error("ADMIN_SECRET tanımlı değil");
  const exp = Math.floor(now / 1000) + SESSION_TTL_SECONDS;
  return `${exp}.${await hmac(secret, `admin:${exp}`)}`;
}

export async function verifySessionToken(token: string | undefined | null, now = Date.now()): Promise<boolean> {
  const secret = adminSecret();
  if (!secret || !token) return false;
  const [expRaw, sig] = token.split(".");
  const exp = Number(expRaw);
  if (!Number.isInteger(exp) || !sig || exp * 1000 < now) return false;
  return safeEqual(sig, await hmac(secret, `admin:${exp}`));
}

export async function checkSecret(candidate: string): Promise<boolean> {
  const secret = adminSecret();
  if (!secret) return false;
  return safeEqual(candidate, secret);
}
