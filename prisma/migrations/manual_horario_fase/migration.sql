-- CreateTable
CREATE TABLE "HorarioFase" (
    "id" TEXT NOT NULL,
    "inscricaoId" TEXT NOT NULL,
    "fase" "FaseProva" NOT NULL,
    "dia" TIMESTAMP(3),
    "horaAquecimento" TEXT,
    "horaProva" TEXT,
    "grupo" TEXT,

    CONSTRAINT "HorarioFase_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "HorarioFase_inscricaoId_fase_key" ON "HorarioFase"("inscricaoId", "fase");

-- AddForeignKey
ALTER TABLE "HorarioFase" ADD CONSTRAINT "HorarioFase_inscricaoId_fkey" FOREIGN KEY ("inscricaoId") REFERENCES "InscricaoCompeticao"("id") ON DELETE CASCADE ON UPDATE CASCADE;
