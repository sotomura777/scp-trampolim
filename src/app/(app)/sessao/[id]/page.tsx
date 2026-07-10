import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { SessaoLiveClient, type ItemLive } from "./sessao-client";
import { lerGrupos, passagensDoAtleta } from "../../planeamento/grupos";

const round1 = (n: number) => Math.round(n * 10) / 10;

export default async function SessaoPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const sessao = await prisma.sessao.findUnique({ where: { id } });
  if (!sessao) notFound();

  const atletasIds = (sessao.atletasIds ?? []) as unknown as string[];
  const grupos = lerGrupos(sessao.blocos, atletasIds);

  // Ids das passagens de catálogo referidas no plano (para DD/saltos).
  const passIds = new Set<string>();
  for (const g of grupos) {
    const todas = [
      ...g.trampolimTodos,
      ...g.individuais.flatMap((i) => i.passagens),
    ];
    for (const p of todas) if (p.passagemId) passIds.add(p.passagemId);
  }

  const [
    atletas,
    registos,
    regPassagens,
    slotsRaw,
    catRaw,
    passCatRaw,
    saltosRaw,
  ] = await Promise.all([
    prisma.atleta.findMany({
      where: { id: { in: atletasIds } },
      select: { id: true, nome: true, escalao: true, divisao: true },
    }),
    prisma.registoSessao.findMany({ where: { sessaoId: id } }),
    prisma.registoPassagem.findMany({ where: { sessaoId: id } }),
    prisma.atletaSerie.findMany({
      where: { atletaId: { in: atletasIds } },
      orderBy: { slot: "asc" },
      include: {
        serie: {
          select: {
            id: true,
            nome: true,
            saltos: {
              orderBy: { ordem: "asc" },
              select: {
                salto: { select: { codigoFIG: true, nome: true, dd: true } },
              },
            },
          },
        },
      },
    }),
    passIds.size
      ? prisma.passagem.findMany({
          where: { id: { in: [...passIds] } },
          select: {
            id: true,
            ddTotal: true,
            metricaMedicao: true,
            saltos: {
              orderBy: { ordem: "asc" },
              select: { salto: { select: { codigoFIG: true, nome: true } } },
            },
          },
        })
      : Promise.resolve(
          [] as {
            id: string;
            ddTotal: number;
            metricaMedicao: "TOF" | "CRONOMETRO" | null;
            saltos: { salto: { codigoFIG: string; nome: string } }[];
          }[],
        ),
    prisma.passagem.findMany({
      orderBy: { nome: "asc" },
      select: {
        id: true,
        nome: true,
        tipo: true,
        ddTotal: true,
        metricaMedicao: true,
        saltos: {
          orderBy: { ordem: "asc" },
          select: { salto: { select: { codigoFIG: true } } },
        },
      },
    }),
    prisma.salto.findMany({
      orderBy: [{ dd: "asc" }, { nome: "asc" }],
      select: { id: true, codigoFIG: true, nome: true, dd: true },
    }),
  ]);

  // Série de cada slot por atleta (com saltos e dd).
  type SaltoX = { codigoFIG: string; nome: string; dd: number };
  const slotInfo: Record<
    string,
    Record<number, { serieId: string; serieNome: string; saltos: SaltoX[] }>
  > = {};
  for (const s of slotsRaw) {
    (slotInfo[s.atletaId] ??= {})[s.slot] = {
      serieId: s.serieId,
      serieNome: s.serie.nome,
      saltos: s.serie.saltos.map((ss) => ss.salto),
    };
  }

  const catMap = new Map(
    catRaw.map((c) => [
      c.id,
      {
        ddTotal: c.ddTotal,
        metrica: c.metricaMedicao,
        saltos: c.saltos.map((s) => s.salto.codigoFIG),
        detalhe: c.saltos.map((s) => `${s.salto.codigoFIG} · ${s.salto.nome}`),
      },
    ]),
  );

  // Estado já gravado: atletaId|chave -> registo
  const regMapPass = new Map(
    regPassagens.map((r) => [`${r.atletaId}|${r.chave ?? r.id}`, r]),
  );
  const regSessao = new Map(registos.map((r) => [r.atletaId, r]));

  function resolvePlan(
    aid: string,
    p: ReturnType<typeof passagensDoAtleta>[number],
  ): Omit<ItemLive, "feito" | "falhou" | "tempo"> {
    if (p.formato === "SERIE" || p.formato === "PARTE_SERIE") {
      const info = slotInfo[aid]?.[p.slot ?? 0];
      let arr: SaltoX[] = info?.saltos ?? [];
      let rotulo: string;
      if (p.formato === "PARTE_SERIE") {
        const ini = p.parteInicio ?? 1;
        const fim = p.parteFim ?? arr.length;
        arr = arr.slice(ini - 1, fim);
        rotulo = `F${p.slot} · saltos ${ini}–${fim}`;
      } else {
        rotulo = info ? `F${p.slot} · ${info.serieNome}` : `F${p.slot}`;
      }
      const dd = arr.length
        ? round1(arr.reduce((a, b) => a + b.dd, 0) * p.vezes)
        : null;
      return {
        chave: p.id,
        rotulo: info ? rotulo : `F${p.slot} (sem série atribuída)`,
        formato: p.formato,
        serieId: info?.serieId ?? null,
        serieSlot: p.slot ?? null,
        passagemId: null,
        vezes: p.vezes,
        ddTotal: dd,
        saltos: arr.map((s) => s.codigoFIG),
        detalhe: arr.map((s) => `${s.codigoFIG} · ${s.nome}`),
        tempoMetric: "TOF",
        extra: false,
      };
    }
    const cat = p.passagemId ? catMap.get(p.passagemId) : undefined;
    return {
      chave: p.id,
      rotulo: p.nome,
      formato: p.formato,
      serieId: null,
      serieSlot: null,
      passagemId: p.passagemId ?? null,
      vezes: p.vezes,
      ddTotal: cat?.ddTotal != null ? round1(cat.ddTotal * p.vezes) : null,
      saltos: cat?.saltos ?? [],
      detalhe: cat?.detalhe ?? [],
      tempoMetric:
        p.formato === "MEDICAO" ? (cat?.metrica ?? "TOF") : null,
      extra: false,
    };
  }

  const linhas = atletasIds
    .map((aid) => atletas.find((a) => a.id === aid))
    .filter((a): a is NonNullable<typeof a> => !!a)
    .map((a) => {
      const grupo = grupos.find((g) => g.atletaIds.includes(a.id));
      const planeadas = grupo ? passagensDoAtleta(grupo, a.id) : [];
      const chavesPlano = new Set(planeadas.map((p) => p.id));
      const passagens: ItemLive[] = planeadas.map((p) => {
        const base = resolvePlan(a.id, p);
        const reg = regMapPass.get(`${a.id}|${p.id}`);
        return {
          ...base,
          feito: !!reg,
          falhou: reg?.falhou ?? false,
          tempo: reg?.tempo ?? null,
        };
      });
      // Extras (criados ao vivo, fora do plano)
      for (const r of regPassagens) {
        if (r.atletaId !== a.id) continue;
        const ch = r.chave ?? r.id;
        if (chavesPlano.has(ch)) continue;
        passagens.push({
          chave: ch,
          rotulo: r.rotulo,
          formato: r.formato,
          serieId: r.serieId,
          serieSlot: r.serieSlot,
          passagemId: r.passagemId,
          vezes: r.vezes,
          ddTotal: r.ddTotal,
          saltos: Array.isArray(r.saltos) ? (r.saltos as string[]) : [],
          detalhe: [],
          tempoMetric: (r.tempoMetric as "TOF" | "CRONOMETRO" | null) ?? null,
          extra: true,
          feito: true,
          falhou: r.falhou,
          tempo: r.tempo,
        });
      }
      const r = regSessao.get(a.id);
      return {
        atletaId: a.id,
        nome: a.nome,
        escalao: a.escalao,
        divisao: a.divisao,
        presenca: r?.presenca ?? "PRESENTE",
        observacoes: r?.observacoes ?? "",
        passagens,
      };
    });

  // Catálogo de passagens/medições para "adicionar passagem" no live.
  const catalogo = passCatRaw.map((p) => ({
    id: p.id,
    nome: p.nome,
    saltos: p.saltos.map((s) => s.salto.codigoFIG),
    dd: p.ddTotal,
    medicao: p.tipo === "MEDICAO",
    metrica: (p.metricaMedicao as "TOF" | "CRONOMETRO" | null) ?? null,
  }));
  // Séries do atleta por slot (para adicionar a série dele no live).
  const slotsPorAtleta: Record<
    string,
    { slot: number; serieId: string; serieNome: string; saltos: string[]; dd: number }[]
  > = {};
  for (const s of slotsRaw) {
    (slotsPorAtleta[s.atletaId] ??= []).push({
      slot: s.slot,
      serieId: s.serieId,
      serieNome: s.serie.nome,
      saltos: s.serie.saltos.map((ss) => ss.salto.codigoFIG),
      dd: round1(s.serie.saltos.reduce((a, b) => a + b.salto.dd, 0)),
    });
  }

  return (
    <SessaoLiveClient
      sessaoId={sessao.id}
      nome={sessao.nomeSessao ?? "Treino"}
      data={sessao.data.toISOString().slice(0, 10)}
      horaInicio={sessao.horaInicio}
      emCurso={sessao.emCurso}
      realizada={sessao.realizada}
      linhas={linhas}
      catalogo={catalogo}
      saltos={saltosRaw}
      slotsPorAtleta={slotsPorAtleta}
    />
  );
}
