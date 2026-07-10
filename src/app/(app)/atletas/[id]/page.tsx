import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { fromDateStr, toDateStr, escalaoNaEpoca, hojeStr } from "@/lib/semana";
import { calcularStatsTreino } from "@/lib/estatisticas-treino";
import { getFgpConfig } from "@/lib/fgp-config";
import { AtletaFicha } from "./atleta-ficha";

export default async function AtletaPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { id } = await params;
  const { tab } = await searchParams;

  const atleta = await prisma.atleta.findUnique({ where: { id } });
  if (!atleta) notFound();
  // Escalão sempre derivado da idade (regra FGP: ano em que a época termina)
  // — o campo gravado pode estar desatualizado (viragem de ano/época).
  const escalaoAtual = escalaoNaEpoca(
    atleta.dataNascimento.toISOString().slice(0, 10),
    hojeStr(),
  );

  const [niveis, marcacoes, series, aprendizagens, objetivos, problemas, notas, saltos] =
    await Promise.all([
      prisma.nivel.findMany({
        orderBy: { numero: "asc" },
        include: {
          requisitos: {
            orderBy: { obrigatorio: "desc" },
            include: {
              salto: { select: { codigoFIG: true, nome: true } },
              serie: { select: { nome: true } },
            },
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
            { escalaoObrigatorio: escalaoAtual },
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
        include: {
          salto: {
            select: {
              codigoFIG: true,
              nome: true,
              notasAprendizagem: true,
              etapas: {
                orderBy: [{ secao: "asc" }, { ramo: "asc" }, { ordem: "asc" }],
                select: {
                  id: true,
                  secao: true,
                  ramo: true,
                  ordem: true,
                  titulo: true,
                  obrigatorio: true,
                  blocos: {
                    orderBy: { ordem: "asc" },
                    select: {
                      id: true,
                      ordem: true,
                      categoria: true,
                      nome: true,
                      descricao: true,
                      criterio: true,
                      obrigatorio: true,
                    },
                  },
                },
              },
            },
          },
        },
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
        select: { id: true, codigoFIG: true, nome: true, dd: true, grupo: true },
      }),
    ]);

  // Dados do calendário do atleta (ano atual)
  const progressoBlocos = await prisma.progressoBloco.findMany({
    where: { atletaId: id, concluido: true },
    select: { blocoId: true },
  });
  const blocosFeitos = new Set(progressoBlocos.map((p) => p.blocoId));

  // Árvore de saltos com o estado deste atleta (desbloqueio por progresso).
  const saltosArvore = await prisma.salto.findMany({
    where: { familia: { not: null } },
    orderBy: [
      { mortais: "asc" },
      { tier: "asc" },
      { dd: "asc" },
      { codigoFIG: "asc" },
    ],
    select: {
      id: true,
      codigoFIG: true,
      nome: true,
      familia: true,
      mortais: true,
      tier: true,
      dd: true,
      preRequisitos: { select: { id: true } },
    },
  });
  // Árvore do atleta: um salto está dominado quando o fluxo de aprendizagem
  // está completo (todas as secções obrigatórias concluídas — mesma regra da
  // tab Aprendizagem) OU quando foi marcado PRONTO manualmente.
  type EtapaFluxo = {
    secao: number;
    ramo: number;
    obrigatorio: boolean;
    blocos: { id: string; obrigatorio: boolean }[];
  };
  function fluxoCompleto(etapas: EtapaFluxo[]): boolean {
    if (etapas.length === 0) return false;
    const etapaOk = (e: EtapaFluxo) =>
      e.blocos.filter((b) => b.obrigatorio).every((b) => blocosFeitos.has(b.id));
    const porSecao = new Map<number, Map<number, EtapaFluxo[]>>();
    for (const e of etapas) {
      const ramos = porSecao.get(e.secao) ?? new Map<number, EtapaFluxo[]>();
      porSecao.set(e.secao, ramos);
      ramos.set(e.ramo, [...(ramos.get(e.ramo) ?? []), e]);
    }
    let temObrigatorias = false;
    for (const ramos of porSecao.values()) {
      const obrig = [...ramos.values()].some((es) =>
        es.some((e) => e.obrigatorio),
      );
      if (!obrig) continue;
      temObrigatorias = true;
      // Secção concluída: algum ramo com todas as etapas obrigatórias ok.
      const concluida = [...ramos.values()].some((es) =>
        es.filter((e) => e.obrigatorio).every(etapaOk),
      );
      if (!concluida) return false;
    }
    return temObrigatorias;
  }
  const dominado = new Set<string>();
  for (const a of aprendizagens) {
    if (a.estado === "PRONTO" || fluxoCompleto(a.salto.etapas))
      dominado.add(a.saltoId);
  }
  const arvoreNodes = saltosArvore.map((s) => {
    const done = dominado.has(s.id);
    // "disponível" = ainda não dominado mas com todos os pré-requisitos
    // dominados (e tem pré-requisitos). Saltos de base ficam bloqueados até
    // o treinador os desbloquear.
    const allPre =
      s.preRequisitos.length > 0 &&
      s.preRequisitos.every((p) => dominado.has(p.id));
    const st: "done" | "avail" | "locked" = done
      ? "done"
      : allPre
        ? "avail"
        : "locked";
    return {
      id: s.id,
      codigoFIG: s.codigoFIG,
      nome: s.nome,
      familia: s.familia as string,
      mortais: s.mortais,
      tier: s.tier,
      dd: s.dd,
      preRequisitos: s.preRequisitos.map((p) => p.id),
      st,
    };
  });

  const ano = new Date().getFullYear();
  const iniAno = fromDateStr(`${ano}-01-01`);
  const fimAno = fromDateStr(`${ano + 1}-01-01`);
  const [sessoesAno, eventosAno, inscricoesAno, periodosAno] = await Promise.all([
    prisma.sessao.findMany({
      // Só as sessões deste atleta (o filtro por id era feito em JS depois
      // de carregar as sessões do ano de TODOS os atletas).
      where: {
        data: { gte: iniAno, lt: fimAno },
        atletasIds: { array_contains: id },
      },
      select: {
        data: true,
        nomeSessao: true,
        horaInicio: true,
        atletasIds: true,
      },
    }),
    prisma.evento.findMany({
      // Limite inferior: sem ele vinha o histórico de eventos de sempre.
      // (dataFim cobre eventos multi-dia que atravessam a viragem do ano)
      where: {
        OR: [{ atletaId: id }, { atletaId: null }],
        data: { lt: fimAno },
        AND: [
          { OR: [{ data: { gte: iniAno } }, { dataFim: { gte: iniAno } }] },
        ],
      },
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

  const categoriasRaw = await prisma.categoriaAtleta.findMany({
    where: { atletaId: id },
    orderBy: { epoca: "desc" },
  });
  const categoriasDto = categoriasRaw.map((c) => ({
    id: c.id,
    epoca: c.epoca,
    categoria: c.categoria,
  }));

  const [todasSeries, slotsRaw, registosAtleta] =
    await Promise.all([
      prisma.serie.findMany({
        where: { atletaId: null, parId: null },
        orderBy: { nome: "asc" },
        select: {
          id: true,
          nome: true,
          escalaoObrigatorio: true,
          saltos: {
            orderBy: { ordem: "asc" },
            select: {
              salto: { select: { codigoFIG: true, nome: true, dd: true } },
            },
          },
        },
      }),
      prisma.atletaSerie.findMany({
        where: { atletaId: id },
        orderBy: { slot: "asc" },
        include: {
          serie: {
            select: {
              nome: true,
              atletaId: true,
              saltos: {
                orderBy: { ordem: "asc" },
                select: {
                  saltoId: true,
                  salto: { select: { codigoFIG: true, nome: true, dd: true } },
                },
              },
            },
          },
        },
      }),
      prisma.registoSessao.findMany({
        where: { atletaId: id },
        select: { presenca: true },
      }),
    ]);

  // Passagens efetivamente feitas (tabela RegistoPassagem) — base das estatísticas.
  const regPass = await prisma.registoPassagem.findMany({
    where: { atletaId: id },
    select: {
      rotulo: true,
      falhou: true,
      ddTotal: true,
      tempo: true,
      tempoMetric: true,
      serieId: true,
      vezes: true,
      saltos: true,
      serie: { select: { _count: { select: { saltos: true } } } },
      sessao: { select: { data: true } },
    },
    orderBy: { criadoEm: "asc" },
  });
  // "Passagens" = soma de vezes (definição única em toda a app: um registo
  // com vezes=5 conta 5 passagens).
  const feitasTotal = regPass.reduce((s, r) => s + (r.vezes ?? 1), 0);
  // Falha é por item do plano ("pelo menos uma das N repetições falhou").
  const falhadas = regPass.filter((r) => r.falhou).length;
  const acertadasPct = regPass.length
    ? Math.round(((regPass.length - falhadas) / regPass.length) * 100)
    : null;
  const ddAcumulada =
    Math.round(regPass.reduce((s, r) => s + (r.ddTotal ?? 0), 0) * 10) / 10;
  // Agrupar por treino (data) para evolução
  const porData = new Map<string, { feitas: number; dd: number }>();
  for (const r of regPass) {
    const d = r.sessao.data.toISOString().slice(0, 10);
    const a = porData.get(d) ?? { feitas: 0, dd: 0 };
    a.feitas += r.vezes ?? 1;
    a.dd += r.ddTotal ?? 0;
    porData.set(d, a);
  }
  const feitasPorTreino = [...porData.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([data, v]) => ({ label: data.slice(5), valor: v.feitas }));
  const ddPorTreino = [...porData.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([data, v]) => ({
      label: data.slice(5),
      valor: Math.round(v.dd * 10) / 10,
    }));
  // Tempos cronometrados registados nas passagens (ToF/Cronómetro), por rótulo.
  // Fonte única: RegistoPassagem. Passagens de medição (sem série) vs séries.
  const pontoMedicao = (r: (typeof regPass)[number]) => ({
    data: r.sessao.data.toISOString().slice(0, 10),
    valor: r.tempo as number,
    categoria: r.rotulo,
    tipo: (r.tempoMetric as string) ?? "TOF",
  });
  const medicoesDto = regPass
    .filter((r) => r.tempo != null && r.serieId == null)
    .map(pontoMedicao);
  const temposSerieDto2 = regPass
    .filter((r) => r.tempo != null && r.serieId != null)
    .map(pontoMedicao);

  const treinos = registosAtleta.length;
  const treino = {
    treinos,
    feitasTotal,
    acertadasPct,
    ddAcumulada,
    mediaPassagens: treinos
      ? Math.round((feitasTotal / treinos) * 10) / 10
      : 0,
    presente: registosAtleta.filter(
      (r) => r.presenca === "PRESENTE" || r.presenca === "ATRASO",
    ).length,
    faltas: registosAtleta.filter(
      (r) => r.presenca === "FALTA" || r.presenca === "FALTA_JUSTIFICADA",
    ).length,
    feitasPorTreino,
    ddPorTreino,
  };
  const slots = [1, 2, 3, 4].map((s) => {
    const a = slotsRaw.find((x) => x.slot === s);
    const propria = !!a && a.serie.atletaId === id;
    return {
      slot: s,
      serieId: a?.serieId ?? null,
      serieNome: a?.serie.nome ?? null,
      propria,
      saltos: propria
        ? a!.serie.saltos.map((ss) => ({
            saltoId: ss.saltoId,
            codigoFIG: ss.salto.codigoFIG,
            nome: ss.salto.nome,
            dd: ss.salto.dd,
          }))
        : [],
    };
  });
  const temposSerieDto = temposSerieDto2;

  const treinador = atleta.treinadorPrincipalId
    ? await prisma.user.findUnique({
        where: { id: atleta.treinadorPrincipalId },
        select: { name: true },
      })
    : null;

  const treinadores = await prisma.user.findMany({
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });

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
        serieId: r.serieId,
        serieNome: r.serie?.nome ?? null,
        ddMinima: r.ddMinima,
        numSaltosSerie: r.numSaltosSerie,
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

  // nível atual = mais alto conquistado consecutivamente desde 0…
  let nivelAtual = -1;
  for (const n of niveisDto) {
    if (n.completo) nivelAtual = n.numero;
    else break;
  }
  // …mas conquistas ficam congeladas: nunca regride, mesmo que requisitos
  // tenham sido desmarcados/alterados entretanto.
  const conquistasAtleta = await prisma.nivelConquistado.findMany({
    where: { atletaId: id },
    select: { nivel: { select: { numero: true } } },
  });
  for (const c of conquistasAtleta)
    if (c.nivel.numero > nivelAtual) nivelAtual = c.nivel.numero;

  const melhorTotalAgg = await prisma.inscricaoCompeticao.aggregate({
    where: { atletaId: id },
    _max: { resultadoTotal: true },
  });
  const melhorTotal = melhorTotalAgg._max.resultadoTotal ?? null;

  const fgpCfg = await getFgpConfig();

  const todasSeriesDto = todasSeries.map((s) => ({
    id: s.id,
    nome: s.nome,
    escalaoObrigatorio: s.escalaoObrigatorio,
    saltos: s.saltos.map((ss) => ({
      codigoFIG: ss.salto.codigoFIG,
      nome: ss.salto.nome,
      dd: ss.salto.dd,
    })),
  }));

  const dto = {
    id: atleta.id,
    nome: atleta.nome,
    numeroFiliado: atleta.numeroFiliado,
    email: atleta.email,
    dataNascimento: atleta.dataNascimento.toISOString().slice(0, 10),
    genero: atleta.genero,
    // Regra FGP: idade no ano em que a época termina (não o ano civil).
    escalao: escalaoAtual,
    escalaoFig: atleta.escalaoFig as string | null,
    divisao: atleta.divisao,
    ativo: atleta.ativo,
    foto: atleta.foto,
    contacto: atleta.contacto,
    treinadorPrincipalId: atleta.treinadorPrincipalId,
    treinadorNome: treinador?.name ?? null,
  };

  const lesoesRaw = await prisma.lesao.findMany({
    where: { atletaId: id },
    orderBy: [{ estado: "asc" }, { dataInicio: "desc" }],
    include: {
      fases: { orderBy: { ordem: "asc" } },
      itens: { orderBy: { ordem: "asc" } },
    },
  });
  const lesoes = lesoesRaw.map((l) => ({
    id: l.id,
    tipo: l.tipo,
    zona: l.zona,
    descricao: l.descricao,
    gravidade: l.gravidade as string,
    estado: l.estado as string,
    dataInicio: toDateStr(l.dataInicio),
    semanasPrevistas: l.semanasPrevistas,
    dataPrevista: l.dataPrevista ? toDateStr(l.dataPrevista) : null,
    dataRecuperado: l.dataRecuperado ? toDateStr(l.dataRecuperado) : null,
    notas: l.notas,
    fases: l.fases.map((f) => ({
      id: f.id,
      ordem: f.ordem,
      nome: f.nome,
      descricao: f.descricao,
      criterios: f.criterios,
      estado: f.estado as string,
    })),
    itens: l.itens.map((it) => ({
      id: it.id,
      responsavel: it.responsavel as string,
      descricao: it.descricao,
      feito: it.feito,
      ordem: it.ordem,
    })),
  }));

  // Tempos para as estatísticas: da fonte real (RegistoPassagem), por rótulo.
  const temposPassA = regPass
    .filter((r) => r.tempo != null)
    .map((r) => ({
      nome: r.rotulo,
      metric: (r.tempoMetric as string) ?? "TOF",
      valor: r.tempo as number,
    }));
  const statsTreino = calcularStatsTreino(
    regPass.map((rp) => {
      const v = rp.vezes ?? 1;
      // Snapshot de saltos; registos antigos sem snapshot usam a série ligada
      // (mesma regra do dashboard e das estatísticas).
      const jsonLen = Array.isArray(rp.saltos)
        ? (rp.saltos as unknown[]).length
        : 0;
      const n = jsonLen || rp.serie?._count.saltos || 0;
      return { data: rp.sessao.data, saltos: n * v, passagens: v, dd: rp.ddTotal ?? 0 };
    }),
    temposPassA,
    new Date(),
  );

  return (
    <AtletaFicha
      atleta={dto}
      tabInicial={tab ?? "resumo"}
      statsTreino={statsTreino}
      lesoes={lesoes}
      arvoreNodes={arvoreNodes}
      dominadosTotal={dominado.size}
      calendario={calendario}
      categorias={categoriasDto}
      melhorTotal={melhorTotal}
      reqF1={fgpCfg.requisitosF1}
      eliteCfg={fgpCfg.elite}
      treinadores={treinadores}
      medicoes={medicoesDto}
      temposSerie={temposSerieDto}
      slots={slots}
      todasSeries={todasSeriesDto}
      saltosComDd={saltos}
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
        notasAprendizagem: a.salto.notasAprendizagem,
        etapas: a.salto.etapas.map((e) => ({
          id: e.id,
          secao: e.secao,
          ramo: e.ramo,
          ordem: e.ordem,
          titulo: e.titulo,
          obrigatorio: e.obrigatorio,
          blocos: e.blocos.map((b) => ({
            id: b.id,
            ordem: b.ordem,
            categoria: b.categoria,
            nome: b.nome,
            descricao: b.descricao,
            criterio: b.criterio,
            obrigatorio: b.obrigatorio,
            concluido: blocosFeitos.has(b.id),
          })),
        })),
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
