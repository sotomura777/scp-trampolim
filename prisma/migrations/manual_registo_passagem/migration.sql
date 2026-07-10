-- CreateEnum
CREATE TYPE "FormatoPassagem" AS ENUM ('SALTO', 'SEQUENCIA', 'SERIE', 'PARTE_SERIE', 'MEDICAO');

-- CreateTable
CREATE TABLE "RegistoPassagem" (
    "id" TEXT NOT NULL,
    "sessaoId" TEXT NOT NULL,
    "atletaId" TEXT NOT NULL,
    "ordem" INTEGER NOT NULL DEFAULT 0,
    "rotulo" TEXT NOT NULL,
    "formato" "FormatoPassagem" NOT NULL DEFAULT 'SEQUENCIA',
    "extra" BOOLEAN NOT NULL DEFAULT false,
    "serieId" TEXT,
    "serieSlot" INTEGER,
    "passagemId" TEXT,
    "vezes" INTEGER NOT NULL DEFAULT 1,
    "saltos" JSONB,
    "falhou" BOOLEAN NOT NULL DEFAULT false,
    "ddTotal" DOUBLE PRECISION,
    "tempo" DOUBLE PRECISION,
    "tempoMetric" "TipoMedicao",
    "notas" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RegistoPassagem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "RegistoPassagem_sessaoId_idx" ON "RegistoPassagem"("sessaoId");

-- CreateIndex
CREATE INDEX "RegistoPassagem_atletaId_idx" ON "RegistoPassagem"("atletaId");

-- CreateIndex
CREATE INDEX "RegistoPassagem_serieId_idx" ON "RegistoPassagem"("serieId");

-- AddForeignKey
ALTER TABLE "RegistoPassagem" ADD CONSTRAINT "RegistoPassagem_sessaoId_fkey" FOREIGN KEY ("sessaoId") REFERENCES "Sessao"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RegistoPassagem" ADD CONSTRAINT "RegistoPassagem_atletaId_fkey" FOREIGN KEY ("atletaId") REFERENCES "Atleta"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RegistoPassagem" ADD CONSTRAINT "RegistoPassagem_serieId_fkey" FOREIGN KEY ("serieId") REFERENCES "Serie"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RegistoPassagem" ADD CONSTRAINT "RegistoPassagem_passagemId_fkey" FOREIGN KEY ("passagemId") REFERENCES "Passagem"("id") ON DELETE SET NULL ON UPDATE CASCADE;
