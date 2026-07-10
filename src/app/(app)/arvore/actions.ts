"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";

export type ActionResult = { ok: boolean; error?: string };

const FAMILIAS = ["FRENTE", "ATRAS", "PIRUETAS", "MULTIPLOS"] as const;

const noSchema = z.object({
  familia: z.enum(FAMILIAS),
  mortais: z.coerce.number().int().min(0).max(10),
  tier: z.coerce.number().int().min(0).max(20),
});

// Adiciona um salto à árvore (define família + tier). Um salto está "na
// árvore" quando tem família definida.
export async function adicionarSaltoArvore(
  saltoId: string,
  data: unknown,
): Promise<ActionResult> {
  const p = noSchema.safeParse(data);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message };
  try {
    await prisma.salto.update({
      where: { id: saltoId },
      data: { familia: p.data.familia, mortais: p.data.mortais, tier: p.data.tier },
    });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao adicionar à árvore." };
  }
  // A árvore aparece também na ficha de cada atleta (tab Árvore).
  revalidatePath("/arvore");
  revalidatePath("/atletas", "layout");
  return { ok: true };
}

export async function atualizarNoArvore(
  saltoId: string,
  data: unknown,
): Promise<ActionResult> {
  const p = noSchema.partial().safeParse(data);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message };
  try {
    await prisma.salto.update({
      where: { id: saltoId },
      data: {
        ...(p.data.familia !== undefined ? { familia: p.data.familia } : {}),
        ...(p.data.mortais !== undefined ? { mortais: p.data.mortais } : {}),
        ...(p.data.tier !== undefined ? { tier: p.data.tier } : {}),
      },
    });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao guardar." };
  }
  // A árvore aparece também na ficha de cada atleta (tab Árvore).
  revalidatePath("/arvore");
  revalidatePath("/atletas", "layout");
  return { ok: true };
}

// Remove o salto da árvore: limpa família e desliga todas as ligações
// (pré-requisitos e dependentes). O salto mantém-se no catálogo.
export async function removerSaltoArvore(
  saltoId: string,
): Promise<ActionResult> {
  try {
    await prisma.salto.update({
      where: { id: saltoId },
      data: {
        familia: null,
        tier: 0,
        preRequisitos: { set: [] },
        requeridoPor: { set: [] },
      },
    });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao remover da árvore." };
  }
  // A árvore aparece também na ficha de cada atleta (tab Árvore).
  revalidatePath("/arvore");
  revalidatePath("/atletas", "layout");
  return { ok: true };
}

// Liga um pré-requisito (requisitoId é necessário antes de saltoId).
export async function adicionarPreRequisito(
  saltoId: string,
  requisitoId: string,
): Promise<ActionResult> {
  if (saltoId === requisitoId)
    return { ok: false, error: "Um salto não pode depender de si próprio." };
  try {
    // Evita ciclos: requisitoId não pode (transitivamente) depender de saltoId.
    const todos = await prisma.salto.findMany({
      where: { familia: { not: null } },
      select: { id: true, preRequisitos: { select: { id: true } } },
    });
    const pre = new Map<string, string[]>();
    for (const s of todos) pre.set(s.id, s.preRequisitos.map((p) => p.id));
    // procura caminho de requisitoId -> saltoId pelos pré-requisitos
    const visto = new Set<string>();
    const stack = [requisitoId];
    while (stack.length) {
      const n = stack.pop()!;
      if (n === saltoId) return { ok: false, error: "Criaria um ciclo." };
      if (visto.has(n)) continue;
      visto.add(n);
      for (const m of pre.get(n) ?? []) stack.push(m);
    }
    await prisma.salto.update({
      where: { id: saltoId },
      data: { preRequisitos: { connect: { id: requisitoId } } },
    });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao ligar pré-requisito." };
  }
  // A árvore aparece também na ficha de cada atleta (tab Árvore).
  revalidatePath("/arvore");
  revalidatePath("/atletas", "layout");
  return { ok: true };
}

export async function removerPreRequisito(
  saltoId: string,
  requisitoId: string,
): Promise<ActionResult> {
  try {
    await prisma.salto.update({
      where: { id: saltoId },
      data: { preRequisitos: { disconnect: { id: requisitoId } } },
    });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao remover pré-requisito." };
  }
  // A árvore aparece também na ficha de cada atleta (tab Árvore).
  revalidatePath("/arvore");
  revalidatePath("/atletas", "layout");
  return { ok: true };
}
