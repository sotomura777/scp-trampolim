-- Escalão FIG por atleta
CREATE TYPE "EscalaoFig" AS ENUM ('AG1', 'AG2', 'JUNIOR', 'AG3', 'SENIOR');
ALTER TABLE "Atleta" ADD COLUMN "escalaoFig" "EscalaoFig";
