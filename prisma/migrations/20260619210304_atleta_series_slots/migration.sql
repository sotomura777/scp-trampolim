-- CreateTable
CREATE TABLE "AtletaSerie" (
    "id" TEXT NOT NULL,
    "atletaId" TEXT NOT NULL,
    "slot" INTEGER NOT NULL,
    "serieId" TEXT NOT NULL,

    CONSTRAINT "AtletaSerie_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TempoSerie" (
    "id" TEXT NOT NULL,
    "atletaId" TEXT NOT NULL,
    "serieId" TEXT NOT NULL,
    "metric" "TipoMedicao" NOT NULL DEFAULT 'TOF',
    "data" TIMESTAMP(3) NOT NULL,
    "valor" DOUBLE PRECISION NOT NULL,
    "sessaoId" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TempoSerie_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AtletaSerie_atletaId_slot_key" ON "AtletaSerie"("atletaId", "slot");

-- CreateIndex
CREATE UNIQUE INDEX "TempoSerie_atletaId_serieId_metric_data_key" ON "TempoSerie"("atletaId", "serieId", "metric", "data");

-- AddForeignKey
ALTER TABLE "AtletaSerie" ADD CONSTRAINT "AtletaSerie_atletaId_fkey" FOREIGN KEY ("atletaId") REFERENCES "Atleta"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AtletaSerie" ADD CONSTRAINT "AtletaSerie_serieId_fkey" FOREIGN KEY ("serieId") REFERENCES "Serie"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TempoSerie" ADD CONSTRAINT "TempoSerie_atletaId_fkey" FOREIGN KEY ("atletaId") REFERENCES "Atleta"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TempoSerie" ADD CONSTRAINT "TempoSerie_serieId_fkey" FOREIGN KEY ("serieId") REFERENCES "Serie"("id") ON DELETE CASCADE ON UPDATE CASCADE;
