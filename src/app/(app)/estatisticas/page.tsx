import { prisma } from "@/lib/prisma";
import { ESCALAO_LABEL, DIVISAO_LABEL } from "@/lib/labels";
import { EstatisticasClient } from "./estatisticas-client";

const ESCALOES = Object.keys(ESCALAO_LABEL);
const DIVISOES = Object.keys(DIVISAO_LABEL);

// Depende de dados que mudam noutras páginas (XP/nível) — sempre dinâmica.
export const dynamic = "force-dynamic";

export default async function EstatisticasPage() {
  const atletas = await prisma.atleta.findMany({
    where: { ativo: true },
    select: {
      id: true,
      nome: true,
      escalao: true,
      divisao: true,
      xpTotal: true,
      nivelAtual: { select: { numero: true } },
    },
  });

  // Distribuição por nível atual (0..10 + "sem nível")
  const porNivel = Array.from({ length: 11 }, (_, n) => ({
    label: `N${n}`,
    n: atletas.filter((a) => a.nivelAtual?.numero === n).length,
  }));
  porNivel.unshift({
    label: "—",
    n: atletas.filter((a) => !a.nivelAtual).length,
  });

  const porEscalao = ESCALOES.map((e) => ({
    label: ESCALAO_LABEL[e],
    n: atletas.filter((a) => a.escalao === e).length,
  }));

  const porDivisao = DIVISOES.map((d) => ({
    label: DIVISAO_LABEL[d],
    n: atletas.filter((a) => a.divisao === d).length,
  }));

  const topXp = [...atletas]
    .sort((a, b) => b.xpTotal - a.xpTotal)
    .slice(0, 8)
    .map((a) => ({ label: a.nome, xp: a.xpTotal }));

  const xpMedioDivisao = DIVISOES.map((d) => {
    const grupo = atletas.filter((a) => a.divisao === d);
    const media = grupo.length
      ? Math.round(grupo.reduce((s, a) => s + a.xpTotal, 0) / grupo.length)
      : 0;
    return { label: DIVISAO_LABEL[d], xp: media };
  });

  // --- Treino e tempos ---
  const [passagens, registos, temposRaw] = await Promise.all([
    prisma.passagem.findMany({
      orderBy: { nome: "asc" },
      select: { nome: true, ddTotal: true, _count: { select: { saltos: true } } },
    }),
    prisma.registoSessao.findMany({ select: { passagens: true } }),
    prisma.tempoSerie.findMany({
      where: { metric: "TOF" },
      select: { valor: true, serie: { select: { nome: true } } },
    }),
  ]);

  const saltosPorPassagem = passagens.map((p) => ({ label: p.nome, valor: p._count.saltos }));
  const ddPorPassagem = passagens.map((p) => ({ label: p.nome, valor: p.ddTotal }));

  const nPass = registos.map((r) =>
    Array.isArray(r.passagens)
      ? (r.passagens as unknown as { feito?: boolean }[]).filter((p) => p.feito)
          .length
      : 0,
  );
  const mediaPassagens = nPass.length
    ? Math.round((nPass.reduce((a, b) => a + b, 0) / nPass.length) * 10) / 10
    : 0;

  const tofPorSerieMap = new Map<string, number[]>();
  for (const t of temposRaw) {
    const arr = tofPorSerieMap.get(t.serie.nome) ?? [];
    arr.push(t.valor);
    tofPorSerieMap.set(t.serie.nome, arr);
  }
  const tofMedioPorSerie = [...tofPorSerieMap.entries()].map(([label, vals]) => ({
    label,
    valor: Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10,
  }));

  return (
    <EstatisticasClient
      total={atletas.length}
      porNivel={porNivel}
      porEscalao={porEscalao}
      porDivisao={porDivisao}
      topXp={topXp}
      xpMedioDivisao={xpMedioDivisao}
      treino={{
        mediaPassagens,
        nTreinos: registos.length,
        saltosPorPassagem,
        ddPorPassagem,
      }}
      tempos={{ tofMedioPorSerie }}
    />
  );
}
