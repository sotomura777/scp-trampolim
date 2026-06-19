"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { recalcularAtleta } from "@/lib/progressao";
import { fromDateStr } from "@/lib/semana";

export type ActionResult = { ok: boolean; error?: string };

async function userPadraoId(): Promise<string | null> {
  const u =
    (await prisma.user.findFirst({ where: { role: "ADMIN" } })) ??
    (await prisma.user.findFirst());
  return u?.id ?? null;
}

// --- Requisitos (checklist) ---------------------------------------------

export async function marcarRequisito(
  atletaId: string,
  requisitoId: string,
): Promise<ActionResult> {
  const marcadoPorId = await userPadraoId();
  if (!marcadoPorId) return { ok: false, error: "Sem utilizador para marcar." };
  try {
    await prisma.marcacaoRequisito.upsert({
      where: { atletaId_requisitoId: { atletaId, requisitoId } },
      create: { atletaId, requisitoId, marcadoPorId },
      update: { marcadoPorId, cumpridoEm: new Date() },
    });
    await recalcularAtleta(atletaId);
  } catch {
    return { ok: false, error: "Erro ao marcar." };
  }
  revalidatePath(`/atletas/${atletaId}`);
  return { ok: true };
}

export async function desmarcarRequisito(
  atletaId: string,
  requisitoId: string,
): Promise<ActionResult> {
  try {
    await prisma.marcacaoRequisito.deleteMany({
      where: { atletaId, requisitoId },
    });
    await recalcularAtleta(atletaId);
  } catch {
    return { ok: false, error: "Erro ao desmarcar." };
  }
  revalidatePath(`/atletas/${atletaId}`);
  return { ok: true };
}

// --- Aprendizagem de saltos ---------------------------------------------

const aprendSchema = z.object({
  saltoId: z.string().min(1, "Escolhe um salto"),
  estado: z.enum(["A_INICIAR", "EM_CONSOLIDACAO", "PRONTO", "REVISITAR"]),
  notas: z.string().trim().max(500).nullable().optional(),
});

export async function criarAprendizagem(
  atletaId: string,
  data: unknown,
): Promise<ActionResult> {
  const p = aprendSchema.safeParse(data);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message };
  try {
    await prisma.saltoAprendizagem.create({
      data: {
        atletaId,
        saltoId: p.data.saltoId,
        estado: p.data.estado,
        notas: p.data.notas || null,
        dataDominio: p.data.estado === "PRONTO" ? new Date() : null,
      },
    });
  } catch {
    return { ok: false, error: "Erro ao guardar." };
  }
  revalidatePath(`/atletas/${atletaId}`);
  return { ok: true };
}

export async function atualizarAprendizagem(
  atletaId: string,
  id: string,
  data: unknown,
): Promise<ActionResult> {
  const p = aprendSchema.safeParse(data);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message };
  try {
    await prisma.saltoAprendizagem.update({
      where: { id },
      data: {
        saltoId: p.data.saltoId,
        estado: p.data.estado,
        notas: p.data.notas || null,
        dataDominio: p.data.estado === "PRONTO" ? new Date() : null,
      },
    });
  } catch {
    return { ok: false, error: "Erro ao guardar." };
  }
  revalidatePath(`/atletas/${atletaId}`);
  return { ok: true };
}

export async function eliminarAprendizagem(
  atletaId: string,
  id: string,
): Promise<ActionResult> {
  try {
    await prisma.saltoAprendizagem.delete({ where: { id } });
  } catch {
    return { ok: false, error: "Erro ao eliminar." };
  }
  revalidatePath(`/atletas/${atletaId}`);
  return { ok: true };
}

// --- Objetivos -----------------------------------------------------------

const objetivoSchema = z.object({
  epoca: z.string().trim().min(1, "Época obrigatória").max(20),
  descricao: z.string().trim().min(1, "Descrição obrigatória").max(500),
  prazo: z.string().nullable().optional(),
});

export async function criarObjetivo(
  atletaId: string,
  data: unknown,
): Promise<ActionResult> {
  const p = objetivoSchema.safeParse(data);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message };
  try {
    await prisma.objetivo.create({
      data: {
        atletaId,
        epoca: p.data.epoca,
        descricao: p.data.descricao,
        prazo: p.data.prazo ? new Date(p.data.prazo) : null,
      },
    });
  } catch {
    return { ok: false, error: "Erro ao guardar." };
  }
  revalidatePath(`/atletas/${atletaId}`);
  return { ok: true };
}

export async function toggleObjetivo(
  atletaId: string,
  id: string,
  cumprido: boolean,
): Promise<ActionResult> {
  try {
    await prisma.objetivo.update({ where: { id }, data: { cumprido } });
  } catch {
    return { ok: false, error: "Erro." };
  }
  revalidatePath(`/atletas/${atletaId}`);
  return { ok: true };
}

export async function eliminarObjetivo(
  atletaId: string,
  id: string,
): Promise<ActionResult> {
  try {
    await prisma.objetivo.delete({ where: { id } });
  } catch {
    return { ok: false, error: "Erro ao eliminar." };
  }
  revalidatePath(`/atletas/${atletaId}`);
  return { ok: true };
}

// --- Problemas técnicos --------------------------------------------------

const problemaSchema = z.object({
  descricao: z.string().trim().min(1, "Descrição obrigatória").max(500),
  prioridade: z.coerce.number().int().min(1).max(3),
});

export async function criarProblema(
  atletaId: string,
  data: unknown,
): Promise<ActionResult> {
  const p = problemaSchema.safeParse(data);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message };
  try {
    await prisma.problemaTecnico.create({
      data: {
        atletaId,
        descricao: p.data.descricao,
        prioridade: p.data.prioridade,
      },
    });
  } catch {
    return { ok: false, error: "Erro ao guardar." };
  }
  revalidatePath(`/atletas/${atletaId}`);
  return { ok: true };
}

export async function toggleProblema(
  atletaId: string,
  id: string,
  resolvido: boolean,
): Promise<ActionResult> {
  try {
    await prisma.problemaTecnico.update({
      where: { id },
      data: { resolvido, dataResolucao: resolvido ? new Date() : null },
    });
  } catch {
    return { ok: false, error: "Erro." };
  }
  revalidatePath(`/atletas/${atletaId}`);
  return { ok: true };
}

export async function eliminarProblema(
  atletaId: string,
  id: string,
): Promise<ActionResult> {
  try {
    await prisma.problemaTecnico.delete({ where: { id } });
  } catch {
    return { ok: false, error: "Erro ao eliminar." };
  }
  revalidatePath(`/atletas/${atletaId}`);
  return { ok: true };
}

// --- Notas ---------------------------------------------------------------

export async function criarNota(
  atletaId: string,
  texto: string,
): Promise<ActionResult> {
  const t = texto.trim();
  if (!t) return { ok: false, error: "Nota vazia." };
  const autorId = await userPadraoId();
  if (!autorId) return { ok: false, error: "Sem utilizador." };
  try {
    await prisma.notaAtleta.create({
      data: { atletaId, texto: t.slice(0, 2000), autorId },
    });
  } catch {
    return { ok: false, error: "Erro ao guardar." };
  }
  revalidatePath(`/atletas/${atletaId}`);
  return { ok: true };
}

export async function eliminarNota(
  atletaId: string,
  id: string,
): Promise<ActionResult> {
  try {
    await prisma.notaAtleta.delete({ where: { id } });
  } catch {
    return { ok: false, error: "Erro ao eliminar." };
  }
  revalidatePath(`/atletas/${atletaId}`);
  return { ok: true };
}

// --- Séries de competição do atleta (F1..F4) ----------------------------

export async function definirSlotSerie(
  atletaId: string,
  slot: number,
  serieId: string | null,
): Promise<ActionResult> {
  if (!Number.isInteger(slot) || slot < 1 || slot > 4)
    return { ok: false, error: "Slot inválido (F1–F4)." };
  try {
    if (!serieId) {
      await prisma.atletaSerie.deleteMany({ where: { atletaId, slot } });
    } else {
      await prisma.atletaSerie.upsert({
        where: { atletaId_slot: { atletaId, slot } },
        create: { atletaId, slot, serieId },
        update: { serieId },
      });
    }
  } catch {
    return { ok: false, error: "Erro ao definir série." };
  }
  revalidatePath(`/atletas/${atletaId}`);
  return { ok: true };
}

// --- Eventos do calendário do atleta ------------------------------------

const RE_DATA = /^\d{4}-\d{2}-\d{2}$/;
const eventoSchema = z.object({
  titulo: z.string().trim().min(1, "Título obrigatório").max(160),
  tipo: z.enum(["ESTAGIO", "AVALIACAO", "OUTRO"], { message: "Tipo inválido" }),
  data: z.string().regex(RE_DATA, "Data inválida"),
  dataFim: z.string().regex(RE_DATA).nullable().optional(),
  notas: z.string().trim().max(500).nullable().optional(),
});

export async function criarEvento(
  atletaId: string,
  data: unknown,
): Promise<ActionResult> {
  const p = eventoSchema.safeParse(data);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message };
  try {
    await prisma.evento.create({
      data: {
        atletaId,
        titulo: p.data.titulo,
        tipo: p.data.tipo,
        data: fromDateStr(p.data.data),
        dataFim: p.data.dataFim ? fromDateStr(p.data.dataFim) : null,
        notas: p.data.notas || null,
      },
    });
  } catch {
    return { ok: false, error: "Erro ao guardar evento." };
  }
  revalidatePath(`/atletas/${atletaId}`);
  revalidatePath("/calendario");
  return { ok: true };
}

export async function eliminarEvento(
  atletaId: string,
  id: string,
): Promise<ActionResult> {
  try {
    await prisma.evento.delete({ where: { id } });
  } catch {
    return { ok: false, error: "Erro ao eliminar evento." };
  }
  revalidatePath(`/atletas/${atletaId}`);
  revalidatePath("/calendario");
  return { ok: true };
}
