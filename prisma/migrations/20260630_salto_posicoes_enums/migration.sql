-- Converte posição de saída/receção, posição do corpo e direção de String -> enum.
-- Os rótulos dos enums são iguais aos valores já guardados (Pés, Atrás, ...),
-- por isso a conversão das colunas é direta (sem remapear dados).

CREATE TYPE "PosicaoSalto" AS ENUM ('Pés', 'Sentado', 'Ventral', 'Dorsal');
CREATE TYPE "PosicaoCorpo" AS ENUM ('Livre', 'Grupado', 'Carpado', 'Empranchado');
CREATE TYPE "Direcao" AS ENUM ('Nenhuma', 'Frente', 'Atrás', 'Lateral');

ALTER TABLE "Salto" ALTER COLUMN "posicaoSaida" DROP DEFAULT;
ALTER TABLE "Salto" ALTER COLUMN "posicaoSaida" TYPE "PosicaoSalto" USING ("posicaoSaida"::"PosicaoSalto");
ALTER TABLE "Salto" ALTER COLUMN "posicaoSaida" SET DEFAULT 'Pés';

ALTER TABLE "Salto" ALTER COLUMN "posicaoRececao" DROP DEFAULT;
ALTER TABLE "Salto" ALTER COLUMN "posicaoRececao" TYPE "PosicaoSalto" USING ("posicaoRececao"::"PosicaoSalto");
ALTER TABLE "Salto" ALTER COLUMN "posicaoRececao" SET DEFAULT 'Pés';

ALTER TABLE "Salto" ALTER COLUMN "posicaoCorpo" DROP DEFAULT;
ALTER TABLE "Salto" ALTER COLUMN "posicaoCorpo" TYPE "PosicaoCorpo" USING ("posicaoCorpo"::"PosicaoCorpo");
ALTER TABLE "Salto" ALTER COLUMN "posicaoCorpo" SET DEFAULT 'Livre';

ALTER TABLE "Salto" ALTER COLUMN "direcao" DROP DEFAULT;
ALTER TABLE "Salto" ALTER COLUMN "direcao" TYPE "Direcao" USING ("direcao"::"Direcao");
ALTER TABLE "Salto" ALTER COLUMN "direcao" SET DEFAULT 'Nenhuma';
