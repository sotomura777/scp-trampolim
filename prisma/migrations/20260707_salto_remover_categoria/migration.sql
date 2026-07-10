-- Remove o campo redundante "categoria" (Posição/entrada) do Salto.
-- A posição do salto vive só em posicaoCorpo (Engrupado/Encarpado/Empranchado).
ALTER TABLE "Salto" DROP COLUMN "categoria";
