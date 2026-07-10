-- CreateEnum
CREATE TYPE "FamiliaSalto" AS ENUM ('FRENTE', 'ATRAS', 'PIRUETAS', 'MULTIPLOS');

-- CreateEnum
CREATE TYPE "CategoriaBloco" AS ENUM ('PROGRESSAO', 'DRILL', 'REQUISITO', 'FISICO');

-- AlterTable
ALTER TABLE "Salto" ADD COLUMN     "familia" "FamiliaSalto",
ADD COLUMN     "tier" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "BlocoEtapa" (
    "id" TEXT NOT NULL,
    "etapaId" TEXT NOT NULL,
    "ordem" INTEGER NOT NULL DEFAULT 0,
    "categoria" "CategoriaBloco" NOT NULL DEFAULT 'PROGRESSAO',
    "nome" TEXT NOT NULL,
    "descricao" TEXT,
    "criterio" TEXT,
    "obrigatorio" BOOLEAN NOT NULL DEFAULT true,
    "viaGrupo" INTEGER,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BlocoEtapa_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProgressoBloco" (
    "id" TEXT NOT NULL,
    "atletaId" TEXT NOT NULL,
    "blocoId" TEXT NOT NULL,
    "concluido" BOOLEAN NOT NULL DEFAULT true,
    "data" TIMESTAMP(3),
    "notas" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProgressoBloco_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "BlocoEtapa_etapaId_idx" ON "BlocoEtapa"("etapaId");

-- CreateIndex
CREATE INDEX "ProgressoBloco_atletaId_idx" ON "ProgressoBloco"("atletaId");

-- CreateIndex
CREATE INDEX "ProgressoBloco_blocoId_idx" ON "ProgressoBloco"("blocoId");

-- CreateIndex
CREATE UNIQUE INDEX "ProgressoBloco_atletaId_blocoId_key" ON "ProgressoBloco"("atletaId", "blocoId");

-- AddForeignKey
ALTER TABLE "BlocoEtapa" ADD CONSTRAINT "BlocoEtapa_etapaId_fkey" FOREIGN KEY ("etapaId") REFERENCES "EtapaAprendizagem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProgressoBloco" ADD CONSTRAINT "ProgressoBloco_atletaId_fkey" FOREIGN KEY ("atletaId") REFERENCES "Atleta"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProgressoBloco" ADD CONSTRAINT "ProgressoBloco_blocoId_fkey" FOREIGN KEY ("blocoId") REFERENCES "BlocoEtapa"("id") ON DELETE CASCADE ON UPDATE CASCADE;
