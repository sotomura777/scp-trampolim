-- CreateEnum
CREATE TYPE "TipoEtapa" AS ENUM ('DRILL', 'EDUCATIVO', 'EXERCICIO', 'PROGRESSAO', 'SALTO_COMPLETO');

-- CreateEnum
CREATE TYPE "EstadoPasso" AS ENUM ('A_TREINAR', 'DOMINADO', 'REVISITAR');

-- AlterTable
ALTER TABLE "Salto" ADD COLUMN     "notasAprendizagem" TEXT;

-- CreateTable
CREATE TABLE "EtapaAprendizagem" (
    "id" TEXT NOT NULL,
    "saltoId" TEXT NOT NULL,
    "ordem" INTEGER NOT NULL DEFAULT 0,
    "titulo" TEXT NOT NULL,
    "tipo" "TipoEtapa" NOT NULL DEFAULT 'DRILL',
    "descricao" TEXT,
    "obrigatorio" BOOLEAN NOT NULL DEFAULT false,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EtapaAprendizagem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PassoAtleta" (
    "id" TEXT NOT NULL,
    "aprendizagemId" TEXT NOT NULL,
    "etapaId" TEXT,
    "tituloCustom" TEXT,
    "ordem" INTEGER NOT NULL DEFAULT 0,
    "estado" "EstadoPasso" NOT NULL DEFAULT 'A_TREINAR',
    "notas" TEXT,
    "data" TIMESTAMP(3),
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PassoAtleta_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "EtapaAprendizagem_saltoId_idx" ON "EtapaAprendizagem"("saltoId");

-- CreateIndex
CREATE INDEX "PassoAtleta_aprendizagemId_idx" ON "PassoAtleta"("aprendizagemId");

-- CreateIndex
CREATE INDEX "PassoAtleta_etapaId_idx" ON "PassoAtleta"("etapaId");

-- AddForeignKey
ALTER TABLE "EtapaAprendizagem" ADD CONSTRAINT "EtapaAprendizagem_saltoId_fkey" FOREIGN KEY ("saltoId") REFERENCES "Salto"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PassoAtleta" ADD CONSTRAINT "PassoAtleta_aprendizagemId_fkey" FOREIGN KEY ("aprendizagemId") REFERENCES "SaltoAprendizagem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PassoAtleta" ADD CONSTRAINT "PassoAtleta_etapaId_fkey" FOREIGN KEY ("etapaId") REFERENCES "EtapaAprendizagem"("id") ON DELETE SET NULL ON UPDATE CASCADE;
