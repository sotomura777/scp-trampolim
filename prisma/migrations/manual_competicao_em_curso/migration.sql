-- AlterTable
ALTER TABLE "Competicao" ADD COLUMN     "emCurso" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE INDEX "Competicao_emCurso_idx" ON "Competicao"("emCurso");
