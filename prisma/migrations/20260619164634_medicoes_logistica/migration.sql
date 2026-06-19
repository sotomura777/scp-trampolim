-- CreateEnum
CREATE TYPE "TipoMedicao" AS ENUM ('TOF', 'CRONOMETRO');

-- AlterTable
ALTER TABLE "InscricaoCompeticao" ADD COLUMN     "diaProva" TIMESTAMP(3),
ADD COLUMN     "grupo" TEXT,
ADD COLUMN     "horaAquecimento" TEXT,
ADD COLUMN     "horaProva" TEXT;

-- CreateTable
CREATE TABLE "CategoriaMedicao" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "tipo" "TipoMedicao" NOT NULL DEFAULT 'TOF',
    "ordem" INTEGER NOT NULL DEFAULT 0,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CategoriaMedicao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Medicao" (
    "id" TEXT NOT NULL,
    "atletaId" TEXT NOT NULL,
    "categoriaId" TEXT NOT NULL,
    "data" TIMESTAMP(3) NOT NULL,
    "valor" DOUBLE PRECISION NOT NULL,
    "sessaoId" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Medicao_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Medicao_atletaId_categoriaId_data_key" ON "Medicao"("atletaId", "categoriaId", "data");

-- AddForeignKey
ALTER TABLE "Medicao" ADD CONSTRAINT "Medicao_atletaId_fkey" FOREIGN KEY ("atletaId") REFERENCES "Atleta"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Medicao" ADD CONSTRAINT "Medicao_categoriaId_fkey" FOREIGN KEY ("categoriaId") REFERENCES "CategoriaMedicao"("id") ON DELETE CASCADE ON UPDATE CASCADE;
