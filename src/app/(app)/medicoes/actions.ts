"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  nome: z.string().trim().min(1, "Nome obrigatório").max(120),
  tipo: z.enum(["TOF", "CRONOMETRO"], { message: "Tipo inválido" }),
  ordem: z.coerce.number().int().min(0).max(999).optional(),
  ativo: z.boolean().optional(),
});

export type ActionResult = { ok: boolean; error?: string };

export async function criarCategoria(data: unknown): Promise<ActionResult> {
  const p = schema.safeParse(data);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message };
  try {
    await prisma.categoriaMedicao.create({
      data: {
        nome: p.data.nome,
        tipo: p.data.tipo,
        ordem: p.data.ordem ?? 0,
        ativo: p.data.ativo ?? true,
      },
    });
  } catch {
    return { ok: false, error: "Erro ao criar." };
  }
  revalidatePath("/medicoes");
  return { ok: true };
}

export async function atualizarCategoria(
  id: string,
  data: unknown,
): Promise<ActionResult> {
  const p = schema.safeParse(data);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message };
  try {
    await prisma.categoriaMedicao.update({
      where: { id },
      data: {
        nome: p.data.nome,
        tipo: p.data.tipo,
        ordem: p.data.ordem ?? 0,
        ativo: p.data.ativo ?? true,
      },
    });
  } catch {
    return { ok: false, error: "Erro ao guardar." };
  }
  revalidatePath("/medicoes");
  return { ok: true };
}

export async function eliminarCategoria(id: string): Promise<ActionResult> {
  try {
    await prisma.categoriaMedicao.delete({ where: { id } });
  } catch {
    return { ok: false, error: "Erro ao eliminar." };
  }
  revalidatePath("/medicoes");
  return { ok: true };
}
