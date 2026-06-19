"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { fromDateStr } from "@/lib/semana";

export type ActionResult = { ok: boolean; error?: string };

const RE_DATA = /^\d{4}-\d{2}-\d{2}$/;

// --- Registo da sessão (presença + checklist de passagens) --------------

const checklistItem = z.object({
  nome: z.string().max(200),
  vezes: z.number().int().nullable().optional(),
  feito: z.boolean(),
  extra: z.boolean().optional(),
});

const registoSchema = z.object({
  atletaId: z.string().min(1),
  presenca: z.enum(["PRESENTE", "FALTA_JUSTIFICADA", "FALTA", "ATRASO"], {
    message: "Presença inválida",
  }),
  observacoes: z.string().trim().max(500).nullable().optional(),
  passagens: z.array(checklistItem).max(100),
});

export async function guardarRegisto(
  sessaoId: string,
  data: unknown,
): Promise<ActionResult> {
  const p = registoSchema.safeParse(data);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message };
  const { atletaId, presenca, observacoes, passagens } = p.data;
  try {
    await prisma.registoSessao.upsert({
      where: { sessaoId_atletaId: { sessaoId, atletaId } },
      create: {
        sessaoId,
        atletaId,
        presenca,
        observacoes: observacoes || null,
        passagens: passagens as never,
      },
      update: {
        presenca,
        observacoes: observacoes || null,
        passagens: passagens as never,
      },
    });
    await prisma.sessao.update({
      where: { id: sessaoId },
      data: { realizada: true },
    });
  } catch {
    return { ok: false, error: "Erro ao guardar." };
  }
  revalidatePath(`/sessao/${sessaoId}`);
  return { ok: true };
}

// --- Medições (tempos por passagem específica) --------------------------

export async function guardarTempoSerie(
  sessaoId: string,
  atletaId: string,
  serieId: string,
  metric: "TOF" | "CRONOMETRO",
  dataStr: string,
  valor: number | null,
): Promise<ActionResult> {
  if (!RE_DATA.test(dataStr)) return { ok: false, error: "Data inválida." };
  if (metric !== "TOF" && metric !== "CRONOMETRO")
    return { ok: false, error: "Métrica inválida." };
  const data = fromDateStr(dataStr);
  try {
    if (valor == null || Number.isNaN(valor)) {
      await prisma.tempoSerie.deleteMany({
        where: { atletaId, serieId, metric, data },
      });
    } else {
      await prisma.tempoSerie.upsert({
        where: {
          atletaId_serieId_metric_data: { atletaId, serieId, metric, data },
        },
        create: { atletaId, serieId, metric, data, valor, sessaoId },
        update: { valor, sessaoId },
      });
    }
  } catch {
    return { ok: false, error: "Erro ao guardar tempo." };
  }
  revalidatePath(`/sessao/${sessaoId}`);
  return { ok: true };
}

export async function guardarMedicao(
  sessaoId: string,
  atletaId: string,
  categoriaId: string,
  metric: "TOF" | "CRONOMETRO",
  dataStr: string,
  valor: number | null,
): Promise<ActionResult> {
  if (!RE_DATA.test(dataStr)) return { ok: false, error: "Data inválida." };
  if (metric !== "TOF" && metric !== "CRONOMETRO")
    return { ok: false, error: "Métrica inválida." };
  const data = fromDateStr(dataStr);
  try {
    if (valor == null || Number.isNaN(valor)) {
      await prisma.medicao.deleteMany({
        where: { atletaId, categoriaId, metric, data },
      });
    } else {
      await prisma.medicao.upsert({
        where: {
          atletaId_categoriaId_metric_data: {
            atletaId,
            categoriaId,
            metric,
            data,
          },
        },
        create: { atletaId, categoriaId, metric, data, valor, sessaoId },
        update: { valor, sessaoId },
      });
    }
  } catch {
    return { ok: false, error: "Erro ao guardar medição." };
  }
  revalidatePath(`/sessao/${sessaoId}`);
  return { ok: true };
}
