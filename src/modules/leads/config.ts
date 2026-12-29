import "server-only";

/** Aydınlatma ya da rıza metni değişince artırılır; her başvuruda hangi metnin onaylandığı saklanır. */
export const CONSENT_VERSION = "2026-12-23";
export const RETENTION_DAYS = 365;

export interface DataController {
  name: string;
  address: string;
  email: string;
}

/**
 * Kişisel verileri kimin topladığı yazılmadan başvuru alınmaz (KVKK m.10).
 * .env: KVKK_UNVAN, KVKK_ADRES, KVKK_EPOSTA. Biri eksikse başvuru formu sitede görünmez.
 */
export function dataController(): DataController | null {
  const [name, address, email] = [process.env.KVKK_UNVAN, process.env.KVKK_ADRES, process.env.KVKK_EPOSTA].map((v) => v?.trim() ?? "");
  return name && address && email ? { name, address, email } : null;
}
