import { prisma } from "@/lib/prisma";
import { ESCALAO_LABEL, DIVISAO_LABEL } from "@/lib/labels";
import { escalaoNaEpoca, hojeStr } from "@/lib/semana";
import { calcularStatsTreino } from "@/lib/estatisticas-treino";
import { EstatisticasClient } from "./estatisticas-client";

const ESCALOES = Object.keys(ESCALAO_LABEL);
const DIVISOES = Object.keys(DIVISAO_LABEL);

// Depende de dados que mudam noutras páginas (XP/nível) — sempre dinâmica.
export const dynamic = "force-dynamic";

export default async function EstatisticasPage() {
  const atletasDb = await prisma.atleta.findMany({
    where: { ativo: true },
    select: {
      id: true,
      nome: true,
      dataNascimento: true,
      divisao: true,
      xpTotal: true,
      nivelAtual: { select: { numero: true } },
    },
  });
  // Escalão sempre derivado da idade (regra FGP: ano em que a época termina).
  const hoje = hojeStr();
  const atletas = atletasDb.map((a) => ({
    ...a,
    escalao: escalaoNaEpoca(a.dataNascimento.toISOString().slice(0, 10), hoje),
  }));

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

  // --- Treino (registos reais) ---
  // "Treinos" = sessões realizadas (não registos atleta×sessão nem faltas).
  // As janelas do painel (semana/mês/ano) só precisam do ano civil corrente —
  // sem o limite, esta página carregava o histórico inteiro de passagens.
  const inicioAnoCivil = new Date(Date.UTC(new Date().getUTCFullYear(), 0, 1));
  const [nTreinos, somaPassagens, registoPass, temposPass] = await Promise.all([
    prisma.sessao.count({ where: { realizada: true } }),
    prisma.registoPassagem.aggregate({ _sum: { vezes: true } }),
    prisma.registoPassagem.findMany({
      where: { sessao: { data: { gte: inicioAnoCivil } } },
      select: {
        saltos: true,
        vezes: true,
        ddTotal: true,
        serie: { select: { _count: { select: { saltos: true } } } },
        sessao: { select: { data: true } },
      },
    }),
    // Medições: recordes de sempre (sem limite), mas só linhas com tempo.
    prisma.registoPassagem.findMany({
      where: { tempo: { not: null } },
      select: { tempo: true, tempoMetric: true, rotulo: true },
    }),
  ]);

  const rows = registoPass.map((rp) => {
    const vezes = rp.vezes ?? 1;
    // Nº de saltos: snapshot no registo; registos antigos sem snapshot caem
    // no nº de saltos da série ligada (mesma regra do dashboard).
    const jsonLen = Array.isArray(rp.saltos)
      ? (rp.saltos as unknown[]).length
      : 0;
    const n = jsonLen || rp.serie?._count.saltos || 0;
    return {
      data: rp.sessao.data,
      saltos: n * vezes,
      passagens: vezes,
      dd: rp.ddTotal ?? 0,
    };
  });
  const tempos = temposPass.map((t) => ({
    nome: t.rotulo,
    metric: (t.tempoMetric as string) ?? "TOF",
    valor: t.tempo as number,
  }));
  const statsTreino = calcularStatsTreino(rows, tempos, new Date());

  // Média de passagens por treino: soma de "vezes" (passagens efetivas,
  // mesma definição do resto da app) a dividir pelas sessões realizadas.
  const totalPassagens = somaPassagens._sum.vezes ?? 0;
  const mediaPassagens = nTreinos
    ? Math.round((totalPassagens / nTreinos) * 10) / 10
    : 0;

  return (
    <EstatisticasClient
      total={atletas.length}
      porNivel={porNivel}
      porEscalao={porEscalao}
      porDivisao={porDivisao}
      topXp={topXp}
      xpMedioDivisao={xpMedioDivisao}
      nTreinos={nTreinos}
      mediaPassagens={mediaPassagens}
      statsTreino={statsTreino}
    />
  );
}
