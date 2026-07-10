-- CreateTable
CREATE TABLE "TreinoRecorrente" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "diaSemana" INTEGER NOT NULL,
    "horaInicio" TEXT,
    "duracaoMin" INTEGER,
    "atletasIds" JSONB NOT NULL,
    "templateId" TEXT,
    "ordem" INTEGER NOT NULL DEFAULT 0,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TreinoRecorrente_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "TreinoRecorrente" ADD CONSTRAINT "TreinoRecorrente_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "SessaoTemplate"("id") ON DELETE SET NULL ON UPDATE CASCADE;

