import { CONSULTANCY } from "@/modules/consultancy/config";
import { SITE } from "@/modules/site/config";

/** Aydınlatma metni (KVKK m.10). controller null ise başvuru formu kapalıdır, yalnızca ilk bölüm gösterilir. */
export function PrivacyNotice({ controller, version }: { controller: { name: string; address: string; email: string } | null; version: string }) {
  const h2 = "mt-10 text-2xl font-bold tracking-tight";
  const p = "mt-3 leading-relaxed text-slate-800";
  return (
    <article className="max-w-2xl">
      <h1 className="text-4xl font-bold leading-tight tracking-tight">Kişisel verileriniz</h1>

      <h2 className={h2}>Destek formunu doldururken</h2>
      <p className={p}>
        Şirketiniz hakkında verdiğiniz yanıtlar yalnızca size uyan destekleri bulmak için işlenir ve sunucumuza kaydedilmez. Yanıtlarınız, sayfayı yenilediğinizde kaybolmasın diye kendi
        tarayıcınızda tutulur; sekmeyi kapattığınızda silinir. {SITE.name} reklam ya da izleme çerezi kullanmaz.
      </p>

      {controller && (
        <>
          <h2 className={h2}>“Beni arayın” formunu gönderdiğinizde</h2>
          <p className={p}>
            <strong>Veri sorumlusu:</strong> {controller.name}, {controller.address}
          </p>
          <p className={p}>
            <strong>İşlenen veriler:</strong> ad soyad, telefon, varsa e-posta ve notunuz ile formda verdiğiniz şirket bilgileri (unvan, il, faaliyet alanı, çalışan sayısı, satış, yatırım planı ve
            diğer yanıtlar) ve bunlara göre çıkan destek listesi.
          </p>
          <p className={p}>
            <strong>Amaç:</strong> sizi arayarak uygun destekler ve başvuru danışmanlığı hakkında bilgi vermek.
          </p>
          <p className={p}>
            <strong>Aktarım:</strong> bilgileriniz, başvuru danışmanlığını veren iş ortağımız {CONSULTANCY.name} ile paylaşılır. Başka bir şirkete verilmez ve satılmaz.
          </p>
          <p className={p}>
            <strong>Yöntem ve hukuki sebep:</strong> veriler bu sitedeki form üzerinden elektronik ortamda, 6698 sayılı Kanun’un 5. maddesine göre açık rızanıza dayanarak toplanır. Rıza vermek zorunda
            değilsiniz; vermeseniz de destek listenizi görebilirsiniz.
          </p>
          <p className={p}>
            <strong>Süre:</strong> kayıtlar en fazla 1 yıl saklanır, sonra silinir.
          </p>
          <h2 className={h2}>Haklarınız</h2>
          <p className={p}>
            Kanun’un 11. maddesine göre verilerinizin işlenip işlenmediğini ve kime aktarıldığını öğrenebilir, düzeltilmesini ya da silinmesini isteyebilir, zarara uğrarsanız giderilmesini talep
            edebilirsiniz. Rızanızı dilediğiniz zaman geri alabilirsiniz. Bunun için{" "}
            <a href={`mailto:${controller.email}`} className="underline underline-offset-4">
              {controller.email}
            </a>{" "}
            adresine yazmanız yeterlidir. En geç 30 gün içinde yanıt verilir.
          </p>
        </>
      )}
      <p className="mt-10 text-sm text-slate-600">Metnin sürümü: {version}</p>
    </article>
  );
}
