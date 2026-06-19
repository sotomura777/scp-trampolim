import { prisma } from "@/lib/prisma";

type NivelReq = {
  requisitos: { id: string; obrigatorio: boolean; xp: number }[];
};

/** Um nível está conquistado se todos os obrigatórios estão marcados.
 *  Níveis sem obrigatórios não bloqueiam a progressão (passam). */
function calcular(
  niveis: NivelReq[] & { id: string }[],
  marcados: Set<string>,
): { xpTotal: number; nivelAtualId: string | null } {
  let xpTotal = 0;
  for (const n of niveis)
    for (const r of n.requisitos) if (marcados.has(r.id)) xpTotal += r.xp;

  let nivelAtualId: string | null = null;
  for (const n of niveis) {
    const obrig = n.requisitos.filter((r) => r.obrigatorio);
    const completo =
      obrig.length === 0 ? true : obrig.every((r) => marcados.has(r.id));
    if (completo) nivelAtualId = n.id;
    else break;
  }
  return { xpTotal, nivelAtualId };
}

/** Recalcula e grava XP/nível de um atleta. */
export async function recalcularAtleta(atletaId: string): Promise<void> {
  const [niveis, marcacoes] = await Promise.all([
    prisma.nivel.findMany({
      orderBy: { numero: "asc" },
      select: {
        id: true,
        requisitos: { select: { id: true, obrigatorio: true, xp: true } },
      },
    }),
    prisma.marcacaoRequisito.findMany({
      where: { atletaId },
      select: { requisitoId: true },
    }),
  ]);
  const marcados = new Set(marcacoes.map((m) => m.requisitoId));
  const { xpTotal, nivelAtualId } = calcular(niveis as never, marcados);
  await prisma.atleta.update({
    where: { id: atletaId },
    data: { xpTotal, nivelAtualId },
  });
}

/** Recalcula XP/nível de todos os atletas (após mudar requisitos/níveis). */
export async function recalcularTodos(): Promise<void> {
  const [niveis, marcacoes, atletas] = await Promise.all([
    prisma.nivel.findMany({
      orderBy: { numero: "asc" },
      select: {
        id: true,
        requisitos: { select: { id: true, obrigatorio: true, xp: true } },
      },
    }),
    prisma.marcacaoRequisito.findMany({
      select: { atletaId: true, requisitoId: true },
    }),
    prisma.atleta.findMany({ select: { id: true } }),
  ]);
  const porAtleta = new Map<string, Set<string>>();
  for (const m of marcacoes) {
    const s = porAtleta.get(m.atletaId) ?? new Set<string>();
    s.add(m.requisitoId);
    porAtleta.set(m.atletaId, s);
  }
  await prisma.$transaction(
    atletas.map((a) => {
      const { xpTotal, nivelAtualId } = calcular(
        niveis as never,
        porAtleta.get(a.id) ?? new Set<string>(),
      );
      return prisma.atleta.update({
        where: { id: a.id },
        data: { xpTotal, nivelAtualId },
      });
    }),
  );
}
