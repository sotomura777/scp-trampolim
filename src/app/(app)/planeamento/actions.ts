"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { fromDateStr, adicionarDias, segundaDaSemana } from "@/lib/semana";

const RE = /^\d{4}-\d{2}-\d{2}$/;

const tiposMomento = [
  "AQUECIMENTO",
  "TRAMPOLIM",
  "PREP_FISICA",
  "PASSAGEM_TECNICA",
  "ALONGAMENTO",
] as const;

const itemSchema = z.object({
  kind: z.enum(["serie", "passagem"]),
  refId: z.string().min(1),
  nome: z.string(),
  vezes: z.coerce.number().int().min(1).max(99),
});

const atletaConteudoSchema = z.object({
  atletaId: z.string().min(1),
  planoId: z.string().nullable().optional(),
  planoNome: z.string().nullable().optional(),
  itens: z.array(itemSchema),
});

const momentoSchema = z.object({
  id: z.string().min(1),
  tipo: z.enum(tiposMomento),
  modo: z.enum(["PARTILHADO", "INDIVIDUAL"]),
  planoId: z.string().nullable().optional(),
  planoNome: z.string().nullable().optional(),
  itens: z.array(itemSchema).optional(),
  porAtleta: z.array(atletaConteudoSchema).optional(),
});

const sessaoSchema = z.object({
  data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida"),
  nomeSessao: z.string().trim().min(1, "Nome do grupo obrigatório").max(120),
  horaInicio: z.string().trim().max(10).nullable().optional(),
  duracaoMin: z.coerce.number().int().min(0).max(600).nullable().optional(),
  atletasIds: z.array(z.string()),
  momentos: z.array(momentoSchema).max(50),
});

export type ActionResult = {
  ok: boolean;
  error?: string;
  conflito?: boolean;
  criadas?: number;
  semanas?: number;
};

async function criadorIdPadrao(): Promise<string | null> {
  const u =
    (await prisma.user.findFirst({ where: { role: "ADMIN" } })) ??
    (await prisma.user.findFirst());
  return u?.id ?? null;
}

export async function criarSessao(data: unknown): Promise<ActionResult> {
  const parsed = sessaoSchema.safeParse(data);
  if (!parsed.success)
    return { ok: false, error: parsed.error.issues[0]?.message };
  const criadorId = await criadorIdPadrao();
  if (!criadorId)
    return { ok: false, error: "Não há utilizador para registar como criador." };
  const { data: dataStr, momentos, atletasIds, ...resto } = parsed.data;
  try {
    await prisma.sessao.create({
      data: {
        ...resto,
        data: fromDateStr(dataStr),
        criadorId,
        atletasIds: atletasIds as never,
        blocos: momentos as never,
      },
    });
  } catch {
    return { ok: false, error: "Ocorreu um erro. Tenta novamente." };
  }
  revalidatePath("/planeamento");
  return { ok: true };
}

export async function atualizarSessao(
  id: string,
  data: unknown,
): Promise<ActionResult> {
  const parsed = sessaoSchema.safeParse(data);
  if (!parsed.success)
    return { ok: false, error: parsed.error.issues[0]?.message };
  const { data: dataStr, momentos, atletasIds, ...resto } = parsed.data;
  try {
    await prisma.sessao.update({
      where: { id },
      data: {
        ...resto,
        data: fromDateStr(dataStr),
        atletasIds: atletasIds as never,
        blocos: momentos as never,
      },
    });
  } catch {
    return { ok: false, error: "Ocorreu um erro. Tenta novamente." };
  }
  revalidatePath("/planeamento");
  return { ok: true };
}

export async function eliminarSessao(id: string): Promise<ActionResult> {
  try {
    await prisma.sessao.delete({ where: { id } });
  } catch {
    return { ok: false, error: "Ocorreu um erro. Tenta novamente." };
  }
  revalidatePath("/planeamento");
  revalidatePath("/calendario");
  return { ok: true };
}

// --- Copiar dia / semana ------------------------------------------------

export async function copiarDia(
  origem: string,
  destino: string,
  force = false,
): Promise<ActionResult> {
  if (!RE.test(origem) || !RE.test(destino))
    return { ok: false, error: "Datas inválidas." };
  if (origem === destino)
    return { ok: false, error: "Escolhe um dia diferente." };
  const criadorId = await criadorIdPadrao();
  if (!criadorId) return { ok: false, error: "Sem utilizador." };
  const sess = await prisma.sessao.findMany({
    where: {
      data: { gte: fromDateStr(origem), lt: fromDateStr(adicionarDias(origem, 1)) },
    },
  });
  if (sess.length === 0)
    return { ok: false, error: "Não há grupos nesse dia para copiar." };
  if (!force) {
    const existe = await prisma.sessao.count({
      where: {
        data: {
          gte: fromDateStr(destino),
          lt: fromDateStr(adicionarDias(destino, 1)),
        },
      },
    });
    if (existe > 0)
      return {
        ok: false,
        conflito: true,
        error: `O dia de destino já tem ${existe} grupo(s).`,
      };
  }
  await prisma.$transaction(
    sess.map((s) =>
      prisma.sessao.create({
        data: {
          data: fromDateStr(destino),
          nomeSessao: s.nomeSessao,
          horaInicio: s.horaInicio,
          duracaoMin: s.duracaoMin,
          criadorId,
          atletasIds: s.atletasIds as never,
          blocos: s.blocos as never,
        },
      }),
    ),
  );
  revalidatePath("/planeamento");
  revalidatePath("/calendario");
  return { ok: true };
}

export async function copiarSemana(
  inicioOrigem: string,
  inicioDestino: string,
  force = false,
): Promise<ActionResult> {
  if (!RE.test(inicioOrigem) || !RE.test(inicioDestino))
    return { ok: false, error: "Datas inválidas." };
  if (inicioOrigem === inicioDestino)
    return { ok: false, error: "Escolhe uma semana diferente." };
  const criadorId = await criadorIdPadrao();
  if (!criadorId) return { ok: false, error: "Sem utilizador." };
  const sess = await prisma.sessao.findMany({
    where: {
      data: {
        gte: fromDateStr(inicioOrigem),
        lt: fromDateStr(adicionarDias(inicioOrigem, 7)),
      },
    },
  });
  if (sess.length === 0)
    return { ok: false, error: "Não há grupos nessa semana para copiar." };
  if (!force) {
    const existe = await prisma.sessao.count({
      where: {
        data: {
          gte: fromDateStr(inicioDestino),
          lt: fromDateStr(adicionarDias(inicioDestino, 7)),
        },
      },
    });
    if (existe > 0)
      return {
        ok: false,
        conflito: true,
        error: `A semana de destino já tem ${existe} grupo(s).`,
      };
  }
  const baseMs = fromDateStr(inicioOrigem).getTime();
  await prisma.$transaction(
    sess.map((s) => {
      const offset = Math.round((s.data.getTime() - baseMs) / 86400000);
      return prisma.sessao.create({
        data: {
          data: fromDateStr(adicionarDias(inicioDestino, offset)),
          nomeSessao: s.nomeSessao,
          horaInicio: s.horaInicio,
          duracaoMin: s.duracaoMin,
          criadorId,
          atletasIds: s.atletasIds as never,
          blocos: s.blocos as never,
        },
      });
    }),
  );
  revalidatePath("/planeamento");
  revalidatePath("/calendario");
  return { ok: true };
}

// --- Planear o ano (semana-modelo aplicada aos meses escolhidos) --------

export async function planearAno(
  modeloInicio: string,
  semanas: string[],
  substituir: boolean,
): Promise<ActionResult> {
  if (!RE.test(modeloInicio))
    return { ok: false, error: "Semana modelo inválida." };
  const targets = [...new Set(semanas)]
    .filter((s) => RE.test(s) && s !== modeloInicio)
    .sort();
  if (targets.length === 0)
    return { ok: false, error: "Escolhe pelo menos uma semana." };
  const criadorId = await criadorIdPadrao();
  if (!criadorId) return { ok: false, error: "Sem utilizador." };

  const modelo = await prisma.sessao.findMany({
    where: {
      data: {
        gte: fromDateStr(modeloInicio),
        lt: fromDateStr(adicionarDias(modeloInicio, 7)),
      },
    },
  });
  if (modelo.length === 0)
    return { ok: false, error: "A semana atual (modelo) não tem grupos." };
  const baseMs = fromDateStr(modeloInicio).getTime();

  // sessões existentes nas semanas alvo
  const spanFim = adicionarDias(targets[targets.length - 1], 7);
  const existentes = await prisma.sessao.findMany({
    where: {
      data: {
        gte: fromDateStr(targets[0]),
        lt: fromDateStr(spanFim),
      },
    },
    select: { id: true, data: true },
  });
  const porSemana = new Map<string, string[]>();
  for (const e of existentes) {
    const w = segundaDaSemana(e.data.toISOString().slice(0, 10));
    (porSemana.get(w) ?? porSemana.set(w, []).get(w)!).push(e.id);
  }

  const aPreencher: string[] = [];
  const aApagar: string[] = [];
  for (const t of targets) {
    const ids = porSemana.get(t) ?? [];
    if (ids.length > 0) {
      if (substituir) {
        aApagar.push(...ids);
        aPreencher.push(t);
      } // senão, salta
    } else {
      aPreencher.push(t);
    }
  }

  const createData = aPreencher.flatMap((t) =>
    modelo.map((s) => {
      const offset = Math.round((s.data.getTime() - baseMs) / 86400000);
      return {
        data: fromDateStr(adicionarDias(t, offset)),
        nomeSessao: s.nomeSessao,
        horaInicio: s.horaInicio,
        duracaoMin: s.duracaoMin,
        criadorId,
        atletasIds: s.atletasIds as never,
        blocos: s.blocos as never,
      };
    }),
  );

  try {
    if (aApagar.length > 0)
      await prisma.sessao.deleteMany({ where: { id: { in: aApagar } } });
    if (createData.length > 0)
      await prisma.sessao.createMany({ data: createData });
  } catch {
    return { ok: false, error: "Erro ao planear o ano." };
  }
  revalidatePath("/planeamento");
  revalidatePath("/calendario");
  return { ok: true, criadas: createData.length, semanas: aPreencher.length };
}

// --- Templates de sessão ------------------------------------------------

export async function guardarComoTemplate(
  sessaoId: string,
  nome: string,
): Promise<ActionResult> {
  const n = nome.trim();
  if (!n) return { ok: false, error: "Nome do template obrigatório." };
  const s = await prisma.sessao.findUnique({ where: { id: sessaoId } });
  if (!s) return { ok: false, error: "Grupo não encontrado." };
  try {
    await prisma.sessaoTemplate.create({
      data: {
        nome: n,
        blocosJson: {
          nomeSessao: s.nomeSessao,
          horaInicio: s.horaInicio,
          duracaoMin: s.duracaoMin,
          atletasIds: s.atletasIds,
          momentos: s.blocos,
        } as never,
      },
    });
  } catch {
    return { ok: false, error: "Erro ao guardar template." };
  }
  revalidatePath("/planeamento");
  return { ok: true };
}

export async function aplicarTemplate(
  templateId: string,
  data: string,
): Promise<ActionResult> {
  if (!RE.test(data)) return { ok: false, error: "Data inválida." };
  const criadorId = await criadorIdPadrao();
  if (!criadorId) return { ok: false, error: "Sem utilizador." };
  const t = await prisma.sessaoTemplate.findUnique({ where: { id: templateId } });
  if (!t) return { ok: false, error: "Template não encontrado." };
  const b = (t.blocosJson ?? {}) as {
    nomeSessao?: string;
    horaInicio?: string | null;
    duracaoMin?: number | null;
    atletasIds?: unknown;
    momentos?: unknown;
  };
  try {
    await prisma.sessao.create({
      data: {
        data: fromDateStr(data),
        nomeSessao: b.nomeSessao ?? t.nome,
        horaInicio: b.horaInicio ?? null,
        duracaoMin: b.duracaoMin ?? null,
        criadorId,
        atletasIds: (b.atletasIds ?? []) as never,
        blocos: (b.momentos ?? []) as never,
      },
    });
  } catch {
    return { ok: false, error: "Erro ao aplicar template." };
  }
  revalidatePath("/planeamento");
  revalidatePath("/calendario");
  return { ok: true };
}

export async function eliminarTemplate(id: string): Promise<ActionResult> {
  try {
    await prisma.sessaoTemplate.delete({ where: { id } });
  } catch {
    return { ok: false, error: "Erro ao eliminar." };
  }
  revalidatePath("/planeamento");
  return { ok: true };
}
