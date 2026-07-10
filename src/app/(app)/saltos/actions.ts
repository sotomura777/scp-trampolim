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
  quartosMortal: z.coerce.number().int().min(0).max(40).default(0),
  meiasPiruetas: z.coerce.number().int().min(0).max(40).default(0),
  posicaoSaida: z
    .enum(["Pes", "Sentado", "Ventral", "Dorsal"])
    .default("Pes"),
  posicaoRececao: z
    .enum(["Pes", "Sentado", "Ventral", "Dorsal"])
    .default("Pes"),
  posicaoCorpo: z
    .enum(["Livre", "Grupado", "Carpado", "Empranchado"])
    .default("Livre"),
  direcao: z.enum(["Nenhuma", "Frente", "Atras", "Lateral"]).default("Nenhuma"),
});

export type SaltoFormValues = z.input<typeof saltoSchema>;
export type ActionResult = { ok: boolean; error?: string };

function mensagemErro(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e);
  if (msg.includes("Unique constraint") || msg.includes("unique"))
    return "Já existe um salto com esse código FIG.";
  if (msg.toLowerCase().includes("foreign key"))
    return "Não é possível eliminar: o salto está a ser usado (séries, passagens, níveis ou aprendizagens).";
  return "Ocorreu um erro. Tenta novamente.";
}

export async function criarSalto(data: unknown): Promise<ActionResult> {
  const parsed = saltoSchema.safeParse(data);
  if (!parsed.success)
    return { ok: false, error: parsed.error.issues[0]?.message };
  try {
    await prisma.salto.create({ data: parsed.data });
  } catch (e) {
    console.error(e);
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
    console.error(e);
    return { ok: false, error: mensagemErro(e) };
  }
  // Nome/DD/posições de um salto aparecem em quase toda a app (árvore,
  // aprendizagem, fichas, séries, requisitos) — invalida tudo.
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Recalcula a DD total das séries e passagens que usam este salto.
 *  Duas queries + uma transação (antes era uma query por série/passagem e,
 *  sem transação, uma falha a meio deixava metade dos totais antigos). */
async function recalcularDdAfetados(saltoId: string): Promise<void> {
  const round1 = (n: number) => Math.round(n * 10) / 10;

  const [series, passagens] = await Promise.all([
    prisma.serie.findMany({
      where: { saltos: { some: { saltoId } } },
      select: {
        id: true,
        saltos: { select: { salto: { select: { dd: true } } } },
      },
    }),
    prisma.passagem.findMany({
      where: { saltos: { some: { saltoId } } },
      select: {
        id: true,
        multiplicador: true,
        saltos: { select: { salto: { select: { dd: true } } } },
      },
    }),
  ]);

  await prisma.$transaction([
    ...series.map((s) =>
      prisma.serie.update({
        where: { id: s.id },
        data: {
          ddTotal: round1(s.saltos.reduce((t, i) => t + i.salto.dd, 0)),
        },
      }),
    ),
    ...passagens.map((p) =>
      prisma.passagem.update({
        where: { id: p.id },
        data: {
          // DD da passagem inclui o multiplicador (como ao criar/editar).
          ddTotal: round1(
            p.saltos.reduce((t, i) => t + i.salto.dd, 0) *
              Math.max(1, p.multiplicador),
          ),
        },
      }),
    ),
  ]);
}

export async function eliminarSalto(id: string): Promise<ActionResult> {
  try {
    await prisma.salto.delete({ where: { id } });
  } catch (e) {
    console.error(e);
    return { ok: false, error: mensagemErro(e) };
  }
  revalidatePath("/", "layout");
  return { ok: true };
}
