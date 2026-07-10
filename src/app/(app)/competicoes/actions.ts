"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { escalaoNaEpoca, fromDateStr, toDateStr } from "@/lib/semana";

const RE = /^\d{4}-\d{2}-\d{2}$/;
const escaloes = ["INFANTIL", "INICIADO", "JUVENIL", "JUNIOR", "SENIOR"] as const;
const divisoes = ["BASE", "PRIMEIRA_DIVISAO", "ELITE"] as const;

export type ActionResult = { ok: boolean; error?: string };

const competicaoSchema = z.object({
  nome: z.string().trim().min(1, "Nome obrigatório").max(160),
  local: z.string().trim().min(1, "Local obrigatório").max(160),
  dataInicio: z.string().regex(RE, "Data inválida"),
  dataFim: z.string().regex(RE).nullable().optional(),
  dataLimiteInscricao: z.string().regex(RE).nullable().optional(),
  especialidade: z.enum(["TRI", "TRS"]).optional(),
  escalaoAlvo: z.enum(escaloes).nullable().optional(),
  divisaoAlvo: z.enum(divisoes).nullable().optional(),
});

function montar(d: z.infer<typeof competicaoSchema>) {
  return {
    nome: d.nome,
    local: d.local,
    dataInicio: fromDateStr(d.dataInicio),
    dataFim: d.dataFim ? fromDateStr(d.dataFim) : null,
    dataLimiteInscricao: d.dataLimiteInscricao
      ? fromDateStr(d.dataLimiteInscricao)
      : null,
    especialidade: d.especialidade ?? "TRI",
    escalaoAlvo: d.escalaoAlvo ?? null,
    divisaoAlvo: d.divisaoAlvo ?? null,
  };
}

export async function criarCompeticao(data: unknown): Promise<ActionResult> {
  const p = competicaoSchema.safeParse(data);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message };
  try {
    await prisma.competicao.create({ data: montar(p.data) });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao guardar." };
  }
  revalidatePath("/competicoes");
  revalidatePath("/calendario");
  return { ok: true };
}

export async function atualizarCompeticao(
  id: string,
  data: unknown,
): Promise<ActionResult> {
  const p = competicaoSchema.safeParse(data);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message };
  try {
    await prisma.competicao.update({ where: { id }, data: montar(p.data) });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao guardar." };
  }
  revalidatePath("/competicoes");
  revalidatePath(`/competicoes/${id}`);
  revalidatePath("/calendario");
  return { ok: true };
}

export async function eliminarCompeticao(id: string): Promise<ActionResult> {
  try {
    // Transação: sem ela, uma falha no segundo passo deixava a competição
    // sem inscrições mas ainda existente.
    await prisma.$transaction([
      prisma.inscricaoCompeticao.deleteMany({ where: { competicaoId: id } }),
      prisma.competicao.delete({ where: { id } }),
    ]);
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao eliminar." };
  }
  revalidatePath("/competicoes");
  revalidatePath("/calendario");
  return { ok: true };
}

// Pôr / tirar a competição do modo "em direto" (banner global + alertas).
export async function definirCompeticaoEmDireto(
  id: string,
  emCurso: boolean,
): Promise<ActionResult> {
  try {
    await prisma.competicao.update({ where: { id }, data: { emCurso } });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao atualizar." };
  }
  revalidatePath(`/competicoes/${id}`);
  revalidatePath("/", "layout");
  return { ok: true };
}

// --- Inscrições / resultados --------------------------------------------

export async function inscreverAtletas(
  competicaoId: string,
  atletaIds: string[],
): Promise<ActionResult> {
  if (atletaIds.length === 0) return { ok: false, error: "Sem atletas." };
  try {
    const existentes = await prisma.inscricaoCompeticao.findMany({
      where: { competicaoId, atletaId: { in: atletaIds } },
      select: { atletaId: true },
    });
    const jaInscritos = new Set(existentes.map((e) => e.atletaId));
    const novos = atletaIds.filter((id) => !jaInscritos.has(id));
    if (novos.length > 0)
      await prisma.inscricaoCompeticao.createMany({
        data: novos.map((atletaId) => ({ competicaoId, atletaId })),
        skipDuplicates: true,
      });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao inscrever." };
  }
  revalidatePath(`/competicoes/${competicaoId}`);
  return { ok: true };
}

export async function removerInscricao(
  competicaoId: string,
  inscricaoId: string,
): Promise<ActionResult> {
  try {
    await prisma.inscricaoCompeticao.delete({ where: { id: inscricaoId } });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao remover." };
  }
  revalidatePath(`/competicoes/${competicaoId}`);
  return { ok: true };
}

const num = (max: number) =>
  z.coerce
    .number({ message: "Valor inválido" })
    .min(0, "Não pode ser negativo")
    .max(max, "Valor demasiado alto")
    .nullable()
    .optional();

const exercicioSchema = z.object({
  fase: z.enum(["QUALIFICACAO", "SEMIFINAL", "FINAL"]),
  exercicio: z.string().trim().min(1).max(40),
  ordem: z.coerce.number().int().min(0).max(20).optional(),
  dd: num(100),
  exec: num(100),
  tof: num(100),
  hd: num(100),
});

const resultadoSchema = z.object({
  exercicios: z.array(exercicioSchema).max(20).optional(),
  classificacao: z.coerce
    .number({ message: "Classificação inválida" })
    .int()
    .min(0)
    .max(999)
    .nullable()
    .optional(),
  notas: z.string().trim().max(300).nullable().optional(),
});

// Total de um exercício: DD + Exec + ToF + HD (FGP). null se vazio.
function totalExercicio(e: {
  dd?: number | null;
  exec?: number | null;
  tof?: number | null;
  hd?: number | null;
}): number | null {
  if (e.dd == null && e.exec == null && e.tof == null && e.hd == null)
    return null;
  return (e.dd ?? 0) + (e.exec ?? 0) + (e.tof ?? 0) + (e.hd ?? 0);
}

// --- Horários por fase (preliminares/semifinais/finais) -----------------

const horarioFaseSchema = z.object({
  fase: z.enum(["QUALIFICACAO", "SEMIFINAL", "FINAL"]),
  grupo: z.string().trim().max(60).nullable().optional(),
  dia: z.string().regex(RE).nullable().optional(),
  horaAquecimento: z.string().trim().max(10).nullable().optional(),
  horaProva: z.string().trim().max(10).nullable().optional(),
});

export async function guardarHorarioFase(
  competicaoId: string,
  inscricaoId: string,
  data: unknown,
): Promise<ActionResult> {
  const p = horarioFaseSchema.safeParse(data);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message };
  const d = p.data;
  const valores = {
    grupo: d.grupo || null,
    dia: d.dia ? fromDateStr(d.dia) : null,
    horaAquecimento: d.horaAquecimento || null,
    horaProva: d.horaProva || null,
  };
  try {
    await prisma.horarioFase.upsert({
      where: { inscricaoId_fase: { inscricaoId, fase: d.fase } },
      create: { inscricaoId, fase: d.fase, ...valores },
      update: valores,
    });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao guardar horário." };
  }
  revalidatePath(`/competicoes/${competicaoId}`);
  return { ok: true };
}

export async function removerHorarioFase(
  competicaoId: string,
  inscricaoId: string,
  fase: string,
): Promise<ActionResult> {
  try {
    await prisma.horarioFase.deleteMany({
      where: { inscricaoId, fase: fase as never },
    });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao remover fase." };
  }
  revalidatePath(`/competicoes/${competicaoId}`);
  return { ok: true };
}

export async function guardarResultado(
  competicaoId: string,
  inscricaoId: string,
  data: unknown,
): Promise<ActionResult> {
  const p = resultadoSchema.safeParse(data);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message };
  const { exercicios = [], classificacao, notas } = p.data;

  // Só guarda exercícios com pelo menos um valor preenchido.
  const linhas = exercicios
    .map((e) => ({ ...e, total: totalExercicio(e) }))
    .filter((e) => e.total != null);

  // Escalão do atleta À DATA DA PROVA → regra de qualificação (sénior:
  // melhor; resto: soma). Não usa o escalão actual: editar um resultado
  // antigo não pode mudar a regra com que foi disputado.
  const insc = await prisma.inscricaoCompeticao.findUnique({
    where: { id: inscricaoId },
    select: {
      atleta: { select: { dataNascimento: true } },
      competicao: { select: { dataInicio: true } },
    },
  });
  const isSenior = insc
    ? escalaoNaEpoca(
        toDateStr(insc.atleta.dataNascimento),
        toDateStr(insc.competicao.dataInicio),
      ) === "SENIOR"
    : false;

  const qualif = linhas.filter((e) => e.fase === "QUALIFICACAO");
  let resultadoTotal: number | null = null;
  let principal: (typeof qualif)[number] | null = null;
  if (qualif.length > 0) {
    if (isSenior) {
      principal = qualif.reduce((a, b) =>
        (b.total ?? 0) > (a.total ?? 0) ? b : a,
      );
      resultadoTotal = principal.total ?? null;
    } else {
      resultadoTotal = qualif.reduce((s, e) => s + (e.total ?? 0), 0);
    }
  }

  // Campos legados (display/CSV/estatísticas) a partir da qualificação.
  const somaCampo = (k: "dd" | "exec" | "tof" | "hd") =>
    qualif.length === 0
      ? null
      : isSenior
        ? (principal?.[k] ?? null)
        : qualif.reduce((s, e) => s + (e[k] ?? 0), 0);

  try {
    await prisma.$transaction([
      prisma.resultadoExercicio.deleteMany({ where: { inscricaoId } }),
      ...(linhas.length > 0
        ? [
            prisma.resultadoExercicio.createMany({
              data: linhas.map((e, i) => ({
                inscricaoId,
                fase: e.fase,
                exercicio: e.exercicio,
                ordem: e.ordem ?? i,
                dd: e.dd ?? null,
                exec: e.exec ?? null,
                tof: e.tof ?? null,
                hd: e.hd ?? null,
                total: e.total,
              })),
            }),
          ]
        : []),
      prisma.inscricaoCompeticao.update({
        where: { id: inscricaoId },
        data: {
          resultadoDD: somaCampo("dd"),
          resultadoExec: somaCampo("exec"),
          resultadoTOF: somaCampo("tof"),
          resultadoHD: somaCampo("hd"),
          resultadoTotal,
          classificacao: classificacao ?? null,
          notas: notas || null,
        },
      }),
    ]);
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao guardar resultado." };
  }
  revalidatePath(`/competicoes/${competicaoId}`);
  return { ok: true };
}
