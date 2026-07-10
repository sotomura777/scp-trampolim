-- DropForeignKey
ALTER TABLE "Medicao" DROP CONSTRAINT "Medicao_atletaId_fkey";

-- DropForeignKey
ALTER TABLE "Medicao" DROP CONSTRAINT "Medicao_categoriaId_fkey";

-- AlterTable
ALTER TABLE "Passagem" ADD COLUMN     "medicao" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "metricaMedicao" "TipoMedicao";

-- DropTable
DROP TABLE "CategoriaMedicao";

-- DropTable
DROP TABLE "Medicao";

-- CreateTable
CREATE TABLE "TempoPassagem" (
    "id" TEXT NOT NULL,
    "atletaId" TEXT NOT NULL,
    "passagemId" TEXT NOT NULL,
    "data" TIMESTAMP(3) NOT NULL,
    "valor" DOUBLE PRECISION NOT NULL,
    "sessaoId" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TempoPassagem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "TempoPassagem_atletaId_passagemId_data_key" ON "TempoPassagem"("atletaId", "passagemId", "data");

-- AddForeignKey
ALTER TABLE "TempoPassagem" ADD CONSTRAINT "TempoPassagem_atletaId_fkey" FOREIGN KEY ("atletaId") REFERENCES "Atleta"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TempoPassagem" ADD CONSTRAINT "TempoPassagem_passagemId_fkey" FOREIGN KEY ("passagemId") REFERENCES "Passagem"("id") ON DELETE CASCADE ON UPDATE CASCADE;
