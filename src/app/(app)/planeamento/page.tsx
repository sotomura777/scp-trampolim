import { prisma } from "@/lib/prisma";
import {
  segundaDaSemana,
  adicionarDias,
  hojeStr,
  fromDateStr,
  diaSemanaIndex,
} from "@/lib/semana";
import { PlaneamentoClient, type Momento } from "./planeamento-client";

const RE = /^\d{4}-\d{2}-\d{2}$/;

export default async function PlaneamentoPage({
  searchParams,
}: {
  searchParams: Promise<{ semana?: string; dia?: string }>;
}) {
  const sp = await searchParams;
  const dia = sp.dia && RE.test(sp.dia) ? sp.dia : null;
  const base = dia ?? (sp.semana && RE.test(sp.semana) ? sp.semana : hojeStr());
  const inicio = segundaDaSemana(base);
  const fim = adicionarDias(inicio, 7);

  const [sessoes, atletas, planos, series, passagens] = await Promise.all([
    prisma.sessao.findMany({
      where: { data: { gte: fromDateStr(inicio), lt: fromDateStr(fim) } },
      orderBy: [{ data: "asc" }, { horaInicio: "asc" }],
    }),
    prisma.atleta.findMany({
      where: { ativo: true },
      orderBy: { nome: "asc" },
      select: { id: true, nome: true, escalao: true, divisao: true },
    }),
    prisma.plano.findMany({
      orderBy: { nome: "asc" },
      select: { id: true, nome: true, tipo: true },
    }),
    prisma.serie.findMany({
      orderBy: { nome: "asc" },
      select: { id: true, nome: true },
    }),
    prisma.passagem.findMany({
      orderBy: { nome: "asc" },
      select: { id: true, nome: true },
    }),
  ]);

  const templates = await prisma.sessaoTemplate.findMany({
    orderBy: { criadoEm: "desc" },
    select: { id: true, nome: true },
  });

  const sessoesDto = sessoes.map((s) => ({
    id: s.id,
    data: s.data.toISOString().slice(0, 10),
    nomeSessao: s.nomeSessao ?? "",
    horaInicio: s.horaInicio,
    duracaoMin: s.duracaoMin,
    atletasIds: (s.atletasIds ?? []) as unknown as string[],
    momentos: (s.blocos ?? []) as unknown as Momento[],
  }));

  return (
    <PlaneamentoClient
      inicio={inicio}
      diaInicial={dia ? diaSemanaIndex(dia) : undefined}
      sessoes={sessoesDto}
      atletas={atletas}
      planos={planos}
      series={series}
      passagens={passagens}
      templates={templates}
    />
  );
}
