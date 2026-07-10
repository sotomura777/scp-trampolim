-- Posição de saída e de receção do salto
ALTER TABLE "Salto" ADD COLUMN "posicaoSaida" TEXT NOT NULL DEFAULT 'Pés';
ALTER TABLE "Salto" ADD COLUMN "posicaoRececao" TEXT NOT NULL DEFAULT 'Pés';
