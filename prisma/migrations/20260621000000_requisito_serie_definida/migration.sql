-- AlterEnum
ALTER TYPE "TipoRequisito" ADD VALUE 'SERIE_DEFINIDA';

-- AlterTable
ALTER TABLE "RequisitoNivel" ADD COLUMN     "serieId" TEXT;

-- AddForeignKey
ALTER TABLE "RequisitoNivel" ADD CONSTRAINT "RequisitoNivel_serieId_fkey" FOREIGN KEY ("serieId") REFERENCES "Serie"("id") ON DELETE SET NULL ON UPDATE CASCADE;

