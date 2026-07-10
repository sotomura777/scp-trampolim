import { prisma } from "@/lib/prisma";
import { PassagensClient } from "./passagens-client";

export default async function PassagensPage() {
  const [passagens, saltos] = await Promise.all([
    prisma.passagem.findMany({
      orderBy: { nome: "asc" },
      include: {
        saltos: {
          orderBy: { ordem: "asc" },
          select: {
            saltoId: true,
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

  const dto = passagens.map((p) => ({
    id: p.id,
    nome: p.nome,
    tipo: p.tipo,
    multiplicador: p.multiplicador,
    notas: p.notas,
    metricaMedicao: p.metricaMedicao,
    parteSerieSlot: p.parteSerieSlot,
    parteSerieInicio: p.parteSerieInicio,
    parteSerieFim: p.parteSerieFim,
    ddTotal: p.ddTotal,
    saltos: p.saltos.map((ss) => ({
      saltoId: ss.saltoId,
      codigoFIG: ss.salto.codigoFIG,
      nome: ss.salto.nome,
      dd: ss.salto.dd,
    })),
  }));

  return <PassagensClient passagens={dto} saltos={saltos} />;
}
