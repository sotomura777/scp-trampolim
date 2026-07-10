-- AlterTable
ALTER TABLE "Sessao" ADD COLUMN     "emCurso" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE INDEX "Sessao_emCurso_idx" ON "Sessao"("emCurso");
