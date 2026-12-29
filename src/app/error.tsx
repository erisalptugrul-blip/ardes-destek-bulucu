"use client";

import { useEffect } from "react";
import { Button, LinkButton } from "@/shared/ui";

/** Beklenmeyen hata: ham hata metni yerine anlaşılır bir ekran */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div role="alert" className="mx-auto max-w-md py-20 text-center">
      <h1 className="text-3xl font-bold tracking-tight text-slate-900">Sayfa şu an açılamadı</h1>
      <p className="mt-3 text-slate-700">Sorun bizden kaynaklanıyor. Birkaç saniye sonra tekrar deneyin.</p>
      {error.digest && <p className="mt-2 text-sm text-slate-600">Hata kodu: {error.digest}</p>}
      <div className="mt-7 flex flex-wrap justify-center gap-3">
        <Button onClick={reset}>Tekrar dene</Button>
        <LinkButton href="/" variant="secondary">
          Ana sayfa
        </LinkButton>
      </div>
    </div>
  );
}
