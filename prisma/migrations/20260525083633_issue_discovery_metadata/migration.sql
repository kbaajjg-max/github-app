ALTER TABLE "Bounty" ADD COLUMN "issueTitle" TEXT;
ALTER TABLE "Bounty" ADD COLUMN "issueUrl" TEXT;
ALTER TABLE "Bounty" ADD COLUMN "issueState" TEXT;
ALTER TABLE "Bounty" ADD COLUMN "issueExcerpt" TEXT;
ALTER TABLE "Bounty" ADD COLUMN "issueCreatedAt" TIMESTAMP(3);
ALTER TABLE "Bounty" ADD COLUMN "issueUpdatedAt" TIMESTAMP(3);
