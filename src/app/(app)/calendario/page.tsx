import { prisma } from "@/lib/prisma";
import {
  segundaDaSemana,
  adicionarDias,
  hojeStr,
  fromDateStr,
} from "@/lib/semana";
import { CalendarioClient } from "./calendario-client";

const RE = /^\d{4}-\d{2}-\d{2}$/;

export default async function CalendarioPage({
  searchParams,
}: {
  searchParams: Promise<{ vista?: string; ref?: string; atleta?: string }>;
}) {
  const sp = await searchParams;
  const vista = sp.vista === "ano" ? "ano" : "mes";
  const ref = sp.ref && RE.test(sp.ref) ? sp.ref : hojeStr();
  const atleta = sp.atleta ?? "equipa";

  let inicio: string;
  let fim: string;
  if (vista === "ano") {
    const ano = Number(ref.slice(0, 4));
    inicio = `${ano}-01-01`;
    fim = `${ano + 1}-01-01`;
  } else {
    const primeiro = ref.slice(0, 7) + "-01";
    inicio = segundaDaSemana(primeiro);
    fim = adicionarDias(inicio, 42);
  }

  const [sessoes, atletas, periodos] = await Promise.all([
    prisma.sessao.findMany({
      where: { data: { gte: fromDateStr(inicio), lt: fromDateStr(fim) } },
      orderBy: [{ data: "asc" }, { horaInicio: "asc" }],
      select: {
        id: true,
        data: true,
        nomeSessao: true,
        horaInicio: true,
        atletasIds: true,
      },
    }),
    prisma.atleta.findMany({
      where: { ativo: true },
      orderBy: { nome: "asc" },
      select: { id: true, nome: true },
    }),
    prisma.periodo.findMany({
      where: {
        dataInicio: { lt: fromDateStr(fim) },
        dataFim: { gte: fromDateStr(inicio) },
      },
      orderBy: { dataInicio: "asc" },
    }),
  ]);

  const [competicoes, eventos] = await Promise.all([
    prisma.competicao.findMany({
      where: { dataInicio: { lt: fromDateStr(fim) } },
      orderBy: { dataInicio: "asc" },
      select: { id: true, nome: true, dataInicio: true, dataFim: true },
    }),
    prisma.evento.findMany({
      where: { data: { lt: fromDateStr(fim) } },
      orderBy: { data: "asc" },
      select: {
        id: true,
        titulo: true,
        tipo: true,
        data: true,
        dataFim: true,
        atletaId: true,
      },
    }),
  ]);
  const eventosDto = eventos
    .map((e) => ({
      id: e.id,
      titulo: e.titulo,
      tipo: e.tipo,
      atletaId: e.atletaId,
      dataInicio: e.data.toISOString().slice(0, 10),
      dataFim: (e.dataFim ?? e.data).toISOString().slice(0, 10),
    }))
    .filter((e) => e.dataFim >= inicio);
  const competicoesDto = competicoes
    .map((c) => ({
      id: c.id,
      nome: c.nome,
      dataInicio: c.dataInicio.toISOString().slice(0, 10),
      dataFim: (c.dataFim ?? c.dataInicio).toISOString().slice(0, 10),
    }))
    .filter((c) => c.dataFim >= inicio);

  const sessoesDto = sessoes.map((s) => ({
    id: s.id,
    data: s.data.toISOString().slice(0, 10),
    nomeSessao: s.nomeSessao ?? "",
    horaInicio: s.horaInicio,
    atletasIds: (s.atletasIds ?? []) as unknown as string[],
  }));

  const periodosDto = periodos.map((p) => ({
    id: p.id,
    nome: p.nome,
    dataInicio: p.dataInicio.toISOString().slice(0, 10),
    dataFim: p.dataFim.toISOString().slice(0, 10),
    cor: p.cor,
  }));

  return (
    <CalendarioClient
      vista={vista}
      dataRef={ref}
      atleta={atleta}
      sessoes={sessoesDto}
      atletas={atletas}
      periodos={periodosDto}
      competicoes={competicoesDto}
      eventos={eventosDto}
    />
  );
}
