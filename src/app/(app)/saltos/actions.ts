"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";

const saltoSchema = z.object({
  codigoFIG: z.string().trim().min(1, "Código FIG obrigatório").max(20),
  nome: z.string().trim().min(1, "Nome obrigatório").max(120),
  grupo: z.string().trim().min(1, "Grupo obrigatório").max(60),
  dd: z.coerce
    .number({ message: "DD tem de ser um número" })
    .min(0, "DD não pode ser negativa")
    .max(30, "DD demasiado alta"),
  categoria: z.string().trim().min(1, "Categoria obrigatória").max(60),
});

export type SaltoFormValues = z.input<typeof saltoSchema>;
export type ActionResult = { ok: boolean; error?: string };

function mensagemErro(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e);
  if (msg.includes("Unique constraint") || msg.includes("unique"))
    return "Já existe um salto com esse código FIG.";
  if (msg.toLowerCase().includes("foreign key"))
    return "Não é possível eliminar: o salto está a ser usado em níveis ou séries.";
  return "Ocorreu um erro. Tenta novamente.";
}

export async function criarSalto(data: unknown): Promise<ActionResult> {
  const parsed = saltoSchema.safeParse(data);
  if (!parsed.success)
    return { ok: false, error: parsed.error.issues[0]?.message };
  try {
    await prisma.salto.create({ data: parsed.data });
  } catch (e) {
    return { ok: false, error: mensagemErro(e) };
  }
  revalidatePath("/saltos");
  return { ok: true };
}

export async function atualizarSalto(
  id: string,
  data: unknown,
): Promise<ActionResult> {
  const parsed = saltoSchema.safeParse(data);
  if (!parsed.success)
    return { ok: false, error: parsed.error.issues[0]?.message };
  try {
    await prisma.salto.update({ where: { id }, data: parsed.data });
    await recalcularDdAfetados(id);
  } catch (e) {
    return { ok: false, error: mensagemErro(e) };
  }
  revalidatePath("/saltos");
  revalidatePath("/series");
  revalidatePath("/passagens");
  revalidatePath("/planos");
  return { ok: true };
}

/** Recalcula a DD total das séries e passagens que usam este salto. */
async function recalcularDdAfetados(saltoId: string): Promise<void> {
  const round1 = (n: number) => Math.round(n * 10) / 10;

  const ss = await prisma.saltoSerie.findMany({
    where: { saltoId },
    select: { serieId: true },
  });
  for (const sid of [...new Set(ss.map((x) => x.serieId))]) {
    const itens = await prisma.saltoSerie.findMany({
      where: { serieId: sid },
      select: { salto: { select: { dd: true } } },
    });
    await prisma.serie.update({
      where: { id: sid },
      data: { ddTotal: round1(itens.reduce((s, i) => s + i.salto.dd, 0)) },
    });
  }

  const ps = await prisma.passagemSalto.findMany({
    where: { saltoId },
    select: { passagemId: true },
  });
  for (const pid of [...new Set(ps.map((x) => x.passagemId))]) {
    const itens = await prisma.passagemSalto.findMany({
      where: { passagemId: pid },
      select: { salto: { select: { dd: true } } },
    });
    await prisma.passagem.update({
      where: { id: pid },
      data: { ddTotal: round1(itens.reduce((s, i) => s + i.salto.dd, 0)) },
    });
  }
}

export async function eliminarSalto(id: string): Promise<ActionResult> {
  try {
    await prisma.salto.delete({ where: { id } });
  } catch (e) {
    return { ok: false, error: mensagemErro(e) };
  }
  revalidatePath("/saltos");
  return { ok: true };
}
