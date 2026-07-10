-- Coerência: apagar um atleta de um par apaga o par (igual ao atletaA).
ALTER TABLE "Par" DROP CONSTRAINT "Par_atletaBId_fkey";
ALTER TABLE "Par" ADD CONSTRAINT "Par_atletaBId_fkey" FOREIGN KEY ("atletaBId") REFERENCES "Atleta"("id") ON DELETE CASCADE ON UPDATE CASCADE;
