import { prisma } from "@/lib/prisma";
import { getFgpConfig } from "@/lib/fgp-config";
import { SeriesClient } from "./series-client";

export default async function SeriesPage() {
  const fgp = await getFgpConfig();
  const [series, saltos] = await Promise.all([
    prisma.serie.findMany({
      where: { atletaId: null, parId: null }, // só séries gerais; as próprias do atleta vivem na ficha
      orderBy: { nome: "asc" },
      include: {
        saltos: {
          orderBy: { ordem: "asc" },
          select: {
            saltoId: true,
            ordem: true,
            salto: {
              select: {
                codigoFIG: true,
                nome: true,
                dd: true,
                quartosMortal: true,
                meiasPiruetas: true,
                posicaoSaida: true,
                posicaoRececao: true,
                posicaoCorpo: true,
                direcao: true,
              },
            },
          },
        },
      },
    }),
    prisma.salto.findMany({
      orderBy: [{ dd: "asc" }, { nome: "asc" }],
      select: {
        id: true,
        codigoFIG: true,
        nome: true,
        dd: true,
        grupo: true,
        quartosMortal: true,
        meiasPiruetas: true,
        posicaoSaida: true,
        posicaoRececao: true,
        posicaoCorpo: true,
        direcao: true,
      },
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
      quartosMortal: ss.salto.quartosMortal,
      meiasPiruetas: ss.salto.meiasPiruetas,
      posicaoSaida: ss.salto.posicaoSaida,
      posicaoRececao: ss.salto.posicaoRececao,
      posicaoCorpo: ss.salto.posicaoCorpo,
      direcao: ss.salto.direcao,
    })),
  }));

  return (
    <SeriesClient
      series={seriesDto}
      saltos={saltos}
      requisitosFgp={{
        base: fgp.requisitosF1,
        primeira: fgp.requisitosF1Primeira,
      }}
    />
  );
}
