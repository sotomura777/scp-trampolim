"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";

const passagemSchema = z
  .object({
    nome: z.string().trim().min(1, "Nome obrigatório").max(120),
    tipo: z.enum(["TECNICA", "RESISTENCIA", "PARTE_SERIE", "MEDICAO", "OUTRAS"], {
      message: "Tipo inválido",
    }),
    notas: z.string().trim().max(1000).nullable().optional(),
    multiplicador: z.coerce.number().int().min(1).max(99).default(1),
    metricaMedicao: z.enum(["TOF", "CRONOMETRO"]).nullable().optional(),
    // Parte de série por intervalo (só quando tipo = PARTE_SERIE e modo = intervalo)
    parteSerieSlot: z.number().int().min(1).max(4).nullable().optional(),
    parteSerieInicio: z.number().int().min(1).max(30).nullable().optional(),
    parteSerieFim: z.number().int().min(1).max(30).nullable().optional(),
    saltoIds: z.array(z.string().min(1)).default([]),
  })
  .refine((d) => d.tipo !== "MEDICAO" || !!d.metricaMedicao, {
    message: "Escolhe a métrica (ToF ou Cronómetro) da passagem de medição.",
    path: ["metricaMedicao"],
  })
  .superRefine((d, ctx) => {
    const porIntervalo = d.tipo === "PARTE_SERIE" && d.parteSerieSlot != null;
    if (porIntervalo) {
      if (d.parteSerieInicio == null || d.parteSerieFim == null) {
        ctx.addIssue({
          code: "custom",
          message: "Indica o primeiro e o último salto do intervalo.",
          path: ["parteSerieInicio"],
        });
      } else if (d.parteSerieFim < d.parteSerieInicio) {
        ctx.addIssue({
          code: "custom",
          message: "O último salto não pode ser antes do primeiro.",
          path: ["parteSerieFim"],
        });
      }
    } else if (d.saltoIds.length === 0) {
      ctx.addIssue({
        code: "custom",
        message: "Adiciona pelo menos um salto à passagem.",
        path: ["saltoIds"],
      });
    }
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

// Normaliza os campos consoante o tipo/modo e devolve o data para o Prisma.
async function montarDados(
  campos: Omit<z.infer<typeof passagemSchema>, "saltoIds">,
  saltoIds: string[],
): Promise<
  | { ok: true; data: Record<string, unknown> }
  | { ok: false; error: string }
> {
  const porIntervalo =
    campos.tipo === "PARTE_SERIE" && campos.parteSerieSlot != null;

  const mult = Math.max(1, campos.multiplicador ?? 1);

  if (porIntervalo) {
    return {
      ok: true,
      data: {
        nome: campos.nome,
        tipo: campos.tipo,
        multiplicador: mult,
        notas: campos.notas ?? null,
        metricaMedicao: null,
        parteSerieSlot: campos.parteSerieSlot,
        parteSerieInicio: campos.parteSerieInicio,
        parteSerieFim: campos.parteSerieFim,
        ddTotal: 0, // a DD depende da série de cada atleta
        saltos: { create: [] as { saltoId: string; ordem: number }[] },
      },
    };
  }

  const ddBase = await calcularDdTotal(saltoIds);
  if (ddBase === null) return { ok: false, error: "Salto inválido na passagem." };
  return {
    ok: true,
    data: {
      nome: campos.nome,
      tipo: campos.tipo,
      multiplicador: mult,
      notas: campos.notas ?? null,
      metricaMedicao: campos.tipo === "MEDICAO" ? campos.metricaMedicao : null,
      parteSerieSlot: null,
      parteSerieInicio: null,
      parteSerieFim: null,
      ddTotal: Math.round(ddBase * mult * 10) / 10,
      saltos: { create: saltoIds.map((saltoId, ordem) => ({ saltoId, ordem })) },
    },
  };
}

export async function criarPassagem(data: unknown): Promise<ActionResult> {
  const parsed = passagemSchema.safeParse(data);
  if (!parsed.success)
    return { ok: false, error: parsed.error.issues[0]?.message };
  const { saltoIds, ...campos } = parsed.data;
  const montado = await montarDados(campos, saltoIds);
  if (!montado.ok) return { ok: false, error: montado.error };
  try {
    await prisma.passagem.create({ data: montado.data as never });
  } catch (e) {
    console.error(e);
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
  const montado = await montarDados(campos, saltoIds);
  if (!montado.ok) return { ok: false, error: montado.error };
  try {
    await prisma.$transaction([
      prisma.passagemSalto.deleteMany({ where: { passagemId: id } }),
      prisma.passagem.update({ where: { id }, data: montado.data as never }),
    ]);
  } catch (e) {
    console.error(e);
    return { ok: false, error: mensagemErro(e) };
  }
  revalidatePath("/passagens");
  return { ok: true };
}

export async function eliminarPassagem(id: string): Promise<ActionResult> {
  try {
    await prisma.passagem.delete({ where: { id } });
  } catch (e) {
    console.error(e);
    return { ok: false, error: mensagemErro(e) };
  }
  revalidatePath("/passagens");
  return { ok: true };
}
