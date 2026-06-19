-- CreateEnum
CREATE TYPE "TipoPlano" AS ENUM ('TRAMPOLIM', 'AQUECIMENTO', 'PREP_FISICA', 'PASSAGEM_TECNICA', 'ALONGAMENTO');

-- DropTable
DROP TABLE "BlocoTreino";

-- DropEnum
DROP TYPE "TipoBloco";

-- CreateTable
CREATE TABLE "Passagem" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "ddTotal" DOUBLE PRECISION NOT NULL,
    "notas" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Passagem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PassagemSalto" (
    "id" TEXT NOT NULL,
    "passagemId" TEXT NOT NULL,
    "saltoId" TEXT NOT NULL,
    "ordem" INTEGER NOT NULL,

    CONSTRAINT "PassagemSalto_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Plano" (
    "id" TEXT NOT NULL,
    "tipo" "TipoPlano" NOT NULL,
    "nome" TEXT NOT NULL,
    "descricao" TEXT,
    "duracaoMin" INTEGER,
    "favorito" BOOLEAN NOT NULL DEFAULT false,
    "tags" TEXT,
    "itens" JSONB NOT NULL DEFAULT '[]',
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Plano_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "PassagemSalto" ADD CONSTRAINT "PassagemSalto_passagemId_fkey" FOREIGN KEY ("passagemId") REFERENCES "Passagem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PassagemSalto" ADD CONSTRAINT "PassagemSalto_saltoId_fkey" FOREIGN KEY ("saltoId") REFERENCES "Salto"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
