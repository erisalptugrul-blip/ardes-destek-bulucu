import { Badge } from "@/shared/ui";

export const STATUS_META = {
  ELIGIBLE: { label: "Ön değerlendirmede uygun", short: "Uygun", tone: "green" as const },
  PARTIAL: { label: "Kısmen uygun", short: "Kısmen", tone: "amber" as const },
  INELIGIBLE: { label: "Uygun değil", short: "Uygun değil", tone: "red" as const },
};

export function StatusBadge({ status }: { status: keyof typeof STATUS_META }) {
  const m = STATUS_META[status];
  return <Badge tone={m.tone}>{m.label}</Badge>;
}

const CALL_META = {
  OPEN: { label: "Başvuru açık", tone: "green" as const },
  CONTINUOUS: { label: "Sürekli başvuru", tone: "blue" as const },
  CLOSED: { label: "Başvuru kapalı", tone: "slate" as const },
  UNKNOWN: { label: "Çağrı bilgisi yok", tone: "slate" as const },
};

export function CallBadge({ status }: { status: keyof typeof CALL_META }) {
  const m = CALL_META[status];
  return <Badge tone={m.tone}>{m.label}</Badge>;
}

export function VerifiedBadge({ lastVerifiedAt }: { lastVerifiedAt: Date | null }) {
  if (lastVerifiedAt) return null;
  return (
    <Badge tone="violet" title="Bu programın kuralları henüz resmî kaynaktan doğrulanmadı.">
      Doğrulanmadı
    </Badge>
  );
}

export function OutcomeIcon({ outcome }: { outcome: "PASS" | "FAIL" | "UNKNOWN" }) {
  const map = {
    PASS: { char: "✓", cls: "bg-emerald-100 text-emerald-700", label: "Sağlanıyor" },
    FAIL: { char: "✕", cls: "bg-rose-100 text-rose-700", label: "Sağlanmıyor" },
    UNKNOWN: { char: "?", cls: "bg-amber-100 text-amber-800", label: "Bilgi eksik" },
  }[outcome];
  return (
    <span
      aria-label={map.label}
      title={map.label}
      className={`inline-flex size-5 shrink-0 items-center justify-center rounded-full text-xs font-bold ${map.cls}`}
    >
      {map.char}
    </span>
  );
}

export const SEVERITY_LABEL = {
  BLOCKING: "Eleyici",
  FIXABLE: "Tamamlanabilir",
  SCORING: "Puan",
} as const;
