-- AlterEnum
ALTER TYPE "TipoPassagem" ADD VALUE 'MEDICAO';

-- AlterTable
ALTER TABLE "Passagem" DROP COLUMN "medicao";

