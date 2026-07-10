-- Renomeia contactoEnc -> contacto (o campo nunca esteve encriptado; nome honesto).
-- Preserva os dados existentes (RENAME não apaga nada).
ALTER TABLE "Atleta" RENAME COLUMN "contactoEnc" TO "contacto";
