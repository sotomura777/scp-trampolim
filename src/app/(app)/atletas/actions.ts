"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";

const escaloes = ["INFANTIL", "INICIADO", "JUVENIL", "JUNIOR", "SENIOR"] as const;
const divisoes = ["BASE", "PRIMEIRA_DIVISAO", "ELITE"] as const;

const atletaSchema = z
  .object({
    nome: z.string().trim().min(1, "Nome obrigatório").max(120),
    dataNascimento: z.coerce.date({ message: "Data de nascimento inválida" }),
    escalao: z.enum(escaloes, { message: "Escalão inválido" }),
    divisao: z.enum(divisoes, { message: "Divisão inválida" }),
    treinadorPrincipalId: z.string().nullable().optional(),
    foto: z.string().trim().max(500).nullable().optional(),
    contactoEnc: z.string().trim().max(300).nullable().optional(),
    ativo: z.boolean().optional(),
  })
  .superRefine((v, ctx) => {
    // Elite só a partir de Júnior (ver app-trampolim-plano.md §3)
    if (v.divisao === "ELITE" && v.escalao !== "JUNIOR" && v.escalao !== "SENIOR") {
      ctx.addIssue({
        code: "custom",
        message: "Elite só está disponível a partir de Júnior.",
        path: ["divisao"],
      });
    }
  });

export type ActionResult = { ok: boolean; error?: string };

function montar(d: z.infer<typeof atletaSchema>) {
  return {
    nome: d.nome,
    dataNascimento: d.dataNascimento,
    escalao: d.escalao,
    divisao: d.divisao,
    treinadorPrincipalId: d.treinadorPrincipalId || null,
    foto: d.foto || null,
    contactoEnc: d.contactoEnc || null,
    ativo: d.ativo ?? true,
  };
}

export async function criarAtleta(data: unknown): Promise<ActionResult> {
  const parsed = atletaSchema.safeParse(data);
  if (!parsed.success)
    return { ok: false, error: parsed.error.issues[0]?.message };
  try {
    await prisma.atleta.create({ data: montar(parsed.data) });
  } catch {
    return { ok: false, error: "Ocorreu um erro. Tenta novamente." };
  }
  revalidatePath("/atletas");
  return { ok: true };
}

export async function atualizarAtleta(
  id: string,
  data: unknown,
): Promise<ActionResult> {
  const parsed = atletaSchema.safeParse(data);
  if (!parsed.success)
    return { ok: false, error: parsed.error.issues[0]?.message };
  try {
    await prisma.atleta.update({ where: { id }, data: montar(parsed.data) });
  } catch {
    return { ok: false, error: "Ocorreu um erro. Tenta novamente." };
  }
  revalidatePath("/atletas");
  return { ok: true };
}

export async function eliminarAtleta(id: string): Promise<ActionResult> {
  try {
    await prisma.atleta.delete({ where: { id } });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (msg.toLowerCase().includes("foreign key"))
      return {
        ok: false,
        error: "Não é possível eliminar: o atleta tem dados associados (séries, registos, etc.).",
      };
    return { ok: false, error: "Ocorreu um erro. Tenta novamente." };
  }
  revalidatePath("/atletas");
  return { ok: true };
}
