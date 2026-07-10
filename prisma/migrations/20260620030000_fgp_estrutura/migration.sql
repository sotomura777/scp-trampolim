-- CreateEnum
CREATE TYPE "Genero" AS ENUM ('MASCULINO', 'FEMININO');

-- CreateEnum
CREATE TYPE "Especialidade" AS ENUM ('TRI', 'TRS');

-- CreateEnum
CREATE TYPE "CategoriaComp" AS ENUM ('NIVEL_1', 'NIVEL_2', 'NIVEL_3', 'NIVEL_4', 'BASE', 'PRIMEIRA_DIVISAO', 'ELITE');

-- CreateEnum
CREATE TYPE "EquipaTipo" AS ENUM ('CN', 'TACA_PORTUGAL');

-- AlterTable
ALTER TABLE "Atleta" ADD COLUMN     "genero" "Genero";

-- CreateTable
CREATE TABLE "CategoriaAtleta" (
    "id" TEXT NOT NULL,
    "atletaId" TEXT NOT NULL,
    "especialidade" "Especialidade" NOT NULL,
    "epoca" TEXT NOT NULL,
    "categoria" "CategoriaComp" NOT NULL,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CategoriaAtleta_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Equipa" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "especialidade" "Especialidade" NOT NULL,
    "genero" "Genero",
    "escalao" "Escalao",
    "epoca" TEXT NOT NULL,
    "tipo" "EquipaTipo" NOT NULL DEFAULT 'CN',
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Equipa_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EquipaAtleta" (
    "id" TEXT NOT NULL,
    "equipaId" TEXT NOT NULL,
    "atletaId" TEXT NOT NULL,

    CONSTRAINT "EquipaAtleta_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Par" (
    "id" TEXT NOT NULL,
    "epoca" TEXT NOT NULL,
    "escalao" "Escalao",
    "categoria" "CategoriaComp",
    "atletaAId" TEXT NOT NULL,
    "atletaBId" TEXT,
    "parceiroExterno" TEXT,
    "clubeExterno" TEXT,
    "notas" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Par_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CategoriaAtleta_atletaId_especialidade_epoca_key" ON "CategoriaAtleta"("atletaId", "especialidade", "epoca");

-- CreateIndex
CREATE UNIQUE INDEX "EquipaAtleta_equipaId_atletaId_key" ON "EquipaAtleta"("equipaId", "atletaId");

-- AddForeignKey
ALTER TABLE "CategoriaAtleta" ADD CONSTRAINT "CategoriaAtleta_atletaId_fkey" FOREIGN KEY ("atletaId") REFERENCES "Atleta"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EquipaAtleta" ADD CONSTRAINT "EquipaAtleta_equipaId_fkey" FOREIGN KEY ("equipaId") REFERENCES "Equipa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EquipaAtleta" ADD CONSTRAINT "EquipaAtleta_atletaId_fkey" FOREIGN KEY ("atletaId") REFERENCES "Atleta"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Par" ADD CONSTRAINT "Par_atletaAId_fkey" FOREIGN KEY ("atletaAId") REFERENCES "Atleta"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Par" ADD CONSTRAINT "Par_atletaBId_fkey" FOREIGN KEY ("atletaBId") REFERENCES "Atleta"("id") ON DELETE SET NULL ON UPDATE CASCADE;

