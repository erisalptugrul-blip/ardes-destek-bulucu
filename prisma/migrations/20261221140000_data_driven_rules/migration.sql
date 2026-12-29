-- Kural/veri ayrımını tamamlayan alanlar

-- AlterTable
ALTER TABLE "support_programs" ADD COLUMN "source_notes" TEXT;

-- AlterTable
ALTER TABLE "rule_sets" ADD COLUMN "source_hash" TEXT;

-- AlterTable
ALTER TABLE "fact_definitions" ADD COLUMN "derivation" JSONB,
ADD COLUMN "show_in_form" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "form_order" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "benefit_components" ADD COLUMN "condition" JSONB;
