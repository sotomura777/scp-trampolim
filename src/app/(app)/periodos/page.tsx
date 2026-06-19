import { prisma } from "@/lib/prisma";
import { PeriodosClient } from "./periodos-client";

export default async function PeriodosPage() {
  const periodos = await prisma.periodo.findMany({
    orderBy: { dataInicio: "asc" },
  });

  const dto = periodos.map((p) => ({
    id: p.id,
    nome: p.nome,
    dataInicio: p.dataInicio.toISOString().slice(0, 10),
    dataFim: p.dataFim.toISOString().slice(0, 10),
    objetivo: p.objetivo,
    cor: p.cor,
  }));

  return <PeriodosClient periodos={dto} />;
}
