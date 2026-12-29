// evaluateProgramMatch birim testleri — 3 şirket senaryosu × 3 gerçek program.
import { describe, expect, it } from "vitest";
import { loadProgram, realContext } from "@/test-utils/real-data";
import { evaluateProgramMatch, type CompanyProfile } from "../evaluate-program-match";

const ctx = realContext(new Date("2026-12-21T12:00:00Z"));
const KOSGEB = loadProgram("kosgeb-gdp-is-gelistirme.json");
const YTB = loadProgram("ytb-9903-bolgesel.json");
const FUAR = loadProgram("ticaret-yurt-disi-fuar.json");

// ── Senaryo 1: Edirne'de 1,5 yaşında yazılım girişimi — profili eksiksiz
const yazilimGirisimi: CompanyProfile = {
  legalForm: "LIMITED",
  provinceCode: "22", // Edirne → 2. bölge
  primaryNaceCode: "J.62.01.01",
  foundedAt: new Date("2025-06-01"),
  employeeCount: 6,
  annualRevenue: 4_500_000,
  balanceSheetTotal: null,
  isExporter: true,
  exportRevenue: 900_000,
  hasWomanFounder: true,
  hasYoungFounder: true,
  plannedInvestmentAmount: 2_000_000,
  extraFacts: {
    need_foreign_fair: true,
    founder_share_pct: 100,
    advanced_entrepreneur_training: true,
    founder_sole_representative: true,
    kosgeb_registered: true,
    kosgeb_gdp_used: false,
    exporter_association_member: true,
  },
  documents: { VERGI_LEVHASI: "VAR", KOSGEB_ISLETME_BEYANI: "VAR", TICARET_SICIL_GAZETESI: "VAR" },
};

// ── Senaryo 2: Şanlıurfa'da 9 yıllık tekstil üreticisi — büyük yatırım planı
const tekstilUreticisi: CompanyProfile = {
  legalForm: "ANONIM",
  provinceCode: "63", // Şanlıurfa → 6. bölge
  primaryNaceCode: "C.13.20.13",
  foundedAt: new Date("2017-09-15"),
  employeeCount: 120,
  annualRevenue: 380_000_000,
  balanceSheetTotal: 290_000_000,
  isExporter: true,
  exportRevenue: 95_000_000,
  hasWomanFounder: false,
  hasYoungFounder: false,
  plannedInvestmentAmount: 9_000_000,
  extraFacts: { need_foreign_fair: true, founder_share_pct: 35, kosgeb_registered: true, exporter_association_member: false },
  documents: { KAPASITE_RAPORU: "SURESI_DOLMUS" },
};

// ── Senaryo 3: İstanbul'da perakende şahıs işletmesi — profil büyük ölçüde boş
const perakendeEsnaf: CompanyProfile = {
  legalForm: "SAHIS",
  provinceCode: "34", // İstanbul → 1. bölge
  primaryNaceCode: "G.47.11.02",
  foundedAt: null,
  employeeCount: 3,
  annualRevenue: null,
  balanceSheetTotal: null,
  isExporter: null,
  exportRevenue: null,
  hasWomanFounder: null,
  hasYoungFounder: null,
  plannedInvestmentAmount: null,
  extraFacts: { need_foreign_fair: true },
};

const labels = (rules: { label: string }[]) => rules.map((r) => r.label);

describe("Senaryo 1 — Edirne yazılım girişimi", () => {
  it("KOSGEB İş Geliştirme: uygun, tüm şartlar karşılanıyor", () => {
    const r = evaluateProgramMatch(yazilimGirisimi, KOSGEB, ctx);
    expect(r.status).toBe("ELIGIBLE");
    expect(r.matchScore).toBe(100);
    expect(r.failedRules).toEqual([]);
    expect(labels(r.passedRules)).toContain("Desteklenen sektör");
    // 2.000.000 × %80 = 1.600.000 (kadın+genç: üst limit 2.500.000, aşılmıyor)
    expect(r.estimatedSupport).toMatchObject({ min: 1_600_000, max: 1_600_000 });
  });

  it("Yatırım Teşvik: 2. bölgede 2 milyon TL asgari tutarın altında → uygun değil", () => {
    const r = evaluateProgramMatch(yazilimGirisimi, YTB, ctx);
    expect(r.status).toBe("NOT_ELIGIBLE");
    const fail = r.failedRules[0];
    expect(fail).toMatchObject({ label: "Bölgeye göre asgari sabit yatırım tutarı", reason: "FAILED", severity: "blocking" });
    expect(fail.howToFix).toContain("1-2. bölgede en az 12 milyon TL");
  });

  it("Fuar desteği: yazılım firmasına kapalı (hizmet etkinliği desteği var), mal ihracatçısı üye şirkete açık", () => {
    expect(evaluateProgramMatch(yazilimGirisimi, FUAR, ctx).status).toBe("NOT_ELIGIBLE");
    const r = evaluateProgramMatch({ ...yazilimGirisimi, primaryNaceCode: "G.46.66.01" }, FUAR, ctx);
    expect(r.status).toBe("ELIGIBLE");
    expect(r.missingDocuments.map((d) => d.code)).toEqual(["IHRACATCI_BIRLIGI_UYELIK", "FUAR_KATILIM_BELGELERI"]);
  });

  it("eldeki belgeler eksik listesinde çıkmaz", () => {
    const r = evaluateProgramMatch(yazilimGirisimi, KOSGEB, ctx);
    const codes = r.missingDocuments.map((d) => d.code);
    expect(codes).not.toContain("VERGI_LEVHASI");
    expect(codes).not.toContain("KOSGEB_ISLETME_BEYANI");
    expect(codes).toContain("ILERI_GIRISIMCI_EGITIM_BELGESI");
  });
});

describe("Senaryo 2 — Şanlıurfa tekstil üreticisi", () => {
  it("Yatırım Teşvik: 6. bölgede 9 milyon TL yeterli → uygun", () => {
    const r = evaluateProgramMatch(tekstilUreticisi, YTB, ctx);
    expect(r.status).toBe("ELIGIBLE");
    expect(r.matchScore).toBe(100);
  });

  it("KOSGEB: 9 yaşında ve girişimci payı %35 → iki eleyici şart, nedenleri ve mevcut değerleriyle", () => {
    const r = evaluateProgramMatch(tekstilUreticisi, KOSGEB, ctx);
    expect(r.status).toBe("NOT_ELIGIBLE");
    const age = r.failedRules.find((f) => f.label === "Kuruluştan itibaren en fazla 3 yıl")!;
    expect(age).toMatchObject({ reason: "FAILED", severity: "blocking", ref: "Yönerge m.5/6" });
    expect(age.currentValue).toBe("9 yıl 97 gün"); // 15.09.2017 → 21.12.2026 = 111 ay
    expect(age.howToFix).toContain("Teknogirişim");
    // Bilgi eksik + ipucu: önce bilgiyi girmesi söylenir, ipucu sonra gelir
    const training = r.failedRules.find((f) => f.label === "İleri girişimcilik eğitimi")!;
    expect(training.reason).toBe("MISSING_INFO");
    expect(training.howToFix).toMatch(/^Firma profilinde .*doldurun\. Şart sağlanmıyorsa: KOSGEB'in ileri/);
    const share = r.failedRules.find((f) => f.label === "Girişimcinin payı en az %50")!;
    expect(share.howToFix).toBe('Şart: "Girişimcinin ortaklık payı" en az %50. Mevcut değer: %35.');
  });

  it("Fuar desteği: birliğe üye değil ama imalatçı olduğu için uygun", () => {
    expect(evaluateProgramMatch(tekstilUreticisi, FUAR, ctx).status).toBe("ELIGIBLE");
  });

  it("süresi dolmuş belge eksik sayılır ve işaretlenir", () => {
    const r = evaluateProgramMatch(tekstilUreticisi, YTB, ctx);
    expect(r.missingDocuments.find((d) => d.code === "KAPASITE_RAPORU")).toMatchObject({ expired: true, mandatory: false });
  });
});

describe("Senaryo 3 — İstanbul perakende şahıs işletmesi (eksik profil)", () => {
  it("KOSGEB: sektör eleyici; eksik bilgiler ayrıca 'bilgi eksik' olarak listelenir", () => {
    const r = evaluateProgramMatch(perakendeEsnaf, KOSGEB, ctx);
    expect(r.status).toBe("NOT_ELIGIBLE");
    expect(r.failedRules[0]).toMatchObject({ label: "Desteklenen sektör", reason: "FAILED" });
    const missing = r.failedRules.filter((f) => f.reason === "MISSING_INFO");
    expect(labels(missing)).toContain("Kuruluştan itibaren en fazla 3 yıl");
    const kobi = missing.find((f) => f.label === "KOBİ statüsü")!;
    expect(kobi.howToFix).toBe('Firma profilinde "Yıllık net satış hasılatı" bilgisini doldurun.');
  });

  it("Yatırım Teşvik: perakende teşvik dışı → uygun değil", () => {
    const r = evaluateProgramMatch(perakendeEsnaf, YTB, ctx);
    expect(r.status).toBe("NOT_ELIGIBLE");
    expect(r.failedRules.find((f) => f.label === "Teşvik edilen yatırım konusu")?.reason).toBe("FAILED");
    // Yatırım tutarı girilmediği için asgari tutar grubu "bilgi eksik" ve hangi bilginin eksik olduğunu söyler
    const group = r.failedRules.find((f) => f.label === "Bölgeye göre asgari sabit yatırım tutarı")!;
    expect(group.reason).toBe("MISSING_INFO");
    expect(group.howToFix).toBe('Firma profilinde "Planlanan yatırım / proje tutarı" bilgisini doldurun.');
  });

  it("Fuar desteği: şahıs + imalatçı değil → kısmen uygun ve alternatifler önerilir", () => {
    const r = evaluateProgramMatch(perakendeEsnaf, FUAR, ctx);
    expect(r.status).toBe("PARTIAL");
    expect(r.failedRules).toHaveLength(1);
    expect(r.failedRules[0]).toMatchObject({ severity: "fixable", reason: "FAILED" });
    expect(r.failedRules[0].howToFix).toBe(
      "Şu seçeneklerden birini sağlayın: “İhracatçı birliğine üye şirket” veya “Türkiye'de yerleşik üretici/imalatçı”.",
    );
    // Şahıs işletmesinden birlik üyelik kaydı istenmez
    expect(r.missingDocuments.map((d) => d.code)).not.toContain("IHRACATCI_BIRLIGI_UYELIK");
  });
});

describe("saflık", () => {
  const deepFreeze = <T>(o: T): T => {
    if (o && typeof o === "object" && !(o instanceof Date)) {
      Object.values(o).forEach(deepFreeze);
      Object.freeze(o);
    }
    return o;
  };

  it("girdileri değiştirmez ve aynı girdiye aynı çıktıyı verir", () => {
    const profile = deepFreeze(structuredClone(yazilimGirisimi));
    const def = deepFreeze(structuredClone(KOSGEB));
    const a = evaluateProgramMatch(profile, def, ctx);
    const b = evaluateProgramMatch(profile, def, ctx);
    expect(a).toEqual(b);
  });

  it("değerlendirme tarihi dışarıdan gelir: aynı firma 2 yıl sonra 3 yaş sınırını aşar", () => {
    const later = evaluateProgramMatch(yazilimGirisimi, KOSGEB, realContext(new Date("2028-12-21T12:00:00Z")));
    expect(later.status).toBe("NOT_ELIGIBLE");
  });
});
