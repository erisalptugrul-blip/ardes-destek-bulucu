-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "MemberRole" AS ENUM ('OWNER', 'MEMBER');

-- CreateEnum
CREATE TYPE "LegalForm" AS ENUM ('SAHIS', 'LIMITED', 'ANONIM', 'KOOPERATIF', 'DIGER');

-- CreateEnum
CREATE TYPE "InstitutionType" AS ENUM ('BAKANLIK', 'KOSGEB', 'TUBITAK', 'KALKINMA_AJANSI', 'DIGER');

-- CreateEnum
CREATE TYPE "SupportType" AS ENUM ('HIBE', 'GERI_ODEMELI', 'FAIZ_DESTEGI', 'VERGI_INDIRIMI', 'SGK_DESTEGI', 'KDV_ISTISNASI', 'GUMRUK_MUAFIYETI', 'DIGER');

-- CreateEnum
CREATE TYPE "ProgramStatus" AS ENUM ('DRAFT', 'ACTIVE', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "RuleSetStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'RETIRED');

-- CreateEnum
CREATE TYPE "GroupLogic" AS ENUM ('ALL', 'ANY');

-- CreateEnum
CREATE TYPE "RuleSeverity" AS ENUM ('BLOCKING', 'FIXABLE', 'SCORING');

-- CreateEnum
CREATE TYPE "RuleOperator" AS ENUM ('EQ', 'NEQ', 'IN', 'NOT_IN', 'GT', 'GTE', 'LT', 'LTE', 'BETWEEN', 'IS_TRUE', 'IS_FALSE', 'EXISTS', 'NACE_PREFIX_IN', 'NACE_PREFIX_NOT_IN', 'IN_LIST', 'NOT_IN_LIST');

-- CreateEnum
CREATE TYPE "FactDataType" AS ENUM ('NUMBER', 'MONEY', 'BOOLEAN', 'ENUM', 'NACE', 'PROVINCE', 'DATE', 'STRING');

-- CreateEnum
CREATE TYPE "FactSource" AS ENUM ('PROFILE', 'DERIVED');

-- CreateEnum
CREATE TYPE "BenefitKind" AS ENUM ('HIBE', 'GERI_ODEMELI', 'FAIZ_DESTEGI', 'VERGI', 'SGK', 'AYNI_DESTEK', 'DIGER');

-- CreateEnum
CREATE TYPE "BenefitCalcType" AS ENUM ('FIXED', 'RATE', 'RATE_CAPPED', 'INFO_ONLY');

-- CreateEnum
CREATE TYPE "DocumentStage" AS ENUM ('BASVURU', 'ODEME');

-- CreateEnum
CREATE TYPE "CompanyDocumentStatus" AS ENUM ('VAR', 'YOK', 'SURESI_DOLMUS');

-- CreateEnum
CREATE TYPE "MatchStatus" AS ENUM ('ELIGIBLE', 'PARTIAL', 'INELIGIBLE');

-- CreateEnum
CREATE TYPE "CallStatus" AS ENUM ('OPEN', 'CLOSED', 'CONTINUOUS', 'UNKNOWN');

-- CreateTable
CREATE TABLE "organizations" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "plan" TEXT NOT NULL DEFAULT 'free',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "organizations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT,
    "is_platform_admin" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "memberships" (
    "user_id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "role" "MemberRole" NOT NULL DEFAULT 'MEMBER',

    CONSTRAINT "memberships_pkey" PRIMARY KEY ("user_id","organization_id")
);

-- CreateTable
CREATE TABLE "companies" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "legal_name" TEXT NOT NULL,
    "tax_number" TEXT,
    "legal_form" "LegalForm",
    "province_code" CHAR(2),
    "primary_nace_code" TEXT,
    "founded_at" DATE,
    "employee_count" INTEGER,
    "annual_revenue" DECIMAL(18,2),
    "revenue_year" INTEGER,
    "balance_sheet_total" DECIMAL(18,2),
    "is_exporter" BOOLEAN,
    "export_revenue" DECIMAL(18,2),
    "has_woman_founder" BOOLEAN,
    "has_young_founder" BOOLEAN,
    "planned_investment_amount" DECIMAL(18,2),
    "extra_facts" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "companies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "company_naces" (
    "company_id" UUID NOT NULL,
    "nace_code" TEXT NOT NULL,

    CONSTRAINT "company_naces_pkey" PRIMARY KEY ("company_id","nace_code")
);

-- CreateTable
CREATE TABLE "institutions" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" "InstitutionType" NOT NULL,
    "province_codes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "website_url" TEXT,

    CONSTRAINT "institutions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "support_programs" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "support_types" "SupportType"[],
    "official_url" TEXT,
    "legislation_ref" TEXT,
    "status" "ProgramStatus" NOT NULL DEFAULT 'DRAFT',
    "last_verified_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "support_programs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "program_calls" (
    "id" UUID NOT NULL,
    "program_id" UUID NOT NULL,
    "title" TEXT,
    "opens_at" TIMESTAMP(3),
    "closes_at" TIMESTAMP(3),
    "is_continuous" BOOLEAN NOT NULL DEFAULT false,
    "note" TEXT,

    CONSTRAINT "program_calls_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rule_sets" (
    "id" UUID NOT NULL,
    "program_id" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "status" "RuleSetStatus" NOT NULL DEFAULT 'DRAFT',
    "effective_from" TIMESTAMP(3),
    "effective_to" TIMESTAMP(3),
    "change_note" TEXT,
    "published_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "rule_sets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rule_groups" (
    "id" UUID NOT NULL,
    "rule_set_id" UUID NOT NULL,
    "parent_group_id" UUID,
    "logic" "GroupLogic" NOT NULL DEFAULT 'ALL',
    "severity" "RuleSeverity" NOT NULL DEFAULT 'BLOCKING',
    "label" TEXT,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "message_fail" TEXT,

    CONSTRAINT "rule_groups_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "eligibility_rules" (
    "id" UUID NOT NULL,
    "rule_set_id" UUID NOT NULL,
    "group_id" UUID NOT NULL,
    "fact_key" TEXT NOT NULL,
    "operator" "RuleOperator" NOT NULL,
    "value" JSONB,
    "severity" "RuleSeverity" NOT NULL DEFAULT 'BLOCKING',
    "weight" INTEGER NOT NULL DEFAULT 1,
    "label" TEXT NOT NULL,
    "message_fail" TEXT NOT NULL,
    "message_unknown" TEXT,
    "fix_hint" TEXT,
    "sort_order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "eligibility_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fact_definitions" (
    "key" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "data_type" "FactDataType" NOT NULL,
    "source" "FactSource" NOT NULL,
    "unit" TEXT,
    "description" TEXT,
    "allowed_operators" "RuleOperator"[],
    "enum_values" JSONB,

    CONSTRAINT "fact_definitions_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "benefit_components" (
    "id" UUID NOT NULL,
    "rule_set_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "kind" "BenefitKind" NOT NULL,
    "calc_type" "BenefitCalcType" NOT NULL,
    "base_fact_key" TEXT,
    "rate" DECIMAL(6,4),
    "min_amount" DECIMAL(18,2),
    "max_amount" DECIMAL(18,2),
    "modifiers" JSONB NOT NULL DEFAULT '[]',
    "counts_in_total" BOOLEAN NOT NULL DEFAULT true,
    "notes" TEXT,
    "sort_order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "benefit_components_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "documents" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "where_to_get" TEXT,
    "validity_days" INTEGER,

    CONSTRAINT "documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "program_documents" (
    "id" UUID NOT NULL,
    "rule_set_id" UUID NOT NULL,
    "document_id" UUID NOT NULL,
    "is_mandatory" BOOLEAN NOT NULL DEFAULT true,
    "stage" "DocumentStage" NOT NULL DEFAULT 'BASVURU',
    "condition" JSONB,

    CONSTRAINT "program_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "company_documents" (
    "company_id" UUID NOT NULL,
    "document_id" UUID NOT NULL,
    "status" "CompanyDocumentStatus" NOT NULL DEFAULT 'YOK',
    "valid_until" DATE,
    "file_path" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "company_documents_pkey" PRIMARY KEY ("company_id","document_id")
);

-- CreateTable
CREATE TABLE "provinces" (
    "code" CHAR(2) NOT NULL,
    "name" TEXT NOT NULL,
    "development_agency" TEXT,

    CONSTRAINT "provinces_pkey" PRIMARY KEY ("code")
);

-- CreateTable
CREATE TABLE "province_regions" (
    "id" UUID NOT NULL,
    "scheme" TEXT NOT NULL,
    "province_code" CHAR(2) NOT NULL,
    "region" INTEGER NOT NULL,
    "valid_from" DATE NOT NULL,
    "valid_to" DATE,

    CONSTRAINT "province_regions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "nace_codes" (
    "code" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "level" INTEGER NOT NULL,
    "parent_code" TEXT,
    "section" CHAR(1) NOT NULL,

    CONSTRAINT "nace_codes_pkey" PRIMARY KEY ("code")
);

-- CreateTable
CREATE TABLE "reference_lists" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,

    CONSTRAINT "reference_lists_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reference_list_items" (
    "id" UUID NOT NULL,
    "list_id" UUID NOT NULL,
    "value" TEXT NOT NULL,
    "note" TEXT,
    "valid_from" DATE,
    "valid_to" DATE,

    CONSTRAINT "reference_list_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "threshold_sets" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "scale" TEXT NOT NULL,
    "max_employees" INTEGER NOT NULL,
    "max_revenue" DECIMAL(18,2) NOT NULL,
    "max_balance" DECIMAL(18,2) NOT NULL,
    "valid_from" DATE NOT NULL,
    "valid_to" DATE,

    CONSTRAINT "threshold_sets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "match_runs" (
    "id" UUID NOT NULL,
    "company_id" UUID NOT NULL,
    "triggered_by_id" UUID,
    "facts_snapshot" JSONB NOT NULL,
    "engine_version" TEXT NOT NULL,
    "eligible_count" INTEGER NOT NULL DEFAULT 0,
    "partial_count" INTEGER NOT NULL DEFAULT 0,
    "ineligible_count" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "match_runs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "match_results" (
    "id" UUID NOT NULL,
    "match_run_id" UUID NOT NULL,
    "program_id" UUID NOT NULL,
    "rule_set_id" UUID NOT NULL,
    "status" "MatchStatus" NOT NULL,
    "score" INTEGER NOT NULL,
    "estimated_min" DECIMAL(18,2),
    "estimated_max" DECIMAL(18,2),
    "call_status" "CallStatus" NOT NULL,
    "condition_outcomes" JSONB NOT NULL,
    "benefit_breakdown" JSONB NOT NULL,
    "document_checklist" JSONB NOT NULL,

    CONSTRAINT "match_results_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" UUID NOT NULL,
    "entity" TEXT NOT NULL,
    "entity_id" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "diff" JSONB,
    "user_id" UUID,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "companies_organization_id_idx" ON "companies"("organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "companies_organization_id_tax_number_key" ON "companies"("organization_id", "tax_number");

-- CreateIndex
CREATE UNIQUE INDEX "institutions_code_key" ON "institutions"("code");

-- CreateIndex
CREATE UNIQUE INDEX "support_programs_code_key" ON "support_programs"("code");

-- CreateIndex
CREATE UNIQUE INDEX "support_programs_slug_key" ON "support_programs"("slug");

-- CreateIndex
CREATE INDEX "support_programs_status_idx" ON "support_programs"("status");

-- CreateIndex
CREATE INDEX "program_calls_program_id_idx" ON "program_calls"("program_id");

-- CreateIndex
CREATE INDEX "rule_sets_program_id_status_idx" ON "rule_sets"("program_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "rule_sets_program_id_version_key" ON "rule_sets"("program_id", "version");

-- CreateIndex
CREATE INDEX "rule_groups_rule_set_id_idx" ON "rule_groups"("rule_set_id");

-- CreateIndex
CREATE INDEX "eligibility_rules_rule_set_id_idx" ON "eligibility_rules"("rule_set_id");

-- CreateIndex
CREATE INDEX "benefit_components_rule_set_id_idx" ON "benefit_components"("rule_set_id");

-- CreateIndex
CREATE UNIQUE INDEX "documents_code_key" ON "documents"("code");

-- CreateIndex
CREATE UNIQUE INDEX "program_documents_rule_set_id_document_id_key" ON "program_documents"("rule_set_id", "document_id");

-- CreateIndex
CREATE INDEX "province_regions_scheme_province_code_idx" ON "province_regions"("scheme", "province_code");

-- CreateIndex
CREATE INDEX "nace_codes_section_idx" ON "nace_codes"("section");

-- CreateIndex
CREATE UNIQUE INDEX "reference_lists_code_key" ON "reference_lists"("code");

-- CreateIndex
CREATE INDEX "reference_list_items_list_id_idx" ON "reference_list_items"("list_id");

-- CreateIndex
CREATE INDEX "threshold_sets_code_idx" ON "threshold_sets"("code");

-- CreateIndex
CREATE INDEX "match_runs_company_id_created_at_idx" ON "match_runs"("company_id", "created_at");

-- CreateIndex
CREATE INDEX "match_results_match_run_id_status_idx" ON "match_results"("match_run_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "match_results_match_run_id_program_id_key" ON "match_results"("match_run_id", "program_id");

-- CreateIndex
CREATE INDEX "audit_logs_entity_entity_id_idx" ON "audit_logs"("entity", "entity_id");

-- AddForeignKey
ALTER TABLE "memberships" ADD CONSTRAINT "memberships_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "memberships" ADD CONSTRAINT "memberships_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "companies" ADD CONSTRAINT "companies_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "companies" ADD CONSTRAINT "companies_province_code_fkey" FOREIGN KEY ("province_code") REFERENCES "provinces"("code") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "companies" ADD CONSTRAINT "companies_primary_nace_code_fkey" FOREIGN KEY ("primary_nace_code") REFERENCES "nace_codes"("code") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "company_naces" ADD CONSTRAINT "company_naces_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "company_naces" ADD CONSTRAINT "company_naces_nace_code_fkey" FOREIGN KEY ("nace_code") REFERENCES "nace_codes"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "support_programs" ADD CONSTRAINT "support_programs_institution_id_fkey" FOREIGN KEY ("institution_id") REFERENCES "institutions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "program_calls" ADD CONSTRAINT "program_calls_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "support_programs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rule_sets" ADD CONSTRAINT "rule_sets_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "support_programs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rule_groups" ADD CONSTRAINT "rule_groups_rule_set_id_fkey" FOREIGN KEY ("rule_set_id") REFERENCES "rule_sets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rule_groups" ADD CONSTRAINT "rule_groups_parent_group_id_fkey" FOREIGN KEY ("parent_group_id") REFERENCES "rule_groups"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eligibility_rules" ADD CONSTRAINT "eligibility_rules_rule_set_id_fkey" FOREIGN KEY ("rule_set_id") REFERENCES "rule_sets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eligibility_rules" ADD CONSTRAINT "eligibility_rules_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "rule_groups"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eligibility_rules" ADD CONSTRAINT "eligibility_rules_fact_key_fkey" FOREIGN KEY ("fact_key") REFERENCES "fact_definitions"("key") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "benefit_components" ADD CONSTRAINT "benefit_components_rule_set_id_fkey" FOREIGN KEY ("rule_set_id") REFERENCES "rule_sets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "program_documents" ADD CONSTRAINT "program_documents_rule_set_id_fkey" FOREIGN KEY ("rule_set_id") REFERENCES "rule_sets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "program_documents" ADD CONSTRAINT "program_documents_document_id_fkey" FOREIGN KEY ("document_id") REFERENCES "documents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "company_documents" ADD CONSTRAINT "company_documents_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "company_documents" ADD CONSTRAINT "company_documents_document_id_fkey" FOREIGN KEY ("document_id") REFERENCES "documents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "province_regions" ADD CONSTRAINT "province_regions_province_code_fkey" FOREIGN KEY ("province_code") REFERENCES "provinces"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "nace_codes" ADD CONSTRAINT "nace_codes_parent_code_fkey" FOREIGN KEY ("parent_code") REFERENCES "nace_codes"("code") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reference_list_items" ADD CONSTRAINT "reference_list_items_list_id_fkey" FOREIGN KEY ("list_id") REFERENCES "reference_lists"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_runs" ADD CONSTRAINT "match_runs_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_runs" ADD CONSTRAINT "match_runs_triggered_by_id_fkey" FOREIGN KEY ("triggered_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_results" ADD CONSTRAINT "match_results_match_run_id_fkey" FOREIGN KEY ("match_run_id") REFERENCES "match_runs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_results" ADD CONSTRAINT "match_results_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "support_programs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_results" ADD CONSTRAINT "match_results_rule_set_id_fkey" FOREIGN KEY ("rule_set_id") REFERENCES "rule_sets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Elle eklendi: program başına aynı anda tek yayınlanmış kural seti
CREATE UNIQUE INDEX "rule_sets_one_published_per_program" ON "rule_sets" ("program_id") WHERE "status" = 'PUBLISHED';
