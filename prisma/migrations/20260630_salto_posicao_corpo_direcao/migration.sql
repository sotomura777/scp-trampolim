-- Posição do corpo e direção da rotação (para requisitos F1 FGP estruturados)
ALTER TABLE "Salto" ADD COLUMN IF NOT EXISTS "posicaoCorpo" TEXT NOT NULL DEFAULT 'Livre';
ALTER TABLE "Salto" ADD COLUMN IF NOT EXISTS "direcao" TEXT NOT NULL DEFAULT 'Nenhuma';
