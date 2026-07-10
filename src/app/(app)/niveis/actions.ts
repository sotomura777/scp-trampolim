"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { recalcularTodos } from "@/lib/progressao";

export type ActionResult = { ok: boolean; error?: string };

function mensagemErro(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e);
  if (msg.toLowerCase().includes("foreign key"))
    return "Não é possível eliminar: o requisito já foi marcado a algum atleta.";
  return "Ocorreu um erro. Tenta novamente.";
}

// --- Metadados do nível ---------------------------------------------------

const nivelSchema = z.object({
  nome: z.string().trim().min(1, "Nome obrigatório").max(80),
  descricao: z.string().trim().max(400).nullable().optional(),
  cor: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{6}$/, "Cor inválida (ex.: #006633)")
    .nullable()
    .optional(),
});

const novoNivelSchema = z.object({
  numero: z.coerce
    .number({ message: "Número inválido" })
    .int()
    .min(0, "Número inválido")
    .max(99, "Número demasiado alto"),
  nome: z.string().trim().min(1, "Nome obrigatório").max(80),
  cor: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{6}$/, "Cor inválida")
    .nullable()
    .optional(),
});

export async function criarNivel(data: unknown): Promise<ActionResult> {
  const parsed = novoNivelSchema.safeParse(data);
  if (!parsed.success)
    return { ok: false, error: parsed.error.issues[0]?.message };
  try {
    await prisma.nivel.create({
      data: {
        numero: parsed.data.numero,
        nome: parsed.data.nome,
        cor: parsed.data.cor ?? "#006633",
      },
    });
  } catch (e) {
    console.error(e);
    const msg = e instanceof Error ? e.message : String(e);
    if (msg.toLowerCase().includes("unique"))
      return { ok: false, error: "Já existe um nível com esse número." };
    return { ok: false, error: "Erro ao criar nível." };
  }
  revalidatePath("/niveis");
  return { ok: true };
}

export async function eliminarNivel(id: string): Promise<ActionResult> {
  try {
    await prisma.nivel.delete({ where: { id } });
    await recalcularTodos();
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao eliminar nível." };
  }
  revalidatePath("/niveis");
  return { ok: true };
}

export async function atualizarNivel(
  id: string,
  data: unknown,
): Promise<ActionResult> {
  const parsed = nivelSchema.safeParse(data);
  if (!parsed.success)
    return { ok: false, error: parsed.error.issues[0]?.message };
  try {
    await prisma.nivel.update({ where: { id }, data: parsed.data });
  } catch (e) {
    console.error(e);
    return { ok: false, error: mensagemErro(e) };
  }
  revalidatePath("/niveis");
  return { ok: true };
}

// --- Requisitos -----------------------------------------------------------

const requisitoSchema = z
  .object({
    tipo: z.enum(["SALTO", "SERIE_DD", "SERIE_DEFINIDA"], {
      message: "Tipo inválido",
    }),
    obrigatorio: z.boolean(),
    // Descrição é opcional: para salto/série definida usa-se o nome; para DD
    // constrói-se automaticamente se ficar vazia.
    descricao: z.string().trim().max(300).optional().default(""),
    xp: z.coerce
      .number({ message: "XP tem de ser um número" })
      .int("XP tem de ser inteiro")
      .min(0, "XP não pode ser negativo")
      .max(1000),
    saltoId: z.string().nullable().optional(),
    serieId: z.string().nullable().optional(),
    ddMinima: z.coerce.number().min(0).max(30).nullable().optional(),
    numSaltosSerie: z.coerce.number().int().min(1).max(50).nullable().optional(),
  })
  .superRefine((val, ctx) => {
    if (val.tipo === "SALTO" && !val.saltoId) {
      ctx.addIssue({ code: "custom", message: "Escolhe um salto", path: ["saltoId"] });
    }
    if (val.tipo === "SERIE_DEFINIDA" && !val.serieId) {
      ctx.addIssue({ code: "custom", message: "Escolhe uma série", path: ["serieId"] });
    }
    if (val.tipo === "SERIE_DD" && (val.ddMinima == null || val.ddMinima <= 0)) {
      ctx.addIssue({ code: "custom", message: "Define a DD mínima", path: ["ddMinima"] });
    }
  });

/** Constrói os dados prisma a partir do tipo (limpa campos irrelevantes). */
function dadosRequisito(v: z.infer<typeof requisitoSchema>) {
  const base = {
    tipo: v.tipo,
    obrigatorio: v.obrigatorio,
    descricao: v.descricao ?? "",
    xp: v.xp,
  };
  if (v.tipo === "SALTO")
    return {
      ...base,
      saltoId: v.saltoId!,
      serieId: null,
      ddMinima: null,
      numSaltosSerie: null,
    };
  if (v.tipo === "SERIE_DEFINIDA")
    return {
      ...base,
      saltoId: null,
      serieId: v.serieId!,
      ddMinima: null,
      numSaltosSerie: null,
    };
  return {
    ...base,
    saltoId: null,
    serieId: null,
    ddMinima: v.ddMinima!,
    numSaltosSerie: v.numSaltosSerie ?? null,
  };
}

export async function criarRequisito(
  nivelId: string,
  data: unknown,
): Promise<ActionResult> {
  const parsed = requisitoSchema.safeParse(data);
  if (!parsed.success)
    return { ok: false, error: parsed.error.issues[0]?.message };
  try {
    await prisma.requisitoNivel.create({
      data: { nivelId, ...dadosRequisito(parsed.data) },
    });
    await recalcularTodos();
  } catch (e) {
    console.error(e);
    return { ok: false, error: mensagemErro(e) };
  }
  revalidatePath("/niveis");
  return { ok: true };
}

export async function atualizarRequisito(
  id: string,
  data: unknown,
): Promise<ActionResult> {
  const parsed = requisitoSchema.safeParse(data);
  if (!parsed.success)
    return { ok: false, error: parsed.error.issues[0]?.message };
  try {
    await prisma.requisitoNivel.update({
      where: { id },
      data: dadosRequisito(parsed.data),
    });
    await recalcularTodos();
  } catch (e) {
    console.error(e);
    return { ok: false, error: mensagemErro(e) };
  }
  revalidatePath("/niveis");
  return { ok: true };
}

export async function eliminarRequisito(id: string): Promise<ActionResult> {
  try {
    await prisma.requisitoNivel.delete({ where: { id } });
    await recalcularTodos();
  } catch (e) {
    console.error(e);
    return { ok: false, error: mensagemErro(e) };
  }
  revalidatePath("/niveis");
  return { ok: true };
}
