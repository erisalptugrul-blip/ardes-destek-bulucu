// Danışmanlık yönlendirmesi — AR Danışmanlık (kaynak: https://www.arddanismanlik.com, 22.12.2026).
// Sitedeki telefon, WhatsApp ve adres şablon değerdir (000 00 00); gerçek numara gelene kadar boş bırakıldı.
// Dolduğunda kutuda otomatik görünür. Biçim: phone "+90 212 123 45 67", whatsapp "905321234567".

const SITE = "https://www.arddanismanlik.com";

export const CONSULTANCY = {
  name: "AR Danışmanlık",
  siteUrl: SITE,
  phone: null as string | null,
  whatsapp: null as string | null,
  /** Ücretsiz teşvik ve hibe ön değerlendirme formu (faaliyet belgesi + vergi levhası ister) */
  assessmentUrl: `${SITE}/arbot/basvuru.php`,
  contactUrl: `${SITE}/iletisim`,
  steps: ["Uygun destek programının belirlenmesi", "Başvuru evraklarının hazırlanması", "Kurumlarla süreç yönetimi ve takip"],
};

/** Program kodunun ön eki → sitedeki ilgili hizmet sayfası. Eşleşme yoksa genel hizmetler sayfası. */
const SERVICES: { prefix: string; title: string; path: string }[] = [
  { prefix: "KOSGEB", title: "KOSGEB Proje Danışmanlığı", path: "/hizmet/kosgeb" },
  { prefix: "YTB", title: "Yatırım Teşvik Belgesi Danışmanlığı", path: "/hizmet/yatirim-tesvik-belgesi" },
  { prefix: "TB-", title: "Ticaret Bakanlığı İhracat Destekleri Danışmanlığı", path: "/hizmet/ihracat-destekleri" },
  { prefix: "TUBITAK", title: "TÜBİTAK Ar-Ge Proje Danışmanlığı", path: "/hizmet/tubitak-arge" },
];

export function serviceFor(programCode: string) {
  const s = SERVICES.find((x) => programCode.startsWith(x.prefix));
  return { title: s?.title ?? "Teşvik ve hibe danışmanlığı", url: SITE + (s?.path ?? "/hizmetlerimiz") };
}
