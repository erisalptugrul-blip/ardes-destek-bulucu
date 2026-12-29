"use client";

import { useState } from "react";

/** WhatsApp ve bağlantı kopyalama. Adres tıklama anında tarayıcıdan alınır. */
export function ShareLinks({ title, text, path, className }: { title: string; text: string; path: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  // Sunucusuz sitede adres "…/#/destekler/…" biçimindedir; tek dosyalık önizlemede önizlemenin kendi adresi paylaşılır
  const url = () => (globalThis as { __shareUrl?: string }).__shareUrl ?? (location.hash.startsWith("#/") ? location.href : `${location.origin}${path}`);
  return (
    <>
      <a
        href={`https://wa.me/?text=${encodeURIComponent(text)}`}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`${title}: WhatsApp'ta paylaş`}
        className={className}
        onClick={(e) => (e.currentTarget.href = `https://wa.me/?text=${encodeURIComponent(`${text}\n${url()}`)}`)}
      >
        WhatsApp&apos;ta paylaş
      </a>
      <button
        type="button"
        className={className}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url());
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          } catch {
            window.prompt("Bağlantıyı kopyalayın", url());
          }
        }}
      >
        <span aria-live="polite">{copied ? "Kopyalandı" : "Bağlantıyı kopyala"}</span>
      </button>
    </>
  );
}
