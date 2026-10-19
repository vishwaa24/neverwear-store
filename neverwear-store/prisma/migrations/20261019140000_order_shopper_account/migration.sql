ALTER TABLE "Order" ADD COLUMN "shopperAccountId" TEXT;

CREATE INDEX "Order_shopperAccountId_idx" ON "Order"("shopperAccountId");

ALTER TABLE "Order"
ADD CONSTRAINT "Order_shopperAccountId_fkey"
FOREIGN KEY ("shopperAccountId") REFERENCES "ShopperAccount"("id")
ON DELETE SET NULL ON UPDATE CASCADE;
