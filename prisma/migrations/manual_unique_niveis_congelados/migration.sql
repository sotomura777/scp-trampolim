-- Um registo de aprendizagem por salto+atleta (duplicados criavam estados
-- contraditórios na árvore do atleta). Verificado: sem duplicados existentes.
CREATE UNIQUE INDEX "SaltoAprendizagem_atletaId_saltoId_key" ON "SaltoAprendizagem"("atletaId", "saltoId");

-- Apagar um nível/requisito limpa as marcações dos atletas (antes: Restrict,
-- que fazia o eliminar nível falhar com erro genérico).
ALTER TABLE "MarcacaoRequisito" DROP CONSTRAINT "MarcacaoRequisito_requisitoId_fkey";
ALTER TABLE "MarcacaoRequisito" ADD CONSTRAINT "MarcacaoRequisito_requisitoId_fkey" FOREIGN KEY ("requisitoId") REFERENCES "RequisitoNivel"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Níveis conquistados congelados com data: uma vez atingido, não regride.
CREATE TABLE "NivelConquistado" (
    "id" TEXT NOT NULL,
    "atletaId" TEXT NOT NULL,
    "nivelId" TEXT NOT NULL,
    "data" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "NivelConquistado_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "NivelConquistado_atletaId_nivelId_key" ON "NivelConquistado"("atletaId", "nivelId");
ALTER TABLE "NivelConquistado" ADD CONSTRAINT "NivelConquistado_atletaId_fkey" FOREIGN KEY ("atletaId") REFERENCES "Atleta"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "NivelConquistado" ADD CONSTRAINT "NivelConquistado_nivelId_fkey" FOREIGN KEY ("nivelId") REFERENCES "Nivel"("id") ON DELETE CASCADE ON UPDATE CASCADE;
