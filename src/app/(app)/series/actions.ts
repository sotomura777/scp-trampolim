"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";

const escaloes = ["INFANTIL", "INICIADO", "JUVENIL", "JUNIOR", "SENIOR"] as const;
const divisoes = ["BASE", "PRIMEIRA_DIVISAO", "ELITE"] as const;
const tipos = ["OBRIGATORIA", "VOLUNTARIA", "TREINO", "COMPETICAO"] as const;

const serieSchema = z.object({
  nome: z.string().trim().min(1, "Nome obrigatório").max(120),
  tipo: z.enum(tipos, { message: "Tipo inválido" }),
  escalaoObrigatorio: z.enum(escaloes).nullable().optional(),
  divisaoObrigatoria: z.enum(divisoes).nullable().optional(),
  notas: z.string().trim().max(1000).nullable().optional(),
  saltoIds: z
    .array(z.string().min(1))
    .min(1, "Adiciona pelo menos um salto à série"),
});

export type ActionResult = { ok: boolean; error?: string };

function mensagemErro(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e);
  if (msg.toLowerCase().includes("foreign key"))
    return "Não é possível eliminar: a série está a ser usada.";
  return "Ocorreu um erro. Tenta novamente.";
}

/** Recalcula a DD total (soma das DD de cada salto, na ordem dada). */
async function calcularDdTotal(saltoIds: string[]): Promise<number | null> {
  const unicos = [...new Set(saltoIds)];
  const saltos = await prisma.salto.findMany({
    where: { id: { in: unicos } },
    select: { id: true, dd: true },
  });
  if (saltos.length !== unicos.length) return null; // algum id inválido
  const ddMap = new Map(saltos.map((s) => [s.id, s.dd]));
  const total = saltoIds.reduce((sum, id) => sum + (ddMap.get(id) ?? 0), 0);
  return Math.round(total * 10) / 10;
}

export async function criarSerie(data: unknown): Promise<ActionResult> {
  const parsed = serieSchema.safeParse(data);
  if (!parsed.success)
    return { ok: false, error: parsed.error.issues[0]?.message };
  const { saltoIds, ...campos } = parsed.data;

  const ddTotal = await calcularDdTotal(saltoIds);
  if (ddTotal === null) return { ok: false, error: "Salto inválido na série." };

  try {
    await prisma.serie.create({
      data: {
        ...campos,
        ddTotal,
        saltos: {
          create: saltoIds.map((saltoId, ordem) => ({ saltoId, ordem })),
        },
      },
    });
  } catch (e) {
    console.error(e);
    return { ok: false, error: mensagemErro(e) };
  }
  revalidatePath("/series");
  return { ok: true };
}

export async function atualizarSerie(
  id: string,
  data: unknown,
): Promise<ActionResult> {
  const parsed = serieSchema.safeParse(data);
  if (!parsed.success)
    return { ok: false, error: parsed.error.issues[0]?.message };
  const { saltoIds, ...campos } = parsed.data;

  const ddTotal = await calcularDdTotal(saltoIds);
  if (ddTotal === null) return { ok: false, error: "Salto inválido na série." };

  try {
    await prisma.$transaction([
      prisma.saltoSerie.deleteMany({ where: { serieId: id } }),
      prisma.serie.update({
        where: { id },
        data: {
          ...campos,
          ddTotal,
          saltos: {
            create: saltoIds.map((saltoId, ordem) => ({ saltoId, ordem })),
          },
        },
      }),
    ]);
  } catch (e) {
    console.error(e);
    return { ok: false, error: mensagemErro(e) };
  }
  revalidatePath("/series");
  return { ok: true };
}

export async function eliminarSerie(id: string): Promise<ActionResult> {
  try {
    await prisma.serie.delete({ where: { id } });
  } catch (e) {
    console.error(e);
    return { ok: false, error: mensagemErro(e) };
  }
  revalidatePath("/series");
  return { ok: true };
}
