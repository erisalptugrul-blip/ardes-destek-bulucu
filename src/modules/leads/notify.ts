import "server-only";
import nodemailer from "nodemailer";
import { siteUrl } from "@/modules/site/url";

/**
 * Yeni başvuruyu haber verir. .env: SMTP_URL, BILDIRIM_EPOSTA (isteğe bağlı SMTP_GONDEREN).
 * E-postada kişisel veri yoktur, yalnızca panel bağlantısı gider: ad, telefon ve şirket bilgisi sitenin dışına çıkmaz.
 * Gönderilemezse başvuru yine kayıtlıdır; hata sunucu kaydına düşer.
 */
export async function notifyNewLead(programCount: number): Promise<void> {
  const [url, to] = [process.env.SMTP_URL?.trim(), process.env.BILDIRIM_EPOSTA?.trim()];
  if (!url || !to) return;
  try {
    const transport = nodemailer.createTransport({ url, connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 15_000 });
    await transport.sendMail({
      from: process.env.SMTP_GONDEREN?.trim() || to,
      to,
      subject: "Sitede yeni bir başvuru var",
      text: `Bir şirket aranmak istiyor. Listesinde ${programCount} uygun destek çıktı.\n\nİletişim bilgileri yönetim panelinde:\n${siteUrl()}/admin/basvurular\n`,
    });
  } catch (e) {
    console.error("[leads] bildirim e-postası gönderilemedi:", e instanceof Error ? e.message : e);
  }
}
