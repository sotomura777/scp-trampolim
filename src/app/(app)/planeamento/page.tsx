import { prisma } from "@/lib/prisma";
import {
  segundaDaSemana,
  adicionarDias,
  hojeStr,
  fromDateStr,
} from "@/lib/semana";
import { PlaneamentoClient, type SessaoDto } from "./planeamento-client";
import { lerGrupos } from "./grupos";

const RE = /^\d{4}-\d{2}-\d{2}$/;
const VISTAS = ["ano", "mes", "semana", "dia"] as const;
type Vista = (typeof VISTAS)[number];

export default async function PlaneamentoPage({
  searchParams,
}: {
  searchParams: Promise<{
    vista?: string;
    ref?: string;
    atleta?: string;
    semana?: string;
    dia?: string;
  }>;
}) {
  const sp = await searchParams;

  // Resolve a vista + data de referência (com retrocompatibilidade dos
  // antigos parâmetros ?dia= e ?semana=).
  let vista: Vista;
  let ref: string;
  if (sp.dia && RE.test(sp.dia)) {
    vista = "dia";
    ref = sp.dia;
  } else if (sp.semana && RE.test(sp.semana)) {
    vista = "semana";
    ref = segundaDaSemana(sp.semana);
  } else {
    vista = (VISTAS as readonly string[]).includes(sp.vista ?? "")
      ? (sp.vista as Vista)
      : "semana";
    ref = sp.ref && RE.test(sp.ref) ? sp.ref : hojeStr();
  }
  const atleta = sp.atleta ?? "equipa";

  // Intervalo a carregar conforme a vista.
  let inicio: string;
  let fim: string;
  if (vista === "ano") {
    const ano = Number(ref.slice(0, 4));
    inicio = `${ano}-01-01`;
    fim = `${ano + 1}-01-01`;
  } else if (vista === "mes") {
    const primeiro = ref.slice(0, 7) + "-01";
    inicio = segundaDaSemana(primeiro);
    fim = adicionarDias(inicio, 42);
  } else {
    inicio = segundaDaSemana(ref);
    fim = adicionarDias(inicio, 7);
  }

  const overview = vista === "ano" || vista === "mes";

  // Sempre carregados (todas as vistas): atletas, horário-base, treinos-tipo
  // e a lista completa de períodos (para o editor no hub).
  const [atletas, recorrentesRaw, templates, periodosRaw] = await Promise.all([
    prisma.atleta.findMany({
      where: { ativo: true },
      orderBy: { nome: "asc" },
      select: { id: true, nome: true, escalao: true, divisao: true },
    }),
    prisma.treinoRecorrente.findMany({
      orderBy: [{ diaSemana: "asc" }, { ordem: "asc" }],
      include: { template: { select: { nome: true } } },
    }),
    prisma.sessaoTemplate.findMany({
      orderBy: { criadoEm: "desc" },
      select: { id: true, nome: true },
    }),
    prisma.periodo.findMany({ orderBy: { dataInicio: "asc" } }),
  ]);

  const periodosTodos = periodosRaw.map((p) => ({
    id: p.id,
    nome: p.nome,
    dataInicio: p.dataInicio.toISOString().slice(0, 10),
    dataFim: p.dataFim.toISOString().slice(0, 10),
    objetivo: p.objetivo,
    cor: p.cor,
  }));

  const recorrentes = recorrentesRaw.map((r) => ({
    id: r.id,
    nome: r.nome,
    diaSemana: r.diaSemana,
    horaInicio: r.horaInicio,
    duracaoMin: r.duracaoMin,
    atletasIds: (r.atletasIds ?? []) as unknown as string[],
    templateId: r.templateId,
    templateNome: r.template?.nome ?? null,
  }));

  // Defaults (preenchidos consoante a vista).
  let sessoesDto: SessaoDto[] = [];
  let saltos: { id: string; codigoFIG: string; nome: string; dd: number }[] = [];
  let passagensCat: { id: string; nome: string; saltos: string[] }[] = [];
  let medicoes: { id: string; nome: string; saltos: string[] }[] = [];
  let exercicios: {
    id: string;
    nome: string;
    categoria: string | null;
    series: number | null;
    reps: string | null;
    peso: string | null;
  }[] = [];
  let blocos: { id: string; nome: string; tipo: string; itens: unknown }[] = [];
  let periodosDto: {
    id: string;
    nome: string;
    dataInicio: string;
    dataFim: string;
    cor: string | null;
  }[] = [];
  let competicoesDto: {
    id: string;
    nome: string;
    local: string;
    dataInicio: string;
    dataFim: string;
  }[] = [];
  let eventosDto: {
    id: string;
    titulo: string;
    tipo: string;
    atletaId: string | null;
    dataInicio: string;
    dataFim: string;
  }[] = [];

  if (overview) {
    // Vistas Ano/Mês: sessões (lite) + períodos + competições + eventos.
    const [sessoes, periodos, competicoes, eventos] = await Promise.all([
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
      prisma.periodo.findMany({
        where: {
          dataInicio: { lt: fromDateStr(fim) },
          dataFim: { gte: fromDateStr(inicio) },
        },
        orderBy: { dataInicio: "asc" },
      }),
      prisma.competicao.findMany({
        // Só as que tocam o intervalo visível (sem limite inferior, cada
        // render puxava o histórico inteiro de competições).
        where: {
          dataInicio: { lt: fromDateStr(fim) },
          OR: [
            { dataFim: { gte: fromDateStr(inicio) } },
            { dataFim: null, dataInicio: { gte: fromDateStr(inicio) } },
          ],
        },
        orderBy: { dataInicio: "asc" },
        select: {
          id: true,
          nome: true,
          local: true,
          dataInicio: true,
          dataFim: true,
        },
      }),
      prisma.evento.findMany({
        where: {
          data: { lt: fromDateStr(fim) },
          OR: [
            { dataFim: { gte: fromDateStr(inicio) } },
            { dataFim: null, data: { gte: fromDateStr(inicio) } },
          ],
        },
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

    sessoesDto = sessoes.map((s) => ({
      id: s.id,
      data: s.data.toISOString().slice(0, 10),
      nomeSessao: s.nomeSessao ?? "",
      horaInicio: s.horaInicio,
      duracaoMin: null,
      atletasIds: (s.atletasIds ?? []) as unknown as string[],
      grupos: [],
    }));
    periodosDto = periodos.map((p) => ({
      id: p.id,
      nome: p.nome,
      dataInicio: p.dataInicio.toISOString().slice(0, 10),
      dataFim: p.dataFim.toISOString().slice(0, 10),
      cor: p.cor,
    }));
    competicoesDto = competicoes
      .map((c) => ({
        id: c.id,
        nome: c.nome,
        local: c.local,
        dataInicio: c.dataInicio.toISOString().slice(0, 10),
        dataFim: (c.dataFim ?? c.dataInicio).toISOString().slice(0, 10),
      }))
      .filter((c) => c.dataFim >= inicio);
    eventosDto = eventos
      .map((e) => ({
        id: e.id,
        titulo: e.titulo,
        tipo: e.tipo,
        atletaId: e.atletaId,
        dataInicio: e.data.toISOString().slice(0, 10),
        dataFim: (e.dataFim ?? e.data).toISOString().slice(0, 10),
      }))
      .filter((e) => e.dataFim >= inicio);
  } else {
    // Vistas Semana/Dia: sessões completas + catálogo para os diálogos + competições.
    const [
      sessoes,
      saltosRaw,
      passagensRaw,
      medicoesRaw,
      exerciciosRaw,
      blocosRaw,
      competicoes,
    ] = await Promise.all([
      prisma.sessao.findMany({
        where: { data: { gte: fromDateStr(inicio), lt: fromDateStr(fim) } },
        orderBy: [{ data: "asc" }, { horaInicio: "asc" }],
      }),
      prisma.salto.findMany({
        orderBy: [{ dd: "asc" }, { nome: "asc" }],
        select: { id: true, codigoFIG: true, nome: true, dd: true },
      }),
      prisma.passagem.findMany({
        where: { tipo: { not: "MEDICAO" } },
        orderBy: { nome: "asc" },
        select: {
          id: true,
          nome: true,
          saltos: {
            orderBy: { ordem: "asc" },
            select: { salto: { select: { codigoFIG: true } } },
          },
        },
      }),
      prisma.passagem.findMany({
        where: { tipo: "MEDICAO" },
        orderBy: { nome: "asc" },
        select: {
          id: true,
          nome: true,
          saltos: {
            orderBy: { ordem: "asc" },
            select: { salto: { select: { codigoFIG: true } } },
          },
        },
      }),
      prisma.exercicio.findMany({
        orderBy: { nome: "asc" },
        select: {
          id: true,
          nome: true,
          categoria: true,
          series: true,
          reps: true,
          peso: true,
        },
      }),
      prisma.plano.findMany({
        orderBy: { nome: "asc" },
        select: { id: true, nome: true, tipo: true, itens: true },
      }),
      prisma.competicao.findMany({
        where: { dataInicio: { lt: fromDateStr(fim) } },
        orderBy: { dataInicio: "asc" },
        select: {
          id: true,
          nome: true,
          local: true,
          dataInicio: true,
          dataFim: true,
        },
      }),
    ]);

    competicoesDto = competicoes
      .map((c) => ({
        id: c.id,
        nome: c.nome,
        local: c.local,
        dataInicio: c.dataInicio.toISOString().slice(0, 10),
        dataFim: (c.dataFim ?? c.dataInicio).toISOString().slice(0, 10),
      }))
      .filter((c) => c.dataFim >= inicio);

    sessoesDto = sessoes.map((s) => ({
      id: s.id,
      data: s.data.toISOString().slice(0, 10),
      nomeSessao: s.nomeSessao ?? "",
      horaInicio: s.horaInicio,
      duracaoMin: s.duracaoMin,
      atletasIds: (s.atletasIds ?? []) as unknown as string[],
      grupos: lerGrupos(
        s.blocos,
        (s.atletasIds ?? []) as unknown as string[],
      ),
    }));
    saltos = saltosRaw;
    const mapPass = (
      ps: { id: string; nome: string; saltos: { salto: { codigoFIG: string } }[] }[],
    ) =>
      ps.map((p) => ({
        id: p.id,
        nome: p.nome,
        saltos: p.saltos.map((s) => s.salto.codigoFIG),
      }));
    passagensCat = mapPass(passagensRaw);
    medicoes = mapPass(medicoesRaw);
    exercicios = exerciciosRaw;
    blocos = blocosRaw;
  }

  return (
    <PlaneamentoClient
      vista={vista}
      dataRef={ref}
      atleta={atleta}
      sessoes={sessoesDto}
      atletas={atletas}
      saltos={saltos}
      passagens={passagensCat}
      medicoes={medicoes}
      exercicios={exercicios}
      blocos={blocos}
      templates={templates}
      recorrentes={recorrentes}
      periodos={periodosDto}
      periodosTodos={periodosTodos}
      competicoes={competicoesDto}
      eventos={eventosDto}
    />
  );
}
