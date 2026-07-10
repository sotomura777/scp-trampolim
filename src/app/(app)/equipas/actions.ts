"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";

const especialidades = ["TRI", "TRS"] as const;
const generos = ["MASCULINO", "FEMININO"] as const;
const escaloes = ["INFANTIL", "INICIADO", "JUVENIL", "JUNIOR", "SENIOR"] as const;
const tipos = ["CN", "TACA_PORTUGAL"] as const;
const categorias = [
  "NIVEL_1",
  "NIVEL_2",
  "NIVEL_3",
  "NIVEL_4",
  "BASE",
  "PRIMEIRA_DIVISAO",
  "ELITE",
] as const;

export type ActionResult = { ok: boolean; error?: string };

// ===========================================================================
// Equipas
// ===========================================================================

const equipaSchema = z.object({
  nome: z.string().trim().min(1, "Nome obrigatório").max(120),
  especialidade: z.enum(especialidades, { message: "Especialidade inválida" }),
  tipo: z.enum(tipos, { message: "Tipo inválido" }),
  genero: z.enum(generos).nullable().optional(),
  escalao: z.enum(escaloes).nullable().optional(),
  categoria: z.enum(categorias).nullable().optional(),
  epoca: z.string().trim().min(1, "Época obrigatória").max(20),
  membrosIds: z
    .array(z.string().min(1))
    .min(1, "Seleciona pelo menos um membro."),
});

function montarEquipa(d: z.infer<typeof equipaSchema>) {
  return {
    nome: d.nome,
    especialidade: d.especialidade,
    tipo: d.tipo,
    genero: d.genero ?? null,
    escalao: d.escalao ?? null,
    categoria: d.categoria ?? null,
    epoca: d.epoca,
  };
}

export async function criarEquipa(data: unknown): Promise<ActionResult> {
  const parsed = equipaSchema.safeParse(data);
  if (!parsed.success)
    return { ok: false, error: parsed.error.issues[0]?.message };
  const membros = [...new Set(parsed.data.membrosIds)];
  try {
    await prisma.equipa.create({
      data: {
        ...montarEquipa(parsed.data),
        membros: { create: membros.map((atletaId) => ({ atletaId })) },
      },
    });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Ocorreu um erro. Tenta novamente." };
  }
  revalidatePath("/equipas");
  return { ok: true };
}

export async function atualizarEquipa(
  id: string,
  data: unknown,
): Promise<ActionResult> {
  const parsed = equipaSchema.safeParse(data);
  if (!parsed.success)
    return { ok: false, error: parsed.error.issues[0]?.message };
  const membros = [...new Set(parsed.data.membrosIds)];
  try {
    await prisma.$transaction([
      prisma.equipa.update({
        where: { id },
        data: montarEquipa(parsed.data),
      }),
      prisma.equipaAtleta.deleteMany({ where: { equipaId: id } }),
      prisma.equipaAtleta.createMany({
        data: membros.map((atletaId) => ({ equipaId: id, atletaId })),
      }),
    ]);
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Ocorreu um erro. Tenta novamente." };
  }
  revalidatePath("/equipas");
  return { ok: true };
}

export async function eliminarEquipa(id: string): Promise<ActionResult> {
  try {
    await prisma.equipa.delete({ where: { id } });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Ocorreu um erro. Tenta novamente." };
  }
  revalidatePath("/equipas");
  return { ok: true };
}

// ===========================================================================
// Pares (TRS)
// ===========================================================================

const parSchema = z
  .object({
    atletaAId: z.string().min(1, "Atleta obrigatório"),
    atletaBId: z.string().nullable().optional(),
    parceiroExterno: z.string().trim().max(120).nullable().optional(),
    clubeExterno: z.string().trim().max(120).nullable().optional(),
    epoca: z.string().trim().min(1, "Época obrigatória").max(20),
    escalao: z.enum(escaloes).nullable().optional(),
    categoria: z.enum(categorias).nullable().optional(),
    notas: z.string().trim().max(1000).nullable().optional(),
  })
  .superRefine((v, ctx) => {
    const temB = !!v.atletaBId;
    const temExterno = !!(v.parceiroExterno && v.parceiroExterno.length > 0);
    if (temB === temExterno) {
      ctx.addIssue({
        code: "custom",
        message:
          "Indica exatamente um parceiro: outro atleta do clube OU um nome externo.",
        path: ["atletaBId"],
      });
    }
    if (temB && v.atletaBId === v.atletaAId) {
      ctx.addIssue({
        code: "custom",
        message: "O parceiro tem de ser diferente do atleta.",
        path: ["atletaBId"],
      });
    }
  });

function montarPar(d: z.infer<typeof parSchema>) {
  const temB = !!d.atletaBId;
  return {
    atletaAId: d.atletaAId,
    atletaBId: temB ? d.atletaBId! : null,
    parceiroExterno: temB ? null : d.parceiroExterno || null,
    clubeExterno: temB ? null : d.clubeExterno || null,
    epoca: d.epoca,
    escalao: d.escalao ?? null,
    categoria: d.categoria ?? null,
    notas: d.notas || null,
  };
}

export async function criarPar(data: unknown): Promise<ActionResult> {
  const parsed = parSchema.safeParse(data);
  if (!parsed.success)
    return { ok: false, error: parsed.error.issues[0]?.message };
  try {
    await prisma.par.create({ data: montarPar(parsed.data) });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Ocorreu um erro. Tenta novamente." };
  }
  revalidatePath("/equipas");
  return { ok: true };
}

export async function atualizarPar(
  id: string,
  data: unknown,
): Promise<ActionResult> {
  const parsed = parSchema.safeParse(data);
  if (!parsed.success)
    return { ok: false, error: parsed.error.issues[0]?.message };
  try {
    await prisma.par.update({ where: { id }, data: montarPar(parsed.data) });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Ocorreu um erro. Tenta novamente." };
  }
  revalidatePath("/equipas");
  return { ok: true };
}

export async function eliminarPar(id: string): Promise<ActionResult> {
  try {
    await prisma.par.delete({ where: { id } });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Ocorreu um erro. Tenta novamente." };
  }
  revalidatePath("/equipas");
  return { ok: true };
}

// ===========================================================================
// Séries de sincro do par (construídas no par; slots F1..F4)
// ===========================================================================

const serieParSchema = z.object({
  slot: z.coerce.number().int().min(1).max(4),
  nome: z.string().trim().max(120).optional().default(""),
  saltoIds: z.array(z.string().min(1)).min(1, "Adiciona pelo menos um salto."),
});

export async function guardarSerieDoPar(
  parId: string,
  data: unknown,
): Promise<ActionResult> {
  const p = serieParSchema.safeParse(data);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message };
  const { slot, nome, saltoIds } = p.data;
  const saltos = await prisma.salto.findMany({
    where: { id: { in: [...new Set(saltoIds)] } },
    select: { id: true, dd: true },
  });
  const ddMap = new Map(saltos.map((s) => [s.id, s.dd]));
  if (ddMap.size !== new Set(saltoIds).size)
    return { ok: false, error: "Salto inválido." };
  const ddTotal =
    Math.round(saltoIds.reduce((s, id) => s + (ddMap.get(id) ?? 0), 0) * 10) /
    10;
  const nomeFinal = nome.trim() || `F${slot} sincro`;
  try {
    const existente = await prisma.serie.findFirst({
      where: { parId, parSlot: slot },
      select: { id: true },
    });
    if (existente) {
      await prisma.$transaction([
        prisma.saltoSerie.deleteMany({ where: { serieId: existente.id } }),
        prisma.serie.update({
          where: { id: existente.id },
          data: {
            nome: nomeFinal,
            ddTotal,
            saltos: {
              create: saltoIds.map((saltoId, ordem) => ({ saltoId, ordem })),
            },
          },
        }),
      ]);
    } else {
      await prisma.serie.create({
        data: {
          nome: nomeFinal,
          tipo: "COMPETICAO",
          ddTotal,
          parId,
          parSlot: slot,
          saltos: {
            create: saltoIds.map((saltoId, ordem) => ({ saltoId, ordem })),
          },
        },
      });
    }
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao guardar a série de sincro." };
  }
  revalidatePath("/equipas");
  return { ok: true };
}

export async function eliminarSerieDoPar(
  parId: string,
  slot: number,
): Promise<ActionResult> {
  try {
    await prisma.serie.deleteMany({ where: { parId, parSlot: slot } });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao eliminar a série." };
  }
  revalidatePath("/equipas");
  return { ok: true };
}
