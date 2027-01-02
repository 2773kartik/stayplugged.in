-- AlterTable
ALTER TABLE "Image" ADD COLUMN     "credit" TEXT,
ADD COLUMN     "smallUrl" TEXT,
ADD COLUMN     "uploadedById" TEXT;

-- AddForeignKey
ALTER TABLE "Image" ADD CONSTRAINT "Image_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
