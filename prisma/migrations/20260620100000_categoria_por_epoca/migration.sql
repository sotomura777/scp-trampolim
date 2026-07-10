-- DropIndex
DROP INDEX "CategoriaAtleta_atletaId_especialidade_epoca_key";

-- AlterTable
ALTER TABLE "CategoriaAtleta" DROP COLUMN "especialidade";

-- CreateIndex
CREATE UNIQUE INDEX "CategoriaAtleta_atletaId_epoca_key" ON "CategoriaAtleta"("atletaId", "epoca");

