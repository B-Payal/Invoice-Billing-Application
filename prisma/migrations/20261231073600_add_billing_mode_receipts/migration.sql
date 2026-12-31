-- CreateEnum
CREATE TYPE "BillingMode" AS ENUM ('WITH_GST', 'WITHOUT_GST');

-- DropIndex
DROP INDEX "Invoice_businessId_invoiceNumber_key";

-- AlterTable
ALTER TABLE "Business" ADD COLUMN     "nextGstSequence" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "nextReceiptSequence" INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE "Invoice" ADD COLUMN     "billingMode" "BillingMode" NOT NULL DEFAULT 'WITH_GST',
ADD COLUMN     "discountAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
ADD COLUMN     "discountLabel" TEXT,
ADD COLUMN     "hasDiscount" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "includeWarranty" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "warrantyText" TEXT;

-- CreateIndex
CREATE INDEX "Invoice_businessId_billingMode_invoiceDate_idx" ON "Invoice"("businessId", "billingMode", "invoiceDate");

-- CreateIndex
CREATE UNIQUE INDEX "Invoice_businessId_billingMode_invoiceNumber_key" ON "Invoice"("businessId", "billingMode", "invoiceNumber");
