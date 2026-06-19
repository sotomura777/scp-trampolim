import { prisma } from "@/lib/prisma";
import { NiveisClient } from "./niveis-client";

export default async function NiveisPage() {
  const [niveis, saltos] = await Promise.all([
    prisma.nivel.findMany({
      orderBy: { numero: "asc" },
      include: {
        requisitos: {
          orderBy: { obrigatorio: "desc" },
          select: {
            id: true,
            tipo: true,
            obrigatorio: true,
            descricao: true,
            xp: true,
            saltoId: true,
            ddMinima: true,
            numSaltosSerie: true,
            salto: { select: { codigoFIG: true, nome: true } },
          },
        },
      },
    }),
    prisma.salto.findMany({
      orderBy: [{ dd: "asc" }, { nome: "asc" }],
      select: { id: true, codigoFIG: true, nome: true, dd: true },
    }),
  ]);

  const niveisDto = niveis.map((n) => ({
    id: n.id,
    numero: n.numero,
    nome: n.nome,
    descricao: n.descricao,
    cor: n.cor,
    requisitos: n.requisitos.map((r) => ({
      id: r.id,
      tipo: r.tipo,
      obrigatorio: r.obrigatorio,
      descricao: r.descricao,
      xp: r.xp,
      saltoId: r.saltoId,
      ddMinima: r.ddMinima,
      numSaltosSerie: r.numSaltosSerie,
      saltoNome: r.salto ? `${r.salto.codigoFIG} · ${r.salto.nome}` : null,
    })),
  }));

  return <NiveisClient niveis={niveisDto} saltos={saltos} />;
}
