import { prisma } from "@/lib/prisma";
import { CompeticoesClient } from "./competicoes-client";

export default async function CompeticoesPage() {
  const comps = await prisma.competicao.findMany({
    orderBy: { dataInicio: "desc" },
    include: { _count: { select: { inscricoes: true } } },
  });

  const dto = comps.map((c) => ({
    id: c.id,
    nome: c.nome,
    local: c.local,
    dataInicio: c.dataInicio.toISOString().slice(0, 10),
    dataFim: c.dataFim ? c.dataFim.toISOString().slice(0, 10) : null,
    dataLimiteInscricao: c.dataLimiteInscricao
      ? c.dataLimiteInscricao.toISOString().slice(0, 10)
      : null,
    especialidade: c.especialidade,
    escalaoAlvo: c.escalaoAlvo,
    divisaoAlvo: c.divisaoAlvo,
    inscritos: c._count.inscricoes,
  }));

  return <CompeticoesClient competicoes={dto} />;
}
