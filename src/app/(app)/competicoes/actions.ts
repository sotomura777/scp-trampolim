"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { fromDateStr } from "@/lib/semana";

const RE = /^\d{4}-\d{2}-\d{2}$/;
const escaloes = ["INFANTIL", "INICIADO", "JUVENIL", "JUNIOR", "SENIOR"] as const;
const divisoes = ["BASE", "PRIMEIRA_DIVISAO", "ELITE"] as const;

export type ActionResult = { ok: boolean; error?: string };

const competicaoSchema = z.object({
  nome: z.string().trim().min(1, "Nome obrigatório").max(160),
  local: z.string().trim().min(1, "Local obrigatório").max(160),
  dataInicio: z.string().regex(RE, "Data inválida"),
  dataFim: z.string().regex(RE).nullable().optional(),
  escalaoAlvo: z.enum(escaloes).nullable().optional(),
  divisaoAlvo: z.enum(divisoes).nullable().optional(),
});

function montar(d: z.infer<typeof competicaoSchema>) {
  return {
    nome: d.nome,
    local: d.local,
    dataInicio: fromDateStr(d.dataInicio),
    dataFim: d.dataFim ? fromDateStr(d.dataFim) : null,
    escalaoAlvo: d.escalaoAlvo ?? null,
    divisaoAlvo: d.divisaoAlvo ?? null,
  };
}

export async function criarCompeticao(data: unknown): Promise<ActionResult> {
  const p = competicaoSchema.safeParse(data);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message };
  try {
    await prisma.competicao.create({ data: montar(p.data) });
  } catch {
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
  } catch {
    return { ok: false, error: "Erro ao guardar." };
  }
  revalidatePath("/competicoes");
  revalidatePath(`/competicoes/${id}`);
  revalidatePath("/calendario");
  return { ok: true };
}

export async function eliminarCompeticao(id: string): Promise<ActionResult> {
  try {
    await prisma.inscricaoCompeticao.deleteMany({ where: { competicaoId: id } });
    await prisma.competicao.delete({ where: { id } });
  } catch {
    return { ok: false, error: "Erro ao eliminar." };
  }
  revalidatePath("/competicoes");
  revalidatePath("/calendario");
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
  } catch {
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
  } catch {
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

const resultadoSchema = z.object({
  resultadoDD: num(100),
  resultadoExec: num(100),
  resultadoTOF: num(100),
  classificacao: z.coerce
    .number({ message: "Classificação inválida" })
    .int()
    .min(0)
    .max(999)
    .nullable()
    .optional(),
  notas: z.string().trim().max(300).nullable().optional(),
});

const logisticaSchema = z.object({
  grupo: z.string().trim().max(60).nullable().optional(),
  diaProva: z.string().regex(RE).nullable().optional(),
  horaAquecimento: z.string().trim().max(10).nullable().optional(),
  horaProva: z.string().trim().max(10).nullable().optional(),
});

export async function guardarLogistica(
  competicaoId: string,
  inscricaoId: string,
  data: unknown,
): Promise<ActionResult> {
  const p = logisticaSchema.safeParse(data);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message };
  try {
    await prisma.inscricaoCompeticao.update({
      where: { id: inscricaoId },
      data: {
        grupo: p.data.grupo || null,
        diaProva: p.data.diaProva ? fromDateStr(p.data.diaProva) : null,
        horaAquecimento: p.data.horaAquecimento || null,
        horaProva: p.data.horaProva || null,
      },
    });
  } catch {
    return { ok: false, error: "Erro ao guardar horários." };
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
  const { resultadoDD, resultadoExec, resultadoTOF, classificacao, notas } =
    p.data;
  const total =
    resultadoDD == null && resultadoExec == null && resultadoTOF == null
      ? null
      : (resultadoDD ?? 0) + (resultadoExec ?? 0) + (resultadoTOF ?? 0);
  try {
    await prisma.inscricaoCompeticao.update({
      where: { id: inscricaoId },
      data: {
        resultadoDD: resultadoDD ?? null,
        resultadoExec: resultadoExec ?? null,
        resultadoTOF: resultadoTOF ?? null,
        resultadoTotal: total,
        classificacao: classificacao ?? null,
        notas: notas || null,
      },
    });
  } catch {
    return { ok: false, error: "Erro ao guardar resultado." };
  }
  revalidatePath(`/competicoes/${competicaoId}`);
  return { ok: true };
}
