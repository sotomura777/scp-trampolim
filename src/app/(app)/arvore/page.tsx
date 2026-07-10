import { prisma } from "@/lib/prisma";
import { ArvoreClient } from "./arvore-client";

export default async function ArvorePage() {
  const [saltosArvore, catalogo] = await Promise.all([
    prisma.salto.findMany({
      where: { familia: { not: null } },
      orderBy: [
        { mortais: "asc" },
        { tier: "asc" },
        { dd: "asc" },
        { codigoFIG: "asc" },
      ],
      select: {
        id: true,
        codigoFIG: true,
        nome: true,
        familia: true,
        mortais: true,
        tier: true,
        dd: true,
        preRequisitos: { select: { id: true } },
      },
    }),
    prisma.salto.findMany({
      where: { familia: null },
      orderBy: [{ grupo: "asc" }, { nome: "asc" }],
      select: {
        id: true,
        codigoFIG: true,
        nome: true,
        grupo: true,
        quartosMortal: true,
      },
    }),
  ]);

  const nodes = saltosArvore.map((s) => ({
    id: s.id,
    codigoFIG: s.codigoFIG,
    nome: s.nome,
    familia: s.familia as string,
    mortais: s.mortais,
    tier: s.tier,
    dd: s.dd,
    preRequisitos: s.preRequisitos.map((p) => p.id),
  }));

  return <ArvoreClient nodes={nodes} catalogo={catalogo} />;
}
