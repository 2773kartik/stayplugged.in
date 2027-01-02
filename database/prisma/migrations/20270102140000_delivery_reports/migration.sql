-- CreateEnum
CREATE TYPE "DeliveryReport" AS ENUM ('DELIVERED', 'BOUNCED', 'SUPPRESSED', 'SPAM', 'FAILED');

-- AlterTable
ALTER TABLE "EmailLog" ADD COLUMN     "messageId" TEXT,
ADD COLUMN     "report" "DeliveryReport",
ADD COLUMN     "reportDetail" TEXT,
ADD COLUMN     "reportedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "NewsletterDelivery" ADD COLUMN     "messageId" TEXT,
ADD COLUMN     "report" "DeliveryReport",
ADD COLUMN     "reportDetail" TEXT,
ADD COLUMN     "reportedAt" TIMESTAMP(3);

-- CreateIndex
CREATE UNIQUE INDEX "EmailLog_messageId_key" ON "EmailLog"("messageId");

-- CreateIndex
CREATE UNIQUE INDEX "NewsletterDelivery_messageId_key" ON "NewsletterDelivery"("messageId");
