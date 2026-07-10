-- CreateIndex
CREATE INDEX "Competicao_dataInicio_idx" ON "Competicao"("dataInicio");

-- CreateIndex
CREATE INDEX "Competicao_dataLimiteInscricao_idx" ON "Competicao"("dataLimiteInscricao");

-- CreateIndex
CREATE INDEX "Evento_data_idx" ON "Evento"("data");

-- CreateIndex
CREATE INDEX "Evento_tipo_idx" ON "Evento"("tipo");

-- CreateIndex
CREATE INDEX "Sessao_data_idx" ON "Sessao"("data");
