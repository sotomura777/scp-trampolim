-- AlterTable
ALTER TABLE "Equipa" ADD COLUMN     "categoria" "CategoriaComp";

-- AlterTable
ALTER TABLE "Serie" ADD COLUMN     "parId" TEXT,
ADD COLUMN     "parSlot" INTEGER;

-- AddForeignKey
ALTER TABLE "Serie" ADD CONSTRAINT "Serie_parId_fkey" FOREIGN KEY ("parId") REFERENCES "Par"("id") ON DELETE CASCADE ON UPDATE CASCADE;

