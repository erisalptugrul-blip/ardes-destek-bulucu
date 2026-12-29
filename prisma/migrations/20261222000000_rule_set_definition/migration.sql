-- Kural setinin kaynağı olan orijinal JSON tanımı (admin düzenleyicisi için)

-- AlterTable
ALTER TABLE "rule_sets" ADD COLUMN "definition" JSONB;
