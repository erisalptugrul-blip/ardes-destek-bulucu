ALTER TABLE "nace_codes" ADD COLUMN "keywords" TEXT NOT NULL DEFAULT '';

CREATE TYPE "LeadStatus" AS ENUM ('NEW', 'CONTACTED', 'WON', 'CLOSED');

CREATE TABLE "leads" (
    "id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" "LeadStatus" NOT NULL DEFAULT 'NEW',
    "contact_name" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "email" TEXT,
    "company_name" TEXT,
    "message" TEXT,
    "profile" JSONB NOT NULL,
    "programs" JSONB NOT NULL,
    "consent_at" TIMESTAMP(3) NOT NULL,
    "consent_version" TEXT NOT NULL,
    "admin_note" TEXT,

    CONSTRAINT "leads_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "leads_status_created_at_idx" ON "leads"("status", "created_at");
