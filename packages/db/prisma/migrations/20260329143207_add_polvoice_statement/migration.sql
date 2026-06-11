-- CreateEnum
CREATE TYPE "Chamber" AS ENUM ('HOUSE_OF_REPRESENTATIVES', 'HOUSE_OF_COUNCILLORS', 'LOCAL');

-- CreateEnum
CREATE TYPE "OrgType" AS ENUM ('PARTY_BRANCH', 'FUND_MANAGEMENT', 'SUPPORT_GROUP', 'POLITICAL_COMMITTEE', 'OTHER');

-- CreateEnum
CREATE TYPE "ReportStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'PUBLISHED', 'VERIFIED');

-- CreateEnum
CREATE TYPE "IncomeCategory" AS ENUM ('PARTY_FEE', 'DONATION_INDIVIDUAL', 'DONATION_CORPORATE', 'DONATION_POLITICAL', 'PARTY_SUBSIDY', 'FUNDRAISING_EVENT', 'BUSINESS_INCOME', 'OTHER_INCOME', 'CARRY_FORWARD');

-- CreateEnum
CREATE TYPE "ExpenditureCategory" AS ENUM ('PERSONNEL', 'OFFICE', 'EQUIPMENT', 'PRINTING', 'PUBLICITY', 'POLITICAL_ACTIVITY', 'DONATION_OUT', 'OTHER_EXPENSE');

-- CreateEnum
CREATE TYPE "PolicyStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "ProposalStatus" AS ENUM ('OPEN', 'UNDER_REVIEW', 'ACCEPTED', 'REJECTED', 'WITHDRAWN');

-- CreateEnum
CREATE TYPE "SessionType" AS ENUM ('ORDINARY', 'EXTRAORDINARY', 'SPECIAL');

-- CreateEnum
CREATE TYPE "BillStatus" AS ENUM ('SUBMITTED', 'COMMITTEE', 'PLENARY', 'PASSED_LOWER', 'PASSED_UPPER', 'ENACTED', 'REJECTED', 'WITHDRAWN');

-- CreateEnum
CREATE TYPE "VoteType" AS ENUM ('FOR', 'AGAINST', 'ABSTAIN', 'ABSENT');

-- CreateEnum
CREATE TYPE "Stance" AS ENUM ('FOR', 'AGAINST', 'NEUTRAL');

-- CreateEnum
CREATE TYPE "CulturalCategory" AS ENUM ('ARTS_PROMOTION', 'CULTURAL_PROPERTY', 'MEDIA_ARTS', 'INTERNATIONAL', 'COPYRIGHT', 'JAPANESE_LANGUAGE', 'RELIGIOUS_AFFAIRS', 'CREATIVE_INDUSTRY', 'CULTURAL_FACILITY', 'DIGITAL_ARCHIVE', 'LOCAL_CULTURE', 'TOTAL');

-- CreateEnum
CREATE TYPE "SocialSecurityCategory" AS ENUM ('PENSION', 'HEALTHCARE', 'LONG_TERM_CARE', 'WELFARE', 'CHILD_SUPPORT', 'EMPLOYMENT', 'DISABILITY', 'TOTAL');

-- CreateEnum
CREATE TYPE "BLPhase" AS ENUM ('OPEN', 'DELIBERATION', 'CONVERGENCE', 'CLOSED');

-- CreateEnum
CREATE TYPE "BLArgumentType" AS ENUM ('CLAIM', 'PREMISE', 'EVIDENCE', 'REBUTTAL');

-- CreateEnum
CREATE TYPE "BLEdgeRelation" AS ENUM ('ATTACK', 'SUPPORT', 'UNDERCUT');

-- CreateEnum
CREATE TYPE "StatementSource" AS ENUM ('DIET_SPEECH', 'DIET_QUESTION', 'LOCAL_COUNCIL_SPEECH', 'PRESS_CONFERENCE', 'SNS_POST');

-- CreateTable
CREATE TABLE "parties" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "shortName" TEXT,
    "color" TEXT,
    "website" TEXT,
    "founded" TIMESTAMP(3),
    "dissolved" TIMESTAMP(3),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "parties_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "politicians" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "nameKana" TEXT,
    "partyId" TEXT,
    "chamber" "Chamber",
    "district" TEXT,
    "prefectureId" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "profileUrl" TEXT,
    "imageUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "municipality" TEXT,

    CONSTRAINT "politicians_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "prefectures" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "nameEn" TEXT,
    "region" TEXT,

    CONSTRAINT "prefectures_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "political_organizations" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" "OrgType" NOT NULL,
    "partyId" TEXT,
    "politicianId" TEXT,
    "address" TEXT,
    "representative" TEXT,
    "treasurer" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "political_organizations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fund_reports" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "politicianId" TEXT,
    "fiscalYear" INTEGER NOT NULL,
    "reportingBody" TEXT NOT NULL,
    "totalIncome" BIGINT NOT NULL DEFAULT 0,
    "totalExpenditure" BIGINT NOT NULL DEFAULT 0,
    "balance" BIGINT NOT NULL DEFAULT 0,
    "sourceUrl" TEXT,
    "status" "ReportStatus" NOT NULL DEFAULT 'DRAFT',
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fund_reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fund_incomes" (
    "id" TEXT NOT NULL,
    "reportId" TEXT NOT NULL,
    "category" "IncomeCategory" NOT NULL,
    "subcategory" TEXT,
    "source" TEXT,
    "amount" BIGINT NOT NULL,
    "date" TIMESTAMP(3),
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fund_incomes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fund_expenditures" (
    "id" TEXT NOT NULL,
    "reportId" TEXT NOT NULL,
    "category" "ExpenditureCategory" NOT NULL,
    "subcategory" TEXT,
    "recipient" TEXT,
    "amount" BIGINT NOT NULL,
    "date" TIMESTAMP(3),
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fund_expenditures_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "policies" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "partyId" TEXT,
    "content" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "gitRef" TEXT,
    "status" "PolicyStatus" NOT NULL DEFAULT 'DRAFT',
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "policies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "policy_proposals" (
    "id" TEXT NOT NULL,
    "policyId" TEXT NOT NULL,
    "authorId" TEXT,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "diff" TEXT,
    "status" "ProposalStatus" NOT NULL DEFAULT 'OPEN',
    "gitPrUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "policy_proposals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "diet_sessions" (
    "id" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "type" "SessionType" NOT NULL,
    "startDate" TIMESTAMP(3) NOT NULL,
    "endDate" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "diet_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bills" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "summary" TEXT,
    "fullText" TEXT,
    "proposer" TEXT,
    "category" TEXT,
    "status" "BillStatus" NOT NULL DEFAULT 'SUBMITTED',
    "submittedAt" TIMESTAMP(3),
    "passedAt" TIMESTAMP(3),
    "sourceUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "bills_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "votes" (
    "id" TEXT NOT NULL,
    "billId" TEXT NOT NULL,
    "politicianId" TEXT NOT NULL,
    "voteType" "VoteType" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "votes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "discussions" (
    "id" TEXT NOT NULL,
    "billId" TEXT NOT NULL,
    "authorId" TEXT,
    "content" TEXT NOT NULL,
    "stance" "Stance",
    "parentId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "discussions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "elections" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "chamber" "Chamber" NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "totalSeats" INTEGER NOT NULL,
    "districtSeats" INTEGER,
    "proportionalSeats" INTEGER,
    "turnout" DOUBLE PRECISION,
    "sourceUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "elections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "election_results" (
    "id" TEXT NOT NULL,
    "electionId" TEXT NOT NULL,
    "partyId" TEXT NOT NULL,
    "seatsWon" INTEGER NOT NULL,
    "districtSeats" INTEGER,
    "proportionalSeats" INTEGER,
    "totalVotes" BIGINT,
    "voteShare" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "election_results_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cultural_budgets" (
    "id" TEXT NOT NULL,
    "fiscalYear" INTEGER NOT NULL,
    "category" "CulturalCategory" NOT NULL,
    "amount" BIGINT NOT NULL,
    "description" TEXT,
    "sourceUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cultural_budgets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cultural_programs" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" "CulturalCategory" NOT NULL,
    "description" TEXT NOT NULL,
    "budget" BIGINT,
    "startYear" INTEGER NOT NULL,
    "endYear" INTEGER,
    "targetGroup" TEXT,
    "ministry" TEXT NOT NULL DEFAULT '文化庁',
    "sourceUrl" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "cultural_programs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cultural_stances" (
    "id" TEXT NOT NULL,
    "partyId" TEXT NOT NULL,
    "topic" TEXT NOT NULL,
    "stance" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "manifesto" TEXT,
    "year" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cultural_stances_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "social_security_budgets" (
    "id" TEXT NOT NULL,
    "fiscalYear" INTEGER NOT NULL,
    "category" "SocialSecurityCategory" NOT NULL,
    "amount" BIGINT NOT NULL,
    "description" TEXT,
    "sourceUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "social_security_budgets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "welfare_stats" (
    "id" TEXT NOT NULL,
    "prefectureId" TEXT NOT NULL,
    "fiscalYear" INTEGER NOT NULL,
    "category" "SocialSecurityCategory" NOT NULL,
    "value" DOUBLE PRECISION NOT NULL,
    "unit" TEXT NOT NULL,
    "indicator" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "welfare_stats_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "social_security_programs" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" "SocialSecurityCategory" NOT NULL,
    "description" TEXT NOT NULL,
    "eligibility" TEXT,
    "benefit" TEXT,
    "budget" BIGINT,
    "recipients" INTEGER,
    "startYear" INTEGER,
    "lastReformed" INTEGER,
    "sourceUrl" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "social_security_programs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "social_security_stances" (
    "id" TEXT NOT NULL,
    "partyId" TEXT NOT NULL,
    "topic" TEXT NOT NULL,
    "stance" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "manifesto" TEXT,
    "year" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "social_security_stances_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bl_topics" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "billId" TEXT,
    "phase" "BLPhase" NOT NULL DEFAULT 'OPEN',
    "quorumThreshold" DOUBLE PRECISION NOT NULL DEFAULT 0.6,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "bl_topics_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bl_opinions" (
    "id" TEXT NOT NULL,
    "topicId" TEXT NOT NULL,
    "authorId" TEXT,
    "content" TEXT NOT NULL,
    "stance" "Stance",
    "embedding" DOUBLE PRECISION[],
    "fitness" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "clusterId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "bl_opinions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bl_supports" (
    "id" TEXT NOT NULL,
    "opinionId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "weight" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bl_supports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bl_arguments" (
    "id" TEXT NOT NULL,
    "opinionId" TEXT NOT NULL,
    "type" "BLArgumentType" NOT NULL,
    "content" TEXT NOT NULL,
    "confidence" DOUBLE PRECISION NOT NULL DEFAULT 0.5,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bl_arguments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bl_argument_edges" (
    "id" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,
    "targetId" TEXT NOT NULL,
    "relation" "BLEdgeRelation" NOT NULL,
    "weight" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bl_argument_edges_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bl_pheromones" (
    "id" TEXT NOT NULL,
    "opinionId" TEXT NOT NULL,
    "intensity" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
    "quality" DOUBLE PRECISION NOT NULL DEFAULT 0.5,
    "decayRate" DOUBLE PRECISION NOT NULL DEFAULT 0.01,
    "lastUpdated" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bl_pheromones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bl_clusters" (
    "id" TEXT NOT NULL,
    "topicId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "centroid" DOUBLE PRECISION[],
    "size" INTEGER NOT NULL DEFAULT 0,
    "color" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "bl_clusters_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bl_ecosystem_snapshots" (
    "id" TEXT NOT NULL,
    "topicId" TEXT NOT NULL,
    "phase" "BLPhase" NOT NULL,
    "totalOpinions" INTEGER NOT NULL,
    "totalSupports" INTEGER NOT NULL,
    "shannonIndex" DOUBLE PRECISION NOT NULL,
    "dominantCluster" TEXT,
    "avgFitness" DOUBLE PRECISION NOT NULL,
    "avgPheromone" DOUBLE PRECISION NOT NULL,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bl_ecosystem_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pv_statements" (
    "id" TEXT NOT NULL,
    "politicianId" TEXT NOT NULL,
    "source" "StatementSource" NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "summary" TEXT,
    "spokenAt" TIMESTAMP(3) NOT NULL,
    "meetingName" TEXT,
    "sourceUrl" TEXT,
    "sourceId" TEXT,
    "embedding" DOUBLE PRECISION[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pv_statements_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "parties_name_key" ON "parties"("name");

-- CreateIndex
CREATE UNIQUE INDEX "prefectures_code_key" ON "prefectures"("code");

-- CreateIndex
CREATE UNIQUE INDEX "prefectures_name_key" ON "prefectures"("name");

-- CreateIndex
CREATE UNIQUE INDEX "fund_reports_organizationId_fiscalYear_key" ON "fund_reports"("organizationId", "fiscalYear");

-- CreateIndex
CREATE UNIQUE INDEX "votes_billId_politicianId_key" ON "votes"("billId", "politicianId");

-- CreateIndex
CREATE UNIQUE INDEX "elections_chamber_date_key" ON "elections"("chamber", "date");

-- CreateIndex
CREATE UNIQUE INDEX "election_results_electionId_partyId_key" ON "election_results"("electionId", "partyId");

-- CreateIndex
CREATE UNIQUE INDEX "cultural_budgets_fiscalYear_category_key" ON "cultural_budgets"("fiscalYear", "category");

-- CreateIndex
CREATE UNIQUE INDEX "cultural_stances_partyId_topic_year_key" ON "cultural_stances"("partyId", "topic", "year");

-- CreateIndex
CREATE UNIQUE INDEX "social_security_budgets_fiscalYear_category_key" ON "social_security_budgets"("fiscalYear", "category");

-- CreateIndex
CREATE UNIQUE INDEX "welfare_stats_prefectureId_fiscalYear_category_indicator_key" ON "welfare_stats"("prefectureId", "fiscalYear", "category", "indicator");

-- CreateIndex
CREATE UNIQUE INDEX "social_security_stances_partyId_topic_year_key" ON "social_security_stances"("partyId", "topic", "year");

-- CreateIndex
CREATE UNIQUE INDEX "bl_supports_opinionId_userId_key" ON "bl_supports"("opinionId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "bl_argument_edges_sourceId_targetId_key" ON "bl_argument_edges"("sourceId", "targetId");

-- CreateIndex
CREATE INDEX "pv_statements_politicianId_spokenAt_idx" ON "pv_statements"("politicianId", "spokenAt");

-- CreateIndex
CREATE INDEX "pv_statements_spokenAt_idx" ON "pv_statements"("spokenAt");

-- CreateIndex
CREATE UNIQUE INDEX "pv_statements_source_sourceId_key" ON "pv_statements"("source", "sourceId");

-- AddForeignKey
ALTER TABLE "politicians" ADD CONSTRAINT "politicians_partyId_fkey" FOREIGN KEY ("partyId") REFERENCES "parties"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "politicians" ADD CONSTRAINT "politicians_prefectureId_fkey" FOREIGN KEY ("prefectureId") REFERENCES "prefectures"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "political_organizations" ADD CONSTRAINT "political_organizations_partyId_fkey" FOREIGN KEY ("partyId") REFERENCES "parties"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "political_organizations" ADD CONSTRAINT "political_organizations_politicianId_fkey" FOREIGN KEY ("politicianId") REFERENCES "politicians"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fund_reports" ADD CONSTRAINT "fund_reports_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "political_organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fund_reports" ADD CONSTRAINT "fund_reports_politicianId_fkey" FOREIGN KEY ("politicianId") REFERENCES "politicians"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fund_incomes" ADD CONSTRAINT "fund_incomes_reportId_fkey" FOREIGN KEY ("reportId") REFERENCES "fund_reports"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fund_expenditures" ADD CONSTRAINT "fund_expenditures_reportId_fkey" FOREIGN KEY ("reportId") REFERENCES "fund_reports"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "policies" ADD CONSTRAINT "policies_partyId_fkey" FOREIGN KEY ("partyId") REFERENCES "parties"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "policy_proposals" ADD CONSTRAINT "policy_proposals_policyId_fkey" FOREIGN KEY ("policyId") REFERENCES "policies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bills" ADD CONSTRAINT "bills_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "diet_sessions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "votes" ADD CONSTRAINT "votes_billId_fkey" FOREIGN KEY ("billId") REFERENCES "bills"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "votes" ADD CONSTRAINT "votes_politicianId_fkey" FOREIGN KEY ("politicianId") REFERENCES "politicians"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "discussions" ADD CONSTRAINT "discussions_billId_fkey" FOREIGN KEY ("billId") REFERENCES "bills"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "discussions" ADD CONSTRAINT "discussions_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "discussions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "election_results" ADD CONSTRAINT "election_results_electionId_fkey" FOREIGN KEY ("electionId") REFERENCES "elections"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "election_results" ADD CONSTRAINT "election_results_partyId_fkey" FOREIGN KEY ("partyId") REFERENCES "parties"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cultural_stances" ADD CONSTRAINT "cultural_stances_partyId_fkey" FOREIGN KEY ("partyId") REFERENCES "parties"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "welfare_stats" ADD CONSTRAINT "welfare_stats_prefectureId_fkey" FOREIGN KEY ("prefectureId") REFERENCES "prefectures"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "social_security_stances" ADD CONSTRAINT "social_security_stances_partyId_fkey" FOREIGN KEY ("partyId") REFERENCES "parties"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bl_topics" ADD CONSTRAINT "bl_topics_billId_fkey" FOREIGN KEY ("billId") REFERENCES "bills"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bl_opinions" ADD CONSTRAINT "bl_opinions_topicId_fkey" FOREIGN KEY ("topicId") REFERENCES "bl_topics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bl_opinions" ADD CONSTRAINT "bl_opinions_clusterId_fkey" FOREIGN KEY ("clusterId") REFERENCES "bl_clusters"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bl_supports" ADD CONSTRAINT "bl_supports_opinionId_fkey" FOREIGN KEY ("opinionId") REFERENCES "bl_opinions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bl_arguments" ADD CONSTRAINT "bl_arguments_opinionId_fkey" FOREIGN KEY ("opinionId") REFERENCES "bl_opinions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bl_argument_edges" ADD CONSTRAINT "bl_argument_edges_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "bl_arguments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bl_argument_edges" ADD CONSTRAINT "bl_argument_edges_targetId_fkey" FOREIGN KEY ("targetId") REFERENCES "bl_arguments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bl_pheromones" ADD CONSTRAINT "bl_pheromones_opinionId_fkey" FOREIGN KEY ("opinionId") REFERENCES "bl_opinions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bl_clusters" ADD CONSTRAINT "bl_clusters_topicId_fkey" FOREIGN KEY ("topicId") REFERENCES "bl_topics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bl_ecosystem_snapshots" ADD CONSTRAINT "bl_ecosystem_snapshots_topicId_fkey" FOREIGN KEY ("topicId") REFERENCES "bl_topics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pv_statements" ADD CONSTRAINT "pv_statements_politicianId_fkey" FOREIGN KEY ("politicianId") REFERENCES "politicians"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
