"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";

const passagemSchema = z.object({
  nome: z.string().trim().min(1, "Nome obrigatório").max(120),
  tipo: z.enum(["TECNICA", "RESISTENCIA", "PARTE_SERIE"], {
    message: "Tipo inválido",
  }),
  notas: z.string().trim().max(1000).nullable().optional(),
  saltoIds: z
    .array(z.string().min(1))
    .min(1, "Adiciona pelo menos um salto à passagem"),
});

export type ActionResult = { ok: boolean; error?: string };

function mensagemErro(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e);
  if (msg.toLowerCase().includes("foreign key"))
    return "Não é possível eliminar: a passagem está a ser usada num plano.";
  return "Ocorreu um erro. Tenta novamente.";
}

async function calcularDdTotal(saltoIds: string[]): Promise<number | null> {
  const unicos = [...new Set(saltoIds)];
  const saltos = await prisma.salto.findMany({
    where: { id: { in: unicos } },
    select: { id: true, dd: true },
  });
  if (saltos.length !== unicos.length) return null;
  const ddMap = new Map(saltos.map((s) => [s.id, s.dd]));
  const total = saltoIds.reduce((sum, id) => sum + (ddMap.get(id) ?? 0), 0);
  return Math.round(total * 10) / 10;
}

export async function criarPassagem(data: unknown): Promise<ActionResult> {
  const parsed = passagemSchema.safeParse(data);
  if (!parsed.success)
    return { ok: false, error: parsed.error.issues[0]?.message };
  const { saltoIds, ...campos } = parsed.data;
  const ddTotal = await calcularDdTotal(saltoIds);
  if (ddTotal === null) return { ok: false, error: "Salto inválido na passagem." };
  try {
    await prisma.passagem.create({
      data: {
        ...campos,
        ddTotal,
        saltos: { create: saltoIds.map((saltoId, ordem) => ({ saltoId, ordem })) },
      },
    });
  } catch (e) {
    return { ok: false, error: mensagemErro(e) };
  }
  revalidatePath("/passagens");
  return { ok: true };
}

export async function atualizarPassagem(
  id: string,
  data: unknown,
): Promise<ActionResult> {
  const parsed = passagemSchema.safeParse(data);
  if (!parsed.success)
    return { ok: false, error: parsed.error.issues[0]?.message };
  const { saltoIds, ...campos } = parsed.data;
  const ddTotal = await calcularDdTotal(saltoIds);
  if (ddTotal === null) return { ok: false, error: "Salto inválido na passagem." };
  try {
    await prisma.$transaction([
      prisma.passagemSalto.deleteMany({ where: { passagemId: id } }),
      prisma.passagem.update({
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
    return { ok: false, error: mensagemErro(e) };
  }
  revalidatePath("/passagens");
  return { ok: true };
}

export async function eliminarPassagem(id: string): Promise<ActionResult> {
  try {
    await prisma.passagem.delete({ where: { id } });
  } catch (e) {
    return { ok: false, error: mensagemErro(e) };
  }
  revalidatePath("/passagens");
  return { ok: true };
}
