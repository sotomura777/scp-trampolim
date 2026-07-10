-- Índices para as FKs consultadas por atleta (Postgres não indexa FKs
-- automaticamente; a ficha do atleta faz todas estas queries).
CREATE INDEX IF NOT EXISTS "Objetivo_atletaId_idx" ON "Objetivo"("atletaId");
CREATE INDEX IF NOT EXISTS "ProblemaTecnico_atletaId_idx" ON "ProblemaTecnico"("atletaId");
CREATE INDEX IF NOT EXISTS "NotaAtleta_atletaId_idx" ON "NotaAtleta"("atletaId");
CREATE INDEX IF NOT EXISTS "Serie_atletaId_idx" ON "Serie"("atletaId");
CREATE INDEX IF NOT EXISTS "RegistoSessao_atletaId_idx" ON "RegistoSessao"("atletaId");
CREATE INDEX IF NOT EXISTS "InscricaoCompeticao_atletaId_idx" ON "InscricaoCompeticao"("atletaId");
