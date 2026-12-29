-- DropIndex
DROP INDEX "Business_invoicePrefix_key";

-- AlterTable
ALTER TABLE "Business" ADD COLUMN     "ownerId" TEXT NOT NULL;

-- AlterTable
ALTER TABLE "Invoice" ALTER COLUMN "invoiceNumber" DROP NOT NULL,
ALTER COLUMN "clientName" DROP NOT NULL,
ALTER COLUMN "subtotal" SET DEFAULT 0,
ALTER COLUMN "totalCgst" SET DEFAULT 0,
ALTER COLUMN "totalSgst" SET DEFAULT 0,
ALTER COLUMN "totalIgst" SET DEFAULT 0,
ALTER COLUMN "totalTax" SET DEFAULT 0,
ALTER COLUMN "totalAmount" SET DEFAULT 0;

-- AlterTable
ALTER TABLE "InvoiceItem" ADD COLUMN     "totalTax" DECIMAL(12,2) NOT NULL DEFAULT 0,
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL,
ALTER COLUMN "taxableAmount" SET DEFAULT 0,
ALTER COLUMN "cgstAmount" SET DEFAULT 0,
ALTER COLUMN "sgstAmount" SET DEFAULT 0,
ALTER COLUMN "igstAmount" SET DEFAULT 0,
ALTER COLUMN "totalAmount" SET DEFAULT 0;

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "Business_ownerId_idx" ON "Business"("ownerId");

-- CreateIndex
CREATE UNIQUE INDEX "Business_ownerId_invoicePrefix_key" ON "Business"("ownerId", "invoicePrefix");

-- CreateIndex
CREATE INDEX "Client_name_idx" ON "Client"("name");

-- CreateIndex
CREATE INDEX "Client_gstin_idx" ON "Client"("gstin");

-- CreateIndex
CREATE INDEX "Product_isActive_idx" ON "Product"("isActive");

-- CreateIndex
CREATE INDEX "Product_name_idx" ON "Product"("name");

-- AddForeignKey
ALTER TABLE "Business" ADD CONSTRAINT "Business_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
