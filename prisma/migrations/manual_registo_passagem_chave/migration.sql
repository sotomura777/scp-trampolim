-- AlterTable
ALTER TABLE "RegistoPassagem" ADD COLUMN     "chave" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "RegistoPassagem_sessaoId_atletaId_chave_key" ON "RegistoPassagem"("sessaoId", "atletaId", "chave");
