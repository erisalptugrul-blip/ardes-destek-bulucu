import { LinkButton } from "@/shared/ui";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-md py-20 text-center">
      <h1 className="text-3xl font-bold tracking-tight text-slate-900">Sayfa bulunamadı</h1>
      <p className="mt-3 text-slate-700">Bağlantı eski ya da hatalı olabilir. Desteklerin tamamına listeden ulaşabilirsiniz.</p>
      <div className="mt-7 flex flex-wrap justify-center gap-3">
        <LinkButton href="/destekler">Destekleri gör</LinkButton>
        <LinkButton href="/" variant="secondary">
          Ana sayfa
        </LinkButton>
      </div>
    </div>
  );
}
