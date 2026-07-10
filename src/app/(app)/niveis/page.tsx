import { prisma } from "@/lib/prisma";
import { NiveisClient } from "./niveis-client";

export default async function NiveisPage() {
  const [niveis, saltos, series] = await Promise.all([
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
            serieId: true,
            ddMinima: true,
            numSaltosSerie: true,
            salto: { select: { codigoFIG: true, nome: true } },
            serie: { select: { nome: true, ddTotal: true } },
          },
        },
      },
    }),
    prisma.salto.findMany({
      orderBy: [{ dd: "asc" }, { nome: "asc" }],
      select: { id: true, codigoFIG: true, nome: true, dd: true },
    }),
    prisma.serie.findMany({
      where: { atletaId: null, parId: null }, // séries gerais (definidas em treino)
      orderBy: { nome: "asc" },
      select: { id: true, nome: true, ddTotal: true },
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
      serieId: r.serieId,
      ddMinima: r.ddMinima,
      numSaltosSerie: r.numSaltosSerie,
      saltoCodigoFIG: r.salto?.codigoFIG ?? null,
      saltoNome: r.salto ? `${r.salto.codigoFIG} · ${r.salto.nome}` : null,
      serieNome: r.serie?.nome ?? null,
      serieDd: r.serie?.ddTotal ?? null,
    })),
  }));

  return <NiveisClient niveis={niveisDto} saltos={saltos} series={series} />;
}
