-- Quartos de mortal e meias piruetas por salto
ALTER TABLE "Salto" ADD COLUMN "quartosMortal" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Salto" ADD COLUMN "meiasPiruetas" INTEGER NOT NULL DEFAULT 0;
