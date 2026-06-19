-- DropIndex
DROP INDEX "Medicao_atletaId_categoriaId_data_key";

-- AlterTable
ALTER TABLE "Medicao" ADD COLUMN     "metric" "TipoMedicao" NOT NULL DEFAULT 'TOF';

-- CreateIndex
CREATE UNIQUE INDEX "Medicao_atletaId_categoriaId_metric_data_key" ON "Medicao"("atletaId", "categoriaId", "metric", "data");
