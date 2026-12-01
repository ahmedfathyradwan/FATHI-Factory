-- CreateEnum
CREATE TYPE "OrderStatus" AS ENUM ('OPEN', 'DONE', 'CANCELLED');

-- CreateEnum
CREATE TYPE "MovementType" AS ENUM ('RECEIVE', 'CONSUME', 'ADJUST');

-- CreateTable
CREATE TABLE "Company" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "Company_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CanSize" (
    "id" SERIAL NOT NULL,
    "label" TEXT NOT NULL,
    "sortValue" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "CanSize_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CanType" (
    "id" SERIAL NOT NULL,
    "companyId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "sizeId" INTEGER NOT NULL,
    "stockCans" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "CanType_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Order" (
    "id" SERIAL NOT NULL,
    "canTypeId" INTEGER NOT NULL,
    "quantityCans" INTEGER NOT NULL,
    "orderDate" TIMESTAMP(3) NOT NULL,
    "status" "OrderStatus" NOT NULL DEFAULT 'OPEN',
    "inPrinting" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "Order_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StockMovement" (
    "id" SERIAL NOT NULL,
    "canTypeId" INTEGER NOT NULL,
    "type" "MovementType" NOT NULL,
    "sheets" INTEGER,
    "cansPerSheet" INTEGER,
    "cans" INTEGER NOT NULL,
    "orderId" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StockMovement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "User" (
    "id" SERIAL NOT NULL,
    "username" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Setting" (
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,

    CONSTRAINT "Setting_pkey" PRIMARY KEY ("key")
);

-- CreateIndex
CREATE UNIQUE INDEX "Company_name_key" ON "Company"("name");

-- CreateIndex
CREATE UNIQUE INDEX "CanSize_label_key" ON "CanSize"("label");

-- CreateIndex
CREATE UNIQUE INDEX "CanType_companyId_name_sizeId_key" ON "CanType"("companyId", "name", "sizeId");

-- CreateIndex
CREATE INDEX "Order_status_idx" ON "Order"("status");

-- CreateIndex
CREATE INDEX "StockMovement_canTypeId_idx" ON "StockMovement"("canTypeId");

-- CreateIndex
CREATE UNIQUE INDEX "User_username_key" ON "User"("username");

-- طلب مفتوح واحد فقط لكل نوع عبوة (فهرس فريد جزئي)
CREATE UNIQUE INDEX "one_open_order_per_type" ON "Order"("canTypeId") WHERE "status" = 'OPEN';

-- AddForeignKey
ALTER TABLE "CanType" ADD CONSTRAINT "CanType_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CanType" ADD CONSTRAINT "CanType_sizeId_fkey" FOREIGN KEY ("sizeId") REFERENCES "CanSize"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_canTypeId_fkey" FOREIGN KEY ("canTypeId") REFERENCES "CanType"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockMovement" ADD CONSTRAINT "StockMovement_canTypeId_fkey" FOREIGN KEY ("canTypeId") REFERENCES "CanType"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
