"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";

const tipos = [
  "TRAMPOLIM",
  "AQUECIMENTO",
  "PREP_FISICA",
  "PASSAGEM_TECNICA",
  "ALONGAMENTO",
] as const;

const itemSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("serie"),
    refId: z.string().min(1),
    nome: z.string().min(1),
    vezes: z.coerce.number().int().min(1).max(99),
    notas: z.string().max(300).optional().default(""),
  }),
  z.object({
    kind: z.literal("passagem"),
    refId: z.string().min(1),
    nome: z.string().min(1),
    vezes: z.coerce.number().int().min(1).max(99),
    notas: z.string().max(300).optional().default(""),
  }),
  z.object({
    kind: z.literal("texto"),
    texto: z.string().trim().min(1, "Exercício vazio").max(300),
    detalhe: z.string().max(200).optional().default(""),
  }),
]);

const planoSchema = z.object({
  tipo: z.enum(tipos, { message: "Tipo inválido" }),
  nome: z.string().trim().min(1, "Nome obrigatório").max(120),
  descricao: z.string().trim().max(1000).nullable().optional(),
  duracaoMin: z.coerce.number().int().min(0).max(600).nullable().optional(),
  favorito: z.boolean().optional(),
  tags: z.string().trim().max(300).nullable().optional(),
  itens: z.array(itemSchema).max(100),
});

export type ActionResult = { ok: boolean; error?: string };

function normalizarTags(tags?: string | null): string | null {
  if (!tags) return null;
  const lista = [
    ...new Set(tags.split(",").map((t) => t.trim()).filter(Boolean)),
  ];
  return lista.length ? lista.join(",") : null;
}

function montarDados(d: z.infer<typeof planoSchema>) {
  return {
    tipo: d.tipo,
    nome: d.nome,
    descricao: d.descricao ?? null,
    duracaoMin: d.duracaoMin ?? null,
    favorito: d.favorito ?? false,
    tags: normalizarTags(d.tags),
    itens: d.itens,
  };
}

export async function criarPlano(data: unknown): Promise<ActionResult> {
  const parsed = planoSchema.safeParse(data);
  if (!parsed.success)
    return { ok: false, error: parsed.error.issues[0]?.message };
  try {
    await prisma.plano.create({ data: montarDados(parsed.data) as never });
  } catch {
    return { ok: false, error: "Ocorreu um erro. Tenta novamente." };
  }
  revalidatePath("/planos");
  return { ok: true };
}

export async function atualizarPlano(
  id: string,
  data: unknown,
): Promise<ActionResult> {
  const parsed = planoSchema.safeParse(data);
  if (!parsed.success)
    return { ok: false, error: parsed.error.issues[0]?.message };
  try {
    await prisma.plano.update({
      where: { id },
      data: montarDados(parsed.data) as never,
    });
  } catch {
    return { ok: false, error: "Ocorreu um erro. Tenta novamente." };
  }
  revalidatePath("/planos");
  return { ok: true };
}

export async function eliminarPlano(id: string): Promise<ActionResult> {
  try {
    await prisma.plano.delete({ where: { id } });
  } catch {
    return { ok: false, error: "Ocorreu um erro. Tenta novamente." };
  }
  revalidatePath("/planos");
  return { ok: true };
}

export async function alternarFavoritoPlano(
  id: string,
  favorito: boolean,
): Promise<ActionResult> {
  try {
    await prisma.plano.update({ where: { id }, data: { favorito } });
  } catch {
    return { ok: false, error: "Ocorreu um erro." };
  }
  revalidatePath("/planos");
  return { ok: true };
}
