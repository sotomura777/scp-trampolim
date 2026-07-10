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

/** Regista as conquistas novas e devolve o nível congelado (mais alto
 *  alguma vez conquistado). Um nível conquistado nunca regride, mesmo que
 *  os requisitos sejam desmarcados ou alterados depois. */
async function congelarConquistas(
  atletaId: string,
  niveis: { id: string }[],
  nivelRetratoId: string | null,
): Promise<string | null> {
  // Regra dos consecutivos: atingir o nível N conquista 0..N.
  const idx = nivelRetratoId
    ? niveis.findIndex((n) => n.id === nivelRetratoId)
    : -1;
  if (idx >= 0) {
    await prisma.nivelConquistado.createMany({
      data: niveis.slice(0, idx + 1).map((n) => ({ atletaId, nivelId: n.id })),
      skipDuplicates: true,
    });
  }
  const conquistas = await prisma.nivelConquistado.findMany({
    where: { atletaId },
    select: { nivelId: true },
  });
  const setC = new Set(conquistas.map((c) => c.nivelId));
  let maisAlto: string | null = null;
  for (const n of niveis) if (setC.has(n.id)) maisAlto = n.id;
  return maisAlto;
}

/** Recalcula e grava XP/nível de um atleta (nível congelado, não regride). */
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
  const congelado = await congelarConquistas(atletaId, niveis, nivelAtualId);
  await prisma.atleta.update({
    where: { id: atletaId },
    data: { xpTotal, nivelAtualId: congelado },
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
  for (const a of atletas) {
    const { xpTotal, nivelAtualId } = calcular(
      niveis as never,
      porAtleta.get(a.id) ?? new Set<string>(),
    );
    const congelado = await congelarConquistas(a.id, niveis, nivelAtualId);
    await prisma.atleta.update({
      where: { id: a.id },
      data: { xpTotal, nivelAtualId: congelado },
    });
  }
}
