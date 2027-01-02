-- CreateEnum
CREATE TYPE "StoryFormat" AS ENUM ('SUMMARY', 'FULL');

-- AlterEnum
ALTER TYPE "EmailKind" ADD VALUE 'TEST';

-- AlterTable
ALTER TABLE "NewsletterArticle" ADD COLUMN     "format" "StoryFormat" NOT NULL DEFAULT 'SUMMARY';

-- AlterTable
ALTER TABLE "NewsletterIssue" ADD COLUMN     "introMd" TEXT NOT NULL DEFAULT '';
