"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";

export type ActionResult = { ok: boolean; error?: string };

// --- Terminar treino ----------------------------------------------------

export async function terminarTreino(sessaoId: string): Promise<ActionResult> {
  try {
    await prisma.sessao.update({
      where: { id: sessaoId },
      data: { realizada: true, emCurso: false },
    });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao terminar." };
  }
  revalidatePath(`/sessao/${sessaoId}`);
  revalidatePath("/planeamento");
  revalidatePath("/", "layout");
  return { ok: true };
}

// Reabrir um treino terminado (volta a modo editável).
export async function reabrirTreino(sessaoId: string): Promise<ActionResult> {
  try {
    await prisma.sessao.update({
      where: { id: sessaoId },
      data: { realizada: false },
    });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao reabrir." };
  }
  revalidatePath(`/sessao/${sessaoId}`);
  revalidatePath("/planeamento");
  return { ok: true };
}

// Pôr / tirar a sessão do modo "em direto" (banner global).
export async function definirEmDireto(
  sessaoId: string,
  emCurso: boolean,
): Promise<ActionResult> {
  try {
    await prisma.sessao.update({
      where: { id: sessaoId },
      data: { emCurso },
    });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao atualizar." };
  }
  revalidatePath(`/sessao/${sessaoId}`);
  revalidatePath("/", "layout");
  return { ok: true };
}

// --- Presença (sem tocar nas passagens) ---------------------------------

export async function guardarPresenca(
  sessaoId: string,
  atletaId: string,
  presenca: string,
  observacoes: string | null,
): Promise<ActionResult> {
  const ok = ["PRESENTE", "FALTA_JUSTIFICADA", "FALTA", "ATRASO"].includes(
    presenca,
  );
  if (!ok) return { ok: false, error: "Presença inválida." };
  try {
    await prisma.registoSessao.upsert({
      where: { sessaoId_atletaId: { sessaoId, atletaId } },
      create: {
        sessaoId,
        atletaId,
        presenca: presenca as never,
        observacoes: observacoes?.trim() || null,
      },
      update: {
        presenca: presenca as never,
        observacoes: observacoes?.trim() || null,
      },
    });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao guardar presença." };
  }
  return { ok: true };
}

// --- Registo de uma passagem feita (tabela RegistoPassagem) --------------

const passRegistoSchema = z.object({
  feito: z.boolean(),
  falhou: z.boolean().default(false),
  tempo: z.coerce.number().min(0).max(9999).nullable().optional(),
  rotulo: z.string().trim().max(200),
  formato: z.enum(["SERIE", "PARTE_SERIE", "PASSAGEM", "MEDICAO", "SEQUENCIA"]),
  serieId: z.string().nullable().optional(),
  serieSlot: z.coerce.number().int().min(1).max(4).nullable().optional(),
  passagemId: z.string().nullable().optional(),
  vezes: z.coerce.number().int().min(1).max(99).default(1),
  ddTotal: z.coerce.number().nullable().optional(),
  saltos: z.array(z.string()).nullable().optional(),
  tempoMetric: z.enum(["TOF", "CRONOMETRO"]).nullable().optional(),
  extra: z.boolean().default(false),
});

export async function guardarPassagemRegisto(
  sessaoId: string,
  atletaId: string,
  chave: string,
  data: unknown,
): Promise<ActionResult> {
  if (!chave) return { ok: false, error: "Sem chave." };
  const p = passRegistoSchema.safeParse(data);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message };
  const d = p.data;
  try {
    if (!d.feito) {
      await prisma.registoPassagem.deleteMany({
        where: { sessaoId, atletaId, chave },
      });
    } else {
      const comum = {
        rotulo: d.rotulo,
        formato: d.formato as never,
        extra: d.extra,
        serieId: d.serieId ?? null,
        serieSlot: d.serieSlot ?? null,
        passagemId: d.passagemId ?? null,
        vezes: d.vezes,
        saltos: (d.saltos ?? null) as never,
        falhou: d.falhou,
        ddTotal: d.ddTotal ?? null,
        tempo: d.tempo ?? null,
        tempoMetric: (d.tempoMetric ?? null) as never,
      };
      await prisma.registoPassagem.upsert({
        where: { sessaoId_atletaId_chave: { sessaoId, atletaId, chave } },
        create: { sessaoId, atletaId, chave, ...comum },
        update: comum,
      });
    }
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao guardar passagem." };
  }
  // Sem revalidatePath: o cliente já atualiza; evita re-render por cada clique.
  return { ok: true };
}
