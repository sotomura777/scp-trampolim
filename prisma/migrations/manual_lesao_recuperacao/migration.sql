-- Lesão e recuperação
CREATE TYPE "GravidadeLesao" AS ENUM ('LEVE', 'MODERADA', 'GRAVE');
CREATE TYPE "EstadoLesao" AS ENUM ('ATIVA', 'RECUPERADO');
CREATE TYPE "EstadoFase" AS ENUM ('NAO_INICIADA', 'EM_CURSO', 'CONCLUIDA');
CREATE TYPE "ResponsavelPlano" AS ENUM ('FISIO', 'PREPARADOR');

CREATE TABLE "Lesao" (
  "id" TEXT NOT NULL,
  "atletaId" TEXT NOT NULL,
  "zona" TEXT NOT NULL,
  "descricao" TEXT,
  "gravidade" "GravidadeLesao" NOT NULL DEFAULT 'MODERADA',
  "dataInicio" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "dataPrevista" TIMESTAMP(3),
  "estado" "EstadoLesao" NOT NULL DEFAULT 'ATIVA',
  "dataRecuperado" TIMESTAMP(3),
  "notas" TEXT,
  "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Lesao_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "Lesao_atletaId_idx" ON "Lesao"("atletaId");

CREATE TABLE "FaseRecuperacao" (
  "id" TEXT NOT NULL,
  "lesaoId" TEXT NOT NULL,
  "ordem" INTEGER NOT NULL DEFAULT 0,
  "nome" TEXT NOT NULL,
  "descricao" TEXT,
  "criterios" TEXT,
  "estado" "EstadoFase" NOT NULL DEFAULT 'NAO_INICIADA',
  CONSTRAINT "FaseRecuperacao_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "FaseRecuperacao_lesaoId_idx" ON "FaseRecuperacao"("lesaoId");

CREATE TABLE "ItemPlano" (
  "id" TEXT NOT NULL,
  "lesaoId" TEXT NOT NULL,
  "responsavel" "ResponsavelPlano" NOT NULL,
  "ordem" INTEGER NOT NULL DEFAULT 0,
  "descricao" TEXT NOT NULL,
  "feito" BOOLEAN NOT NULL DEFAULT false,
  "notas" TEXT,
  CONSTRAINT "ItemPlano_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ItemPlano_lesaoId_idx" ON "ItemPlano"("lesaoId");

ALTER TABLE "Lesao" ADD CONSTRAINT "Lesao_atletaId_fkey" FOREIGN KEY ("atletaId") REFERENCES "Atleta"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "FaseRecuperacao" ADD CONSTRAINT "FaseRecuperacao_lesaoId_fkey" FOREIGN KEY ("lesaoId") REFERENCES "Lesao"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ItemPlano" ADD CONSTRAINT "ItemPlano_lesaoId_fkey" FOREIGN KEY ("lesaoId") REFERENCES "Lesao"("id") ON DELETE CASCADE ON UPDATE CASCADE;
