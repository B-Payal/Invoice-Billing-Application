-- CreateEnum
CREATE TYPE "InvoiceTemplate" AS ENUM ('classic', 'modern', 'compact');

-- DropIndex
DROP INDEX "Client_gstin_idx";

-- DropIndex
DROP INDEX "Client_name_idx";

-- DropIndex
DROP INDEX "Product_isActive_idx";

-- DropIndex
DROP INDEX "Product_name_idx";

-- DropIndex
DROP INDEX "Product_sku_key";

-- AlterTable
ALTER TABLE "Business" ADD COLUMN     "accentColor" TEXT NOT NULL DEFAULT '#1e293b',
ADD COLUMN     "bankAccountNumber" TEXT,
ADD COLUMN     "bankBranch" TEXT,
ADD COLUMN     "bankIfsc" TEXT,
ADD COLUMN     "bankName" TEXT,
ADD COLUMN     "invoiceTemplate" "InvoiceTemplate" NOT NULL DEFAULT 'classic',
ADD COLUMN     "signatoryLabel" TEXT,
ADD COLUMN     "upiId" TEXT;

-- AlterTable
ALTER TABLE "Client" ADD COLUMN     "isActive" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "ownerId" TEXT NOT NULL;

-- AlterTable
ALTER TABLE "Invoice" ADD COLUMN     "amountInWords" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "businessAccentColor" TEXT NOT NULL DEFAULT '#1e293b',
ADD COLUMN     "businessBankAccountNumber" TEXT,
ADD COLUMN     "businessBankBranch" TEXT,
ADD COLUMN     "businessBankIfsc" TEXT,
ADD COLUMN     "businessBankName" TEXT,
ADD COLUMN     "businessEmail" TEXT,
ADD COLUMN     "businessLogo" TEXT,
ADD COLUMN     "businessPhone" TEXT,
ADD COLUMN     "businessSignatoryLabel" TEXT,
ADD COLUMN     "businessTemplate" "InvoiceTemplate" NOT NULL DEFAULT 'classic',
ADD COLUMN     "businessTerms" TEXT,
ADD COLUMN     "businessUpiId" TEXT,
ADD COLUMN     "cancellationReason" TEXT,
ADD COLUMN     "cancelledAt" TIMESTAMP(3),
ADD COLUMN     "cgstRate" DECIMAL(5,2) NOT NULL DEFAULT 9,
ADD COLUMN     "sgstRate" DECIMAL(5,2) NOT NULL DEFAULT 9;

-- AlterTable
ALTER TABLE "InvoiceItem" ALTER COLUMN "gstRate" SET DEFAULT 18;

-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "ownerId" TEXT NOT NULL,
ALTER COLUMN "defaultGstRate" SET DEFAULT 18;

-- CreateIndex
CREATE INDEX "Client_ownerId_isActive_idx" ON "Client"("ownerId", "isActive");

-- CreateIndex
CREATE INDEX "Client_ownerId_name_idx" ON "Client"("ownerId", "name");

-- CreateIndex
CREATE INDEX "Client_ownerId_gstin_idx" ON "Client"("ownerId", "gstin");

-- CreateIndex
CREATE INDEX "Product_ownerId_isActive_idx" ON "Product"("ownerId", "isActive");

-- CreateIndex
CREATE INDEX "Product_ownerId_name_idx" ON "Product"("ownerId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "Product_ownerId_sku_key" ON "Product"("ownerId", "sku");

-- AddForeignKey
ALTER TABLE "Product" ADD CONSTRAINT "Product_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Client" ADD CONSTRAINT "Client_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
