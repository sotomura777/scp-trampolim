-- Política coerente de onDelete para os filhos do Atleta.
-- Apagar um atleta passa a apagar em cascata todos os seus dados.
-- (O "inativo"/arquivar continua a existir como alternativa não-destrutiva.)
-- As ligações de catálogo no RegistoPassagem ficam SET NULL para preservar
-- o histórico (snapshot) mesmo que a série/passagem de origem seja apagada.

-- Filhos do atleta -> CASCADE
ALTER TABLE "MarcacaoRequisito" DROP CONSTRAINT "MarcacaoRequisito_atletaId_fkey";
ALTER TABLE "MarcacaoRequisito" ADD CONSTRAINT "MarcacaoRequisito_atletaId_fkey" FOREIGN KEY ("atletaId") REFERENCES "Atleta"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Serie" DROP CONSTRAINT "Serie_atletaId_fkey";
ALTER TABLE "Serie" ADD CONSTRAINT "Serie_atletaId_fkey" FOREIGN KEY ("atletaId") REFERENCES "Atleta"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "SaltoAprendizagem" DROP CONSTRAINT "SaltoAprendizagem_atletaId_fkey";
ALTER TABLE "SaltoAprendizagem" ADD CONSTRAINT "SaltoAprendizagem_atletaId_fkey" FOREIGN KEY ("atletaId") REFERENCES "Atleta"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Objetivo" DROP CONSTRAINT "Objetivo_atletaId_fkey";
ALTER TABLE "Objetivo" ADD CONSTRAINT "Objetivo_atletaId_fkey" FOREIGN KEY ("atletaId") REFERENCES "Atleta"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ProblemaTecnico" DROP CONSTRAINT "ProblemaTecnico_atletaId_fkey";
ALTER TABLE "ProblemaTecnico" ADD CONSTRAINT "ProblemaTecnico_atletaId_fkey" FOREIGN KEY ("atletaId") REFERENCES "Atleta"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "NotaAtleta" DROP CONSTRAINT "NotaAtleta_atletaId_fkey";
ALTER TABLE "NotaAtleta" ADD CONSTRAINT "NotaAtleta_atletaId_fkey" FOREIGN KEY ("atletaId") REFERENCES "Atleta"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "RegistoSessao" DROP CONSTRAINT "RegistoSessao_atletaId_fkey";
ALTER TABLE "RegistoSessao" ADD CONSTRAINT "RegistoSessao_atletaId_fkey" FOREIGN KEY ("atletaId") REFERENCES "Atleta"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "InscricaoCompeticao" DROP CONSTRAINT "InscricaoCompeticao_atletaId_fkey";
ALTER TABLE "InscricaoCompeticao" ADD CONSTRAINT "InscricaoCompeticao_atletaId_fkey" FOREIGN KEY ("atletaId") REFERENCES "Atleta"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Ligações de catálogo no histórico -> SET NULL (preserva o registo)
ALTER TABLE "RegistoPassagem" DROP CONSTRAINT "RegistoPassagem_serieId_fkey";
ALTER TABLE "RegistoPassagem" ADD CONSTRAINT "RegistoPassagem_serieId_fkey" FOREIGN KEY ("serieId") REFERENCES "Serie"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "RegistoPassagem" DROP CONSTRAINT "RegistoPassagem_passagemId_fkey";
ALTER TABLE "RegistoPassagem" ADD CONSTRAINT "RegistoPassagem_passagemId_fkey" FOREIGN KEY ("passagemId") REFERENCES "Passagem"("id") ON DELETE SET NULL ON UPDATE CASCADE;
