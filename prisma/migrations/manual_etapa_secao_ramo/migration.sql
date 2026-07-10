-- Bifurcações com ramos de várias etapas: secção / ramo / ordem
ALTER TABLE "EtapaAprendizagem" ADD COLUMN "secao" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "EtapaAprendizagem" ADD COLUMN "ramo" INTEGER NOT NULL DEFAULT 0;

-- Migra dados existentes: cada nível (ordem) passa a ser uma secção;
-- etapas com a mesma ordem (bifurcações antigas) passam a ramos distintos.
UPDATE "EtapaAprendizagem" SET "secao" = "ordem";

WITH r AS (
  SELECT "id",
         (ROW_NUMBER() OVER (PARTITION BY "saltoId","ordem" ORDER BY "criadoEm","id") - 1) AS rn
  FROM "EtapaAprendizagem"
)
UPDATE "EtapaAprendizagem" e SET "ramo" = r.rn FROM r WHERE e."id" = r."id";

-- ordem passa a ser a posição dentro do ramo (começa em 0).
UPDATE "EtapaAprendizagem" SET "ordem" = 0;
