-- Gruplarda "bilgi eksik" mesajı ve mevzuat dayanağı
ALTER TABLE "rule_groups" ADD COLUMN "message_unknown" TEXT, ADD COLUMN "ref" TEXT;
ALTER TABLE "eligibility_rules" ADD COLUMN "ref" TEXT;

-- İleri tarihli kural seti yayınlanabilsin diye "program başına tek yayın" kısıtı
-- "program ve başlangıç tarihi başına tek yayın" oldu.
DROP INDEX "rule_sets_one_published_per_program";
CREATE UNIQUE INDEX "rule_sets_one_published_per_start" ON "rule_sets" ("program_id", COALESCE("effective_from", '-infinity'::timestamp)) WHERE "status" = 'PUBLISHED';
