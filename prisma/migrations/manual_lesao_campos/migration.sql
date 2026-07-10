-- Campos: qual a lesão (tipo), zona opcional, tempo esperado (semanas)
ALTER TABLE "Lesao" ADD COLUMN "tipo" TEXT;
ALTER TABLE "Lesao" ADD COLUMN "semanasPrevistas" INTEGER;
ALTER TABLE "Lesao" ALTER COLUMN "zona" DROP NOT NULL;
