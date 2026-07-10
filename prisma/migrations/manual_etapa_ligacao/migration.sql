-- AlterTable
ALTER TABLE "EtapaAprendizagem" ADD COLUMN     "posX" DOUBLE PRECISION,
ADD COLUMN     "posY" DOUBLE PRECISION;

-- CreateTable
CREATE TABLE "EtapaLigacao" (
    "id" TEXT NOT NULL,
    "saltoId" TEXT NOT NULL,
    "deId" TEXT NOT NULL,
    "paraId" TEXT NOT NULL,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EtapaLigacao_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "EtapaLigacao_saltoId_idx" ON "EtapaLigacao"("saltoId");

-- CreateIndex
CREATE UNIQUE INDEX "EtapaLigacao_deId_paraId_key" ON "EtapaLigacao"("deId", "paraId");

-- AddForeignKey
ALTER TABLE "EtapaLigacao" ADD CONSTRAINT "EtapaLigacao_deId_fkey" FOREIGN KEY ("deId") REFERENCES "EtapaAprendizagem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EtapaLigacao" ADD CONSTRAINT "EtapaLigacao_paraId_fkey" FOREIGN KEY ("paraId") REFERENCES "EtapaAprendizagem"("id") ON DELETE CASCADE ON UPDATE CASCADE;
