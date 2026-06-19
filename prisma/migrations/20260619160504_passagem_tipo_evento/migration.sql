-- CreateEnum
CREATE TYPE "TipoPassagem" AS ENUM ('TECNICA', 'RESISTENCIA', 'PARTE_SERIE');

-- CreateEnum
CREATE TYPE "TipoEvento" AS ENUM ('ESTAGIO', 'AVALIACAO', 'OUTRO');

-- AlterTable
ALTER TABLE "Passagem" ADD COLUMN     "tipo" "TipoPassagem" NOT NULL DEFAULT 'PARTE_SERIE';

-- CreateTable
CREATE TABLE "Evento" (
    "id" TEXT NOT NULL,
    "titulo" TEXT NOT NULL,
    "tipo" "TipoEvento" NOT NULL DEFAULT 'ESTAGIO',
    "data" TIMESTAMP(3) NOT NULL,
    "dataFim" TIMESTAMP(3),
    "atletaId" TEXT,
    "cor" TEXT,
    "notas" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Evento_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "Evento" ADD CONSTRAINT "Evento_atletaId_fkey" FOREIGN KEY ("atletaId") REFERENCES "Atleta"("id") ON DELETE CASCADE ON UPDATE CASCADE;
