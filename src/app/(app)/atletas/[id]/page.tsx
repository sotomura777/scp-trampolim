import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { fromDateStr } from "@/lib/semana";
import { AtletaFicha } from "./atleta-ficha";

export default async function AtletaPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const atleta = await prisma.atleta.findUnique({ where: { id } });
  if (!atleta) notFound();

  const [niveis, marcacoes, series, aprendizagens, objetivos, problemas, notas, saltos] =
    await Promise.all([
      prisma.nivel.findMany({
        orderBy: { numero: "asc" },
        include: {
          requisitos: {
            orderBy: { obrigatorio: "desc" },
            include: { salto: { select: { codigoFIG: true, nome: true } } },
          },
        },
      }),
      prisma.marcacaoRequisito.findMany({
        where: { atletaId: id },
        include: { marcadoPor: { select: { name: true } } },
      }),
      prisma.serie.findMany({
        where: {
          OR: [
            { atletaId: id },
            { escalaoObrigatorio: atleta.escalao },
            { divisaoObrigatoria: atleta.divisao },
          ],
        },
        orderBy: { nome: "asc" },
        select: {
          id: true,
          nome: true,
          tipo: true,
          ddTotal: true,
          atletaId: true,
        },
      }),
      prisma.saltoAprendizagem.findMany({
        where: { atletaId: id },
        orderBy: { dataInicio: "desc" },
        include: { salto: { select: { codigoFIG: true, nome: true } } },
      }),
      prisma.objetivo.findMany({
        where: { atletaId: id },
        orderBy: { cumprido: "asc" },
      }),
      prisma.problemaTecnico.findMany({
        where: { atletaId: id },
        orderBy: [{ resolvido: "asc" }, { prioridade: "asc" }],
      }),
      prisma.notaAtleta.findMany({
        where: { atletaId: id },
        orderBy: { criadaEm: "desc" },
        include: { autor: { select: { name: true } } },
      }),
      prisma.salto.findMany({
        orderBy: [{ dd: "asc" }, { nome: "asc" }],
        select: { id: true, codigoFIG: true, nome: true },
      }),
    ]);

  // Dados do calendário do atleta (ano atual)
  const ano = new Date().getFullYear();
  const iniAno = fromDateStr(`${ano}-01-01`);
  const fimAno = fromDateStr(`${ano + 1}-01-01`);
  const [sessoesAno, eventosAno, inscricoesAno, periodosAno] = await Promise.all([
    prisma.sessao.findMany({
      where: { data: { gte: iniAno, lt: fimAno } },
      select: {
        data: true,
        nomeSessao: true,
        horaInicio: true,
        atletasIds: true,
      },
    }),
    prisma.evento.findMany({
      where: { OR: [{ atletaId: id }, { atletaId: null }], data: { lt: fimAno } },
      orderBy: { data: "asc" },
      select: {
        id: true,
        titulo: true,
        tipo: true,
        atletaId: true,
        data: true,
        dataFim: true,
      },
    }),
    prisma.inscricaoCompeticao.findMany({
      where: { atletaId: id },
      select: {
        competicao: {
          select: { nome: true, dataInicio: true, dataFim: true },
        },
      },
    }),
    prisma.periodo.findMany({
      where: { dataInicio: { lt: fimAno }, dataFim: { gte: iniAno } },
      select: { nome: true, cor: true, dataInicio: true, dataFim: true },
    }),
  ]);
  const calendario = {
    ano,
    sessoes: sessoesAno
      .filter((s) =>
        ((s.atletasIds ?? []) as unknown as string[]).includes(id),
      )
      .map((s) => ({
        data: s.data.toISOString().slice(0, 10),
        nome: s.nomeSessao ?? "Treino",
        hora: s.horaInicio,
      })),
    eventos: eventosAno.map((e) => ({
      id: e.id,
      titulo: e.titulo,
      tipo: e.tipo,
      atletaId: e.atletaId,
      dataInicio: e.data.toISOString().slice(0, 10),
      dataFim: (e.dataFim ?? e.data).toISOString().slice(0, 10),
    })),
    competicoes: inscricoesAno.map((i) => ({
      nome: i.competicao.nome,
      dataInicio: i.competicao.dataInicio.toISOString().slice(0, 10),
      dataFim: (i.competicao.dataFim ?? i.competicao.dataInicio)
        .toISOString()
        .slice(0, 10),
    })),
    periodos: periodosAno.map((p) => ({
      nome: p.nome,
      cor: p.cor,
      dataInicio: p.dataInicio.toISOString().slice(0, 10),
      dataFim: p.dataFim.toISOString().slice(0, 10),
    })),
  };

  const medicoesRaw = await prisma.medicao.findMany({
    where: { atletaId: id },
    orderBy: { data: "asc" },
    include: { categoria: { select: { nome: true } } },
  });
  const medicoesDto = medicoesRaw.map((m) => ({
    data: m.data.toISOString().slice(0, 10),
    valor: m.valor,
    categoria: m.categoria.nome,
    tipo: m.metric, // métrica: TOF ou CRONOMETRO
  }));

  const [todasSeries, slotsRaw, temposRaw, registosAtleta, passagensCat] =
    await Promise.all([
      prisma.serie.findMany({
        orderBy: { nome: "asc" },
        select: { id: true, nome: true },
      }),
      prisma.atletaSerie.findMany({
        where: { atletaId: id },
        orderBy: { slot: "asc" },
        include: { serie: { select: { nome: true } } },
      }),
      prisma.tempoSerie.findMany({
        where: { atletaId: id },
        orderBy: { data: "asc" },
        include: { serie: { select: { nome: true } } },
      }),
      prisma.registoSessao.findMany({
        where: { atletaId: id },
        select: { presenca: true, passagens: true },
      }),
      prisma.passagem.findMany({
        orderBy: { nome: "asc" },
        select: { nome: true, ddTotal: true, _count: { select: { saltos: true } } },
      }),
    ]);

  const nPassagens = registosAtleta.map((r) =>
    Array.isArray(r.passagens)
      ? (r.passagens as unknown as { feito?: boolean }[]).filter((p) => p.feito)
          .length
      : 0,
  );
  const treino = {
    treinos: registosAtleta.length,
    mediaPassagens: nPassagens.length
      ? Math.round((nPassagens.reduce((a, b) => a + b, 0) / nPassagens.length) * 10) /
        10
      : 0,
    presente: registosAtleta.filter(
      (r) => r.presenca === "PRESENTE" || r.presenca === "ATRASO",
    ).length,
    faltas: registosAtleta.filter(
      (r) => r.presenca === "FALTA" || r.presenca === "FALTA_JUSTIFICADA",
    ).length,
    saltosPorPassagem: passagensCat.map((p) => ({
      label: p.nome,
      valor: p._count.saltos,
    })),
    ddPorPassagem: passagensCat.map((p) => ({
      label: p.nome,
      valor: p.ddTotal,
    })),
  };
  const slots = [1, 2, 3, 4].map((s) => {
    const a = slotsRaw.find((x) => x.slot === s);
    return {
      slot: s,
      serieId: a?.serieId ?? null,
      serieNome: a?.serie.nome ?? null,
    };
  });
  const temposSerieDto = temposRaw.map((t) => ({
    data: t.data.toISOString().slice(0, 10),
    valor: t.valor,
    categoria: t.serie.nome,
    tipo: t.metric,
  }));

  const treinador = atleta.treinadorPrincipalId
    ? await prisma.user.findUnique({
        where: { id: atleta.treinadorPrincipalId },
        select: { name: true },
      })
    : null;

  const marcadoMap = new Map(
    marcacoes.map((m) => [
      m.requisitoId,
      {
        cumpridoEm: m.cumpridoEm.toISOString().slice(0, 10),
        por: m.marcadoPor?.name ?? "—",
      },
    ]),
  );

  let xpTotal = 0;
  const niveisDto = niveis.map((n) => {
    const requisitos = n.requisitos.map((r) => {
      const mark = marcadoMap.get(r.id);
      if (mark) xpTotal += r.xp;
      return {
        id: r.id,
        tipo: r.tipo,
        obrigatorio: r.obrigatorio,
        descricao: r.descricao,
        xp: r.xp,
        saltoNome: r.salto ? `${r.salto.codigoFIG} · ${r.salto.nome}` : null,
        marcado: !!mark,
        cumpridoEm: mark?.cumpridoEm ?? null,
        por: mark?.por ?? null,
      };
    });
    const obrig = requisitos.filter((r) => r.obrigatorio);
    const obrigDone = obrig.filter((r) => r.marcado).length;
    const completo = obrig.length === 0 ? true : obrigDone === obrig.length;
    return {
      id: n.id,
      numero: n.numero,
      nome: n.nome,
      cor: n.cor,
      requisitos,
      obrigTotal: obrig.length,
      obrigDone,
      completo,
    };
  });

  // nível atual = mais alto conquistado consecutivamente desde 0
  let nivelAtual = -1;
  for (const n of niveisDto) {
    if (n.completo) nivelAtual = n.numero;
    else break;
  }

  const dto = {
    id: atleta.id,
    nome: atleta.nome,
    dataNascimento: atleta.dataNascimento.toISOString().slice(0, 10),
    escalao: atleta.escalao,
    divisao: atleta.divisao,
    ativo: atleta.ativo,
    foto: atleta.foto,
    contactoEnc: atleta.contactoEnc,
    treinadorNome: treinador?.name ?? null,
  };

  return (
    <AtletaFicha
      atleta={dto}
      calendario={calendario}
      medicoes={medicoesDto}
      temposSerie={temposSerieDto}
      slots={slots}
      todasSeries={todasSeries}
      treino={treino}
      niveis={niveisDto}
      nivelAtual={nivelAtual}
      xpTotal={xpTotal}
      series={series.map((s) => ({
        id: s.id,
        nome: s.nome,
        tipo: s.tipo,
        ddTotal: s.ddTotal,
        pessoal: s.atletaId === id,
      }))}
      aprendizagens={aprendizagens.map((a) => ({
        id: a.id,
        saltoId: a.saltoId,
        saltoNome: `${a.salto.codigoFIG} · ${a.salto.nome}`,
        estado: a.estado,
        notas: a.notas,
      }))}
      objetivos={objetivos.map((o) => ({
        id: o.id,
        epoca: o.epoca,
        descricao: o.descricao,
        prazo: o.prazo ? o.prazo.toISOString().slice(0, 10) : null,
        cumprido: o.cumprido,
      }))}
      problemas={problemas.map((p) => ({
        id: p.id,
        descricao: p.descricao,
        prioridade: p.prioridade,
        resolvido: p.resolvido,
      }))}
      notas={notas.map((n) => ({
        id: n.id,
        texto: n.texto,
        autor: n.autor?.name ?? "—",
        criadaEm: n.criadaEm.toISOString().slice(0, 10),
      }))}
      saltos={saltos}
    />
  );
}
