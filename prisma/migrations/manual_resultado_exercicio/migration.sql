-- CreateEnum
CREATE TYPE "FaseProva" AS ENUM ('QUALIFICACAO', 'SEMIFINAL', 'FINAL');

-- CreateTable
CREATE TABLE "ResultadoExercicio" (
    "id" TEXT NOT NULL,
    "inscricaoId" TEXT NOT NULL,
    "fase" "FaseProva" NOT NULL,
    "exercicio" TEXT NOT NULL,
    "ordem" INTEGER NOT NULL DEFAULT 0,
    "dd" DOUBLE PRECISION,
    "exec" DOUBLE PRECISION,
    "tof" DOUBLE PRECISION,
    "hd" DOUBLE PRECISION,
    "total" DOUBLE PRECISION,

    CONSTRAINT "ResultadoExercicio_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ResultadoExercicio_inscricaoId_idx" ON "ResultadoExercicio"("inscricaoId");

-- AddForeignKey
ALTER TABLE "ResultadoExercicio" ADD CONSTRAINT "ResultadoExercicio_inscricaoId_fkey" FOREIGN KEY ("inscricaoId") REFERENCES "InscricaoCompeticao"("id") ON DELETE CASCADE ON UPDATE CASCADE;
