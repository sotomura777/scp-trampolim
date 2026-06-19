import { prisma } from "@/lib/prisma";
import { SeriesClient } from "./series-client";

export default async function SeriesPage() {
  const [series, saltos] = await Promise.all([
    prisma.serie.findMany({
      orderBy: { nome: "asc" },
      include: {
        saltos: {
          orderBy: { ordem: "asc" },
          select: {
            saltoId: true,
            ordem: true,
            salto: { select: { codigoFIG: true, nome: true, dd: true } },
          },
        },
      },
    }),
    prisma.salto.findMany({
      orderBy: [{ dd: "asc" }, { nome: "asc" }],
      select: { id: true, codigoFIG: true, nome: true, dd: true, grupo: true },
    }),
  ]);

  // Serializa para o cliente (estrutura simples).
  const seriesDto = series.map((s) => ({
    id: s.id,
    nome: s.nome,
    tipo: s.tipo,
    escalaoObrigatorio: s.escalaoObrigatorio,
    divisaoObrigatoria: s.divisaoObrigatoria,
    notas: s.notas,
    ddTotal: s.ddTotal,
    saltos: s.saltos.map((ss) => ({
      saltoId: ss.saltoId,
      codigoFIG: ss.salto.codigoFIG,
      nome: ss.salto.nome,
      dd: ss.salto.dd,
    })),
  }));

  return <SeriesClient series={seriesDto} saltos={saltos} />;
}
