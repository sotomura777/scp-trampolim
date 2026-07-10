"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { fromDateStr } from "@/lib/semana";

const RE = /^\d{4}-\d{2}-\d{2}$/;

const periodoSchema = z
  .object({
    nome: z.string().trim().min(1, "Nome obrigatório").max(120),
    dataInicio: z.string().regex(RE, "Data de início inválida"),
    dataFim: z.string().regex(RE, "Data de fim inválida"),
    objetivo: z.string().trim().max(500).nullable().optional(),
    cor: z
      .string()
      .trim()
      .regex(/^#[0-9a-fA-F]{6}$/, "Cor inválida")
      .nullable()
      .optional(),
  })
  .superRefine((v, ctx) => {
    if (v.dataFim < v.dataInicio)
      ctx.addIssue({
        code: "custom",
        message: "A data de fim não pode ser anterior à de início.",
        path: ["dataFim"],
      });
  });

export type ActionResult = { ok: boolean; error?: string };

function montar(d: z.infer<typeof periodoSchema>) {
  return {
    nome: d.nome,
    dataInicio: fromDateStr(d.dataInicio),
    dataFim: fromDateStr(d.dataFim),
    objetivo: d.objetivo || null,
    cor: d.cor || "#006633",
  };
}

export async function criarPeriodo(data: unknown): Promise<ActionResult> {
  const parsed = periodoSchema.safeParse(data);
  if (!parsed.success)
    return { ok: false, error: parsed.error.issues[0]?.message };
  try {
    await prisma.periodo.create({ data: montar(parsed.data) });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Ocorreu um erro. Tenta novamente." };
  }
  revalidatePath("/planeamento");
  revalidatePath("/calendario");
  return { ok: true };
}

export async function atualizarPeriodo(
  id: string,
  data: unknown,
): Promise<ActionResult> {
  const parsed = periodoSchema.safeParse(data);
  if (!parsed.success)
    return { ok: false, error: parsed.error.issues[0]?.message };
  try {
    await prisma.periodo.update({ where: { id }, data: montar(parsed.data) });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Ocorreu um erro. Tenta novamente." };
  }
  revalidatePath("/planeamento");
  revalidatePath("/calendario");
  return { ok: true };
}

export async function eliminarPeriodo(id: string): Promise<ActionResult> {
  try {
    await prisma.periodo.delete({ where: { id } });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Ocorreu um erro. Tenta novamente." };
  }
  revalidatePath("/planeamento");
  revalidatePath("/calendario");
  return { ok: true };
}
