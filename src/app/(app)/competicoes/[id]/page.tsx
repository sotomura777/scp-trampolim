import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { CompeticaoDetalhe } from "./competicao-detalhe";

export default async function CompeticaoPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const comp = await prisma.competicao.findUnique({
    where: { id },
    include: {
      inscricoes: {
        include: {
          atleta: { select: { id: true, nome: true, escalao: true, divisao: true } },
        },
      },
    },
  });
  if (!comp) notFound();

  const inscritosIds = comp.inscricoes.map((i) => i.atletaId);
  const candidatos = await prisma.atleta.findMany({
    where: {
      ativo: true,
      id: { notIn: inscritosIds },
      ...(comp.escalaoAlvo ? { escalao: comp.escalaoAlvo } : {}),
      ...(comp.divisaoAlvo ? { divisao: comp.divisaoAlvo } : {}),
    },
    orderBy: { nome: "asc" },
    select: { id: true, nome: true },
  });

  const inscricoes = comp.inscricoes
    .map((i) => ({
      id: i.id,
      atletaNome: i.atleta.nome,
      escalao: i.atleta.escalao,
      divisao: i.atleta.divisao,
      resultadoDD: i.resultadoDD,
      resultadoExec: i.resultadoExec,
      resultadoTOF: i.resultadoTOF,
      resultadoTotal: i.resultadoTotal,
      classificacao: i.classificacao,
      notas: i.notas,
      grupo: i.grupo,
      diaProva: i.diaProva ? i.diaProva.toISOString().slice(0, 10) : null,
      horaAquecimento: i.horaAquecimento,
      horaProva: i.horaProva,
    }))
    .sort((a, b) => {
      if (a.classificacao != null && b.classificacao != null)
        return a.classificacao - b.classificacao;
      if (a.classificacao != null) return -1;
      if (b.classificacao != null) return 1;
      return a.atletaNome.localeCompare(b.atletaNome);
    });

  return (
    <CompeticaoDetalhe
      id={comp.id}
      nome={comp.nome}
      local={comp.local}
      dataInicio={comp.dataInicio.toISOString().slice(0, 10)}
      dataFim={comp.dataFim ? comp.dataFim.toISOString().slice(0, 10) : null}
      escalaoAlvo={comp.escalaoAlvo}
      divisaoAlvo={comp.divisaoAlvo}
      inscricoes={inscricoes}
      candidatos={candidatos}
    />
  );
}
