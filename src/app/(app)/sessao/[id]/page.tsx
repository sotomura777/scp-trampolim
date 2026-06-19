import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { SessaoLiveClient } from "./sessao-client";
import { type Momento } from "../../planeamento/planeamento-client";

type Item = {
  kind: "serie" | "passagem" | "texto";
  refId?: string;
  nome?: string;
  vezes?: number;
  texto?: string;
};
type Passagem = { nome: string; vezes: number | null; feito: boolean; extra?: boolean };

export default async function SessaoPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const sessao = await prisma.sessao.findUnique({ where: { id } });
  if (!sessao) notFound();

  const atletasIds = (sessao.atletasIds ?? []) as unknown as string[];
  const momentos = (sessao.blocos ?? []) as unknown as Momento[];

  // planos referenciados nos momentos de trampolim (para expandir em passagens)
  const planoIds = new Set<string>();
  for (const m of momentos) {
    if (m.tipo !== "TRAMPOLIM") continue;
    if (m.modo === "PARTILHADO" && m.planoId) planoIds.add(m.planoId);
    if (m.modo === "INDIVIDUAL")
      for (const c of m.porAtleta ?? []) if (c.planoId) planoIds.add(c.planoId);
  }

  const [atletas, registos, categorias, medicoes, planos, slotsRaw, temposRaw] =
    await Promise.all([
      prisma.atleta.findMany({
        where: { id: { in: atletasIds } },
        select: { id: true, nome: true, escalao: true, divisao: true },
      }),
      prisma.registoSessao.findMany({ where: { sessaoId: id } }),
      prisma.categoriaMedicao.findMany({
        where: { ativo: true },
        orderBy: [{ ordem: "asc" }, { nome: "asc" }],
        select: { id: true, nome: true },
      }),
      prisma.medicao.findMany({
        where: { atletaId: { in: atletasIds }, data: sessao.data },
        select: { atletaId: true, categoriaId: true, metric: true, valor: true },
      }),
      planoIds.size
        ? prisma.plano.findMany({
            where: { id: { in: [...planoIds] } },
            select: { id: true, itens: true },
          })
        : Promise.resolve([] as { id: string; itens: unknown }[]),
      prisma.atletaSerie.findMany({
        where: { atletaId: { in: atletasIds } },
        orderBy: { slot: "asc" },
        include: { serie: { select: { nome: true } } },
      }),
      prisma.tempoSerie.findMany({
        where: { atletaId: { in: atletasIds }, data: sessao.data },
        select: { atletaId: true, serieId: true, metric: true, valor: true },
      }),
    ]);

  const slotsPorAtleta: Record<
    string,
    { slot: number; serieId: string; serieNome: string }[]
  > = {};
  for (const s of slotsRaw)
    (slotsPorAtleta[s.atletaId] ??= []).push({
      slot: s.slot,
      serieId: s.serieId,
      serieNome: s.serie.nome,
    });
  const temposSerie: Record<
    string,
    Record<string, { TOF?: number; CRONOMETRO?: number }>
  > = {};
  for (const t of temposRaw) {
    const a = (temposSerie[t.atletaId] ??= {});
    (a[t.serieId] ??= {})[t.metric as "TOF" | "CRONOMETRO"] = t.valor;
  }

  const planoMap = new Map<string, Item[]>(
    planos.map((p) => [p.id, (p.itens ?? []) as unknown as Item[]]),
  );
  const expandPlano = (planoId: string): { nome: string; vezes: number | null }[] =>
    (planoMap.get(planoId) ?? []).map((it) =>
      it.kind === "texto"
        ? { nome: it.texto ?? "(exercício)", vezes: null }
        : { nome: it.nome ?? "(salto)", vezes: it.vezes ?? null },
    );

  function definidasPara(atletaId: string): { nome: string; vezes: number | null }[] {
    const out: { nome: string; vezes: number | null }[] = [];
    for (const m of momentos) {
      if (m.tipo !== "TRAMPOLIM") continue;
      if (m.modo === "PARTILHADO") {
        if (m.planoId) out.push(...expandPlano(m.planoId));
      } else {
        const c = (m.porAtleta ?? []).find((x) => x.atletaId === atletaId);
        if (!c) continue;
        if (c.planoId) out.push(...expandPlano(c.planoId));
        for (const it of c.itens ?? [])
          out.push({ nome: it.nome, vezes: it.vezes });
      }
    }
    return out;
  }

  const regMap = new Map(registos.map((r) => [r.atletaId, r]));
  const medMap: Record<string, Record<string, { TOF?: number; CRONOMETRO?: number }>> = {};
  for (const m of medicoes) {
    const a = (medMap[m.atletaId] ??= {});
    (a[m.categoriaId] ??= {})[m.metric as "TOF" | "CRONOMETRO"] = m.valor;
  }

  const linhas = atletasIds
    .map((aid) => atletas.find((a) => a.id === aid))
    .filter((a): a is NonNullable<typeof a> => !!a)
    .map((a) => {
      const r = regMap.get(a.id);
      const salvas = Array.isArray(r?.passagens)
        ? (r.passagens as unknown as Passagem[])
        : [];
      const definidas = definidasPara(a.id);
      // merge: definidas com feito guardado + extras guardados
      const checklist: Passagem[] = definidas.map((d) => ({
        nome: d.nome,
        vezes: d.vezes,
        feito: salvas.find((s) => !s.extra && s.nome === d.nome)?.feito ?? false,
      }));
      for (const s of salvas)
        if (s.extra) checklist.push({ ...s, extra: true });
      return {
        atletaId: a.id,
        nome: a.nome,
        escalao: a.escalao,
        divisao: a.divisao,
        presenca: r?.presenca ?? "PRESENTE",
        observacoes: r?.observacoes ?? "",
        passagens: checklist,
      };
    });

  return (
    <SessaoLiveClient
      sessaoId={sessao.id}
      nome={sessao.nomeSessao ?? "Treino"}
      data={sessao.data.toISOString().slice(0, 10)}
      horaInicio={sessao.horaInicio}
      momentos={momentos}
      linhas={linhas}
      categorias={categorias}
      medicoes={medMap}
      slotsPorAtleta={slotsPorAtleta}
      temposSerie={temposSerie}
    />
  );
}
