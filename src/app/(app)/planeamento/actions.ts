"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import {
  fromDateStr,
  adicionarDias,
  segundaDaSemana,
  toDateStr,
  diaSemanaIndex,
} from "@/lib/semana";

const RE = /^\d{4}-\d{2}-\d{2}$/;

/** Primeiro dia do mês seguinte (a partir de "YYYY-MM-01"). */
function primeiroDoMesSeguinte(firstOfMonth: string): string {
  const d = fromDateStr(firstOfMonth);
  d.setUTCMonth(d.getUTCMonth() + 1, 1);
  return toDateStr(d);
}

/**
 * Data da n.ª ocorrência de um dia-da-semana num mês.
 * weekday: 0 = segunda ... 6 = domingo. Devolve null se não existir (overflow).
 */
function dataNthWeekday(
  monthFirst: string,
  weekday: number,
  nth: number,
): string | null {
  const first = fromDateStr(monthFirst);
  const firstWeekday = (first.getUTCDay() + 6) % 7;
  const day = 1 + ((weekday - firstWeekday + 7) % 7) + (nth - 1) * 7;
  const candidate = adicionarDias(monthFirst, day - 1);
  if (candidate.slice(0, 7) !== monthFirst.slice(0, 7)) return null;
  return candidate;
}

// Plano de treino por grupos (cada ginasta num grupo; treino completo no grupo).
const passagemPlanSchema = z.object({
  id: z.string().min(1),
  formato: z.enum(["SERIE", "PARTE_SERIE", "PASSAGEM", "MEDICAO"]),
  nome: z.string().max(200),
  slot: z.coerce.number().int().min(1).max(4).optional(),
  parteInicio: z.coerce.number().int().min(1).max(40).optional(),
  parteFim: z.coerce.number().int().min(1).max(40).optional(),
  saltoIds: z.array(z.string()).optional(),
  passagemId: z.string().optional(),
  vezes: z.coerce.number().int().min(1).max(99),
  nPassagens: z.coerce.number().int().min(1).max(99),
});

const individualSchema = z.object({
  atletaId: z.string().min(1),
  passagens: z.array(passagemPlanSchema).max(100),
  removidos: z.array(z.string()).max(100).default([]),
});

const exercicioPlanSchema = z.object({
  id: z.string().min(1),
  exercicioId: z.string().nullable().optional(),
  nome: z.string().max(120),
  sets: z
    .array(
      z.object({
        reps: z.coerce.number().min(0).max(9999).nullable().optional(),
        peso: z.coerce.number().min(0).max(9999).nullable().optional(),
      }),
    )
    .max(30)
    .default([]),
});

const grupoSchema = z.object({
  id: z.string().min(1),
  nome: z.string().trim().min(1).max(80),
  atletaIds: z.array(z.string()),
  aquecimento: z.array(exercicioPlanSchema).max(50).default([]),
  trampolimTodos: z.array(passagemPlanSchema).max(100).default([]),
  individuais: z.array(individualSchema).max(60).default([]),
  prepFisica: z.array(exercicioPlanSchema).max(50).default([]),
  alongamentos: z.array(exercicioPlanSchema).max(50).default([]),
  ordemBlocos: z.array(z.string()).max(8).default([]),
});

const sessaoSchema = z.object({
  data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida"),
  nomeSessao: z.string().trim().min(1, "Nome do grupo obrigatório").max(120),
  horaInicio: z.string().trim().max(10).nullable().optional(),
  duracaoMin: z.coerce.number().int().min(0).max(600).nullable().optional(),
  atletasIds: z.array(z.string()),
  grupos: z.array(grupoSchema).max(20),
});

// Dados para desfazer a última ação: ou apaga as sessões criadas, ou
// recria as sessões apagadas.
export type SnapSessao = {
  data: string; // YYYY-MM-DD
  nomeSessao: string | null;
  horaInicio: string | null;
  duracaoMin: number | null;
  atletasIds: unknown;
  blocos: unknown;
};
export type UndoData = { criou?: string[]; apagou?: SnapSessao[] };

export type ActionResult = {
  ok: boolean;
  error?: string;
  conflito?: boolean;
  criadas?: number;
  semanas?: number;
  // Nº de sessões (ou semanas, no planearAno) com treino registado que
  // ficaram intocadas por proteção.
  protegidas?: number;
  // Nº de treinos que não couberam no destino (ex.: 5.ª segunda do mês).
  descartadas?: number;
  undo?: UndoData;
};

// Sessões com treino registado nunca são apagadas em massa: já foram
// terminadas, estão em direto, ou têm presenças/passagens registadas
// (apagá-las levaria o histórico em cascata).
const COM_TREINO = {
  OR: [
    { realizada: true },
    { emCurso: true },
    { registos: { some: {} } },
    { passagensFeitas: { some: {} } },
  ],
};
const SEM_TREINO = {
  realizada: false,
  emCurso: false,
  registos: { none: {} },
  passagensFeitas: { none: {} },
};

async function criadorIdPadrao(): Promise<string | null> {
  const u =
    (await prisma.user.findFirst({ where: { role: "ADMIN" } })) ??
    (await prisma.user.findFirst());
  return u?.id ?? null;
}

// Desfaz a última ação do planeamento.
const undoSchema = z.object({
  criou: z.array(z.string().min(1)).max(2000).optional(),
  apagou: z
    .array(
      z.object({
        data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        nomeSessao: z.string().max(200).nullable(),
        horaInicio: z.string().max(10).nullable(),
        duracaoMin: z.number().int().nullable(),
        atletasIds: z.unknown(),
        blocos: z.unknown(),
      }),
    )
    .max(2000)
    .optional(),
});

export async function desfazerPlaneamento(
  undoInput: unknown,
): Promise<ActionResult> {
  const parsed = undoSchema.safeParse(undoInput);
  if (!parsed.success) return { ok: false, error: "Dados de desfazer inválidos." };
  const undo = parsed.data;
  try {
    if (undo.criou && undo.criou.length > 0) {
      // Nunca apagar sessões onde entretanto se registou treino.
      await prisma.sessao.deleteMany({
        where: { id: { in: undo.criou }, ...SEM_TREINO },
      });
    }
    if (undo.apagou && undo.apagou.length > 0) {
      const criadorId = await criadorIdPadrao();
      if (!criadorId) return { ok: false, error: "Sem utilizador." };
      await prisma.sessao.createMany({
        data: undo.apagou.map((s) => ({
          data: fromDateStr(s.data),
          nomeSessao: s.nomeSessao,
          horaInicio: s.horaInicio,
          duracaoMin: s.duracaoMin,
          criadorId,
          atletasIds: s.atletasIds as never,
          blocos: s.blocos as never,
        })),
      });
    }
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao desfazer." };
  }
  revalidatePath("/planeamento");
  revalidatePath("/calendario");
  return { ok: true };
}

// Captura snapshots de sessões para poder desfazer um apagar.
async function snapshotSessoes(where: object): Promise<SnapSessao[]> {
  const ss = await prisma.sessao.findMany({
    where: where as never,
    select: {
      data: true,
      nomeSessao: true,
      horaInicio: true,
      duracaoMin: true,
      atletasIds: true,
      blocos: true,
    },
  });
  return ss.map((s) => ({
    data: toDateStr(s.data),
    nomeSessao: s.nomeSessao,
    horaInicio: s.horaInicio,
    duracaoMin: s.duracaoMin,
    atletasIds: s.atletasIds,
    blocos: s.blocos,
  }));
}

// Blocos pré-feitos (reutilizam o modelo Plano: tipo + itens no formato novo).
export async function criarBloco(
  nome: string,
  tipo: string,
  itens: unknown[],
): Promise<{ ok: boolean; id?: string; error?: string }> {
  const n = (nome ?? "").trim();
  if (!n) return { ok: false, error: "Nome obrigatório." };
  const tiposOk = [
    "AQUECIMENTO",
    "TRAMPOLIM",
    "PREP_FISICA",
    "ALONGAMENTO",
  ];
  if (!tiposOk.includes(tipo)) return { ok: false, error: "Tipo inválido." };
  if (!Array.isArray(itens) || itens.length === 0)
    return { ok: false, error: "Bloco vazio." };
  try {
    const b = await prisma.plano.create({
      data: { nome: n.slice(0, 120), tipo: tipo as never, itens: itens as never },
      select: { id: true },
    });
    revalidatePath("/planos");
    revalidatePath("/planeamento");
    return { ok: true, id: b.id };
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao guardar bloco." };
  }
}

export async function atualizarBloco(
  id: string,
  nome: string,
  tipo: string,
  itens: unknown[],
): Promise<ActionResult> {
  const n = (nome ?? "").trim();
  if (!n) return { ok: false, error: "Nome obrigatório." };
  const tiposOk = ["AQUECIMENTO", "TRAMPOLIM", "PREP_FISICA", "ALONGAMENTO"];
  if (!tiposOk.includes(tipo)) return { ok: false, error: "Tipo inválido." };
  if (!Array.isArray(itens) || itens.length === 0)
    return { ok: false, error: "Bloco vazio." };
  try {
    await prisma.plano.update({
      where: { id },
      data: { nome: n.slice(0, 120), tipo: tipo as never, itens: itens as never },
    });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao guardar bloco." };
  }
  revalidatePath("/planos");
  revalidatePath("/planeamento");
  return { ok: true };
}

export async function eliminarBloco(id: string): Promise<ActionResult> {
  try {
    await prisma.plano.delete({ where: { id } });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao eliminar." };
  }
  revalidatePath("/planos");
  revalidatePath("/planeamento");
  return { ok: true };
}

// Cria uma passagem simples no catálogo (a partir do editor de treino) e
// devolve o id para a referenciar no plano. Usada no "criar nova passagem".
export async function criarPassagemRapida(
  nome: string,
  saltoIds: string[],
): Promise<{ ok: boolean; id?: string; nome?: string; error?: string }> {
  const n = (nome ?? "").trim();
  if (!n) return { ok: false, error: "Nome obrigatório." };
  const ids = Array.isArray(saltoIds) ? saltoIds.filter(Boolean) : [];
  if (ids.length === 0) return { ok: false, error: "Adiciona pelo menos um salto." };
  try {
    const unicos = [...new Set(ids)];
    const saltos = await prisma.salto.findMany({
      where: { id: { in: unicos } },
      select: { id: true, dd: true },
    });
    if (saltos.length !== unicos.length)
      return { ok: false, error: "Salto inválido." };
    const ddMap = new Map(saltos.map((s) => [s.id, s.dd]));
    const ddTotal =
      Math.round(ids.reduce((sum, id) => sum + (ddMap.get(id) ?? 0), 0) * 10) /
      10;
    const criada = await prisma.passagem.create({
      data: {
        nome: n.slice(0, 120),
        tipo: "OUTRAS",
        ddTotal,
        saltos: { create: ids.map((saltoId, ordem) => ({ saltoId, ordem })) },
      },
      select: { id: true, nome: true },
    });
    revalidatePath("/passagens");
    return { ok: true, id: criada.id, nome: criada.nome };
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao criar passagem." };
  }
}

// Cria um exercício no catálogo (a partir do editor) e devolve o id.
export async function criarExercicioRapido(
  nome: string,
  opts: {
    categoria?: string | null;
    series?: number | null;
    reps?: string | null;
    peso?: string | null;
  },
): Promise<{ ok: boolean; id?: string; error?: string }> {
  const n = (nome ?? "").trim();
  if (!n) return { ok: false, error: "Nome obrigatório." };
  try {
    const ex = await prisma.exercicio.create({
      data: {
        nome: n.slice(0, 120),
        categoria: opts.categoria || null,
        series: opts.series ?? null,
        reps: opts.reps?.toString().slice(0, 40) || null,
        peso: opts.peso?.toString().slice(0, 40) || null,
      },
      select: { id: true },
    });
    return { ok: true, id: ex.id };
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao criar exercício." };
  }
}

export async function criarSessao(data: unknown): Promise<ActionResult> {
  const parsed = sessaoSchema.safeParse(data);
  if (!parsed.success)
    return { ok: false, error: parsed.error.issues[0]?.message };
  const criadorId = await criadorIdPadrao();
  if (!criadorId)
    return { ok: false, error: "Não há utilizador para registar como criador." };
  const { data: dataStr, grupos, atletasIds, ...resto } = parsed.data;
  try {
    await prisma.sessao.create({
      data: {
        ...resto,
        data: fromDateStr(dataStr),
        criadorId,
        atletasIds: atletasIds as never,
        blocos: { grupos } as never,
      },
    });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Ocorreu um erro. Tenta novamente." };
  }
  revalidatePath("/planeamento");
  return { ok: true };
}

export async function atualizarSessao(
  id: string,
  data: unknown,
  force = false,
): Promise<ActionResult> {
  const parsed = sessaoSchema.safeParse(data);
  if (!parsed.success)
    return { ok: false, error: parsed.error.issues[0]?.message };
  const { data: dataStr, grupos, atletasIds, ...resto } = parsed.data;
  try {
    if (!force) {
      // Sessão com treino registado: mudar o plano faz os registos antigos
      // deixarem de corresponder (reaparecem como "extras"). O cliente avisa
      // e volta a chamar com force.
      const comTreino = await prisma.sessao.findFirst({
        where: { id, ...COM_TREINO },
        select: { id: true },
      });
      if (comTreino) return { ok: false, protegidas: 1 };
    }
    await prisma.sessao.update({
      where: { id },
      data: {
        ...resto,
        data: fromDateStr(dataStr),
        atletasIds: atletasIds as never,
        blocos: { grupos } as never,
      },
    });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Ocorreu um erro. Tenta novamente." };
  }
  revalidatePath("/planeamento");
  return { ok: true };
}

export async function eliminarSessao(
  id: string,
  force = false,
): Promise<ActionResult> {
  try {
    if (!force) {
      const comTreino = await prisma.sessao.findFirst({
        where: { id, ...COM_TREINO },
        select: { id: true },
      });
      // O cliente mostra uma segunda confirmação e volta a chamar com force.
      if (comTreino) return { ok: false, protegidas: 1 };
    }
    await prisma.sessao.delete({ where: { id } });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Ocorreu um erro. Tenta novamente." };
  }
  revalidatePath("/planeamento");
  revalidatePath("/calendario");
  return { ok: true };
}

// --- Copiar dia / semana ------------------------------------------------

// Copia UM treino (grupo) para vários dias — aditivo (não apaga nada).
export async function copiarTreinoParaDatas(
  sessaoId: string,
  datas: string[],
): Promise<ActionResult> {
  const ds = [...new Set(datas)].filter((d) => RE.test(d));
  if (ds.length === 0)
    return { ok: false, error: "Escolhe pelo menos um dia." };
  const s = await prisma.sessao.findUnique({ where: { id: sessaoId } });
  if (!s) return { ok: false, error: "Treino não encontrado." };
  const criadorId = await criadorIdPadrao();
  if (!criadorId) return { ok: false, error: "Sem utilizador." };
  try {
    const criadas = await prisma.sessao.createManyAndReturn({
      data: ds.map((d) => ({
        data: fromDateStr(d),
        nomeSessao: s.nomeSessao,
        horaInicio: s.horaInicio,
        duracaoMin: s.duracaoMin,
        criadorId,
        atletasIds: s.atletasIds as never,
        blocos: s.blocos as never,
      })),
      select: { id: true },
    });
    revalidatePath("/planeamento");
    revalidatePath("/calendario");
    return {
      ok: true,
      criadas: ds.length,
      undo: { criou: criadas.map((c) => c.id) },
    };
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao copiar o treino." };
  }
}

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
  try {
    const criadas = await prisma.$transaction(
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
          select: { id: true },
        }),
      ),
    );
    revalidatePath("/planeamento");
    revalidatePath("/calendario");
    return { ok: true, undo: { criou: criadas.map((c) => c.id) } };
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao copiar o dia." };
  }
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
  const criadas = await prisma.$transaction(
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
        select: { id: true },
      });
    }),
  );
  revalidatePath("/planeamento");
  revalidatePath("/calendario");
  return { ok: true, undo: { criou: criadas.map((c) => c.id) } };
}

// --- Copiar mês -> mês (alinhado por dia da semana) ---------------------

export async function copiarMes(
  origem: string,
  destino: string,
  force = false,
): Promise<ActionResult> {
  if (!RE.test(origem) || !RE.test(destino))
    return { ok: false, error: "Datas inválidas." };
  const origemFirst = origem.slice(0, 7) + "-01";
  const destinoFirst = destino.slice(0, 7) + "-01";
  if (origemFirst === destinoFirst)
    return { ok: false, error: "Escolhe um mês diferente." };
  const criadorId = await criadorIdPadrao();
  if (!criadorId) return { ok: false, error: "Sem utilizador." };

  const origemFim = primeiroDoMesSeguinte(origemFirst);
  const destinoFim = primeiroDoMesSeguinte(destinoFirst);

  const sess = await prisma.sessao.findMany({
    where: {
      data: { gte: fromDateStr(origemFirst), lt: fromDateStr(origemFim) },
    },
  });
  if (sess.length === 0)
    return { ok: false, error: "Não há grupos nesse mês para copiar." };
  if (!force) {
    const existe = await prisma.sessao.count({
      where: {
        data: { gte: fromDateStr(destinoFirst), lt: fromDateStr(destinoFim) },
      },
    });
    if (existe > 0)
      return {
        ok: false,
        conflito: true,
        error: `O mês de destino já tem ${existe} grupo(s).`,
      };
  }

  const creates = [];
  let descartadas = 0;
  for (const s of sess) {
    const dataStr = s.data.toISOString().slice(0, 10);
    const day = Number(dataStr.slice(8, 10));
    const weekday = (s.data.getUTCDay() + 6) % 7; // 0 = segunda
    const nth = Math.floor((day - 1) / 7) + 1; // n.ª ocorrência no mês
    const novaData = dataNthWeekday(destinoFirst, weekday, nth);
    if (!novaData) {
      // overflow: essa ocorrência (ex.: 5.ª segunda) não existe no destino
      descartadas++;
      continue;
    }
    creates.push(
      prisma.sessao.create({
        data: {
          data: fromDateStr(novaData),
          nomeSessao: s.nomeSessao,
          horaInicio: s.horaInicio,
          duracaoMin: s.duracaoMin,
          criadorId,
          atletasIds: s.atletasIds as never,
          blocos: s.blocos as never,
        },
      }),
    );
  }
  if (creates.length === 0)
    return { ok: false, error: "Nada para copiar (sem dias correspondentes)." };
  try {
    const criadas = await prisma.$transaction(creates);
    revalidatePath("/planeamento");
    revalidatePath("/calendario");
    return {
      ok: true,
      criadas: creates.length,
      descartadas,
      undo: { criou: criadas.map((c: { id: string }) => c.id) },
    };
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao copiar o mês." };
  }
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
  const spanWhere = {
    data: {
      gte: fromDateStr(targets[0]),
      lt: fromDateStr(spanFim),
    },
  };
  const existentes = await prisma.sessao.findMany({
    where: spanWhere,
    select: { id: true, data: true },
  });
  const porSemana = new Map<string, string[]>();
  for (const e of existentes) {
    const w = segundaDaSemana(e.data.toISOString().slice(0, 10));
    (porSemana.get(w) ?? porSemana.set(w, []).get(w)!).push(e.id);
  }
  // Semanas com treino já registado ficam intocadas (nem apagar nem encher).
  const comTreino = await prisma.sessao.findMany({
    where: { AND: [spanWhere, COM_TREINO] },
    select: { data: true },
  });
  const semanasProtegidas = new Set(
    comTreino.map((s) => segundaDaSemana(s.data.toISOString().slice(0, 10))),
  );

  const aPreencher: string[] = [];
  const aApagar: string[] = [];
  let protegidas = 0;
  for (const t of targets) {
    const ids = porSemana.get(t) ?? [];
    if (ids.length > 0) {
      if (substituir) {
        if (semanasProtegidas.has(t)) {
          protegidas++;
          continue;
        }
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

  const undo: UndoData = {};
  try {
    if (aApagar.length > 0) {
      const apagou = await snapshotSessoes({ id: { in: aApagar } });
      await prisma.sessao.deleteMany({ where: { id: { in: aApagar } } });
      undo.apagou = apagou;
    }
    if (createData.length > 0) {
      const criadas = await prisma.sessao.createManyAndReturn({
        data: createData,
        select: { id: true },
      });
      undo.criou = criadas.map((c) => c.id);
    }
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao planear o ano." };
  }
  revalidatePath("/planeamento");
  revalidatePath("/calendario");
  return {
    ok: true,
    criadas: createData.length,
    semanas: aPreencher.length,
    protegidas,
    undo,
  };
}

// Limpa o horário semanal-base (treinos recorrentes) — depois de aplicar.
export async function limparRecorrentes(): Promise<ActionResult> {
  try {
    await prisma.treinoRecorrente.deleteMany({});
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao limpar o horário." };
  }
  revalidatePath("/planeamento");
  return { ok: true };
}

// Apaga os treinos em intervalos [inicio, fim) (limpar ano/mês/semana).
export async function limparSessoes(
  intervalos: [string, string][],
): Promise<ActionResult> {
  const ints = (intervalos ?? []).filter(
    ([a, b]) => RE.test(a) && RE.test(b),
  );
  if (ints.length === 0)
    return { ok: false, error: "Escolhe pelo menos um período." };
  try {
    const intervalo = {
      OR: ints.map(([ini, fim]) => ({
        data: { gte: fromDateStr(ini), lt: fromDateStr(fim) },
      })),
    };
    // Só se apagam sessões sem treino registado.
    const where = { AND: [intervalo, SEM_TREINO] };
    const protegidas = await prisma.sessao.count({
      where: { AND: [intervalo, COM_TREINO] },
    });
    const snap = await snapshotSessoes(where);
    const r = await prisma.sessao.deleteMany({ where });
    revalidatePath("/planeamento");
    revalidatePath("/calendario");
    return { ok: true, criadas: r.count, protegidas, undo: { apagou: snap } };
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao limpar." };
  }
}

// Apaga todos os grupos/treinos das semanas indicadas (limpar ano/mês/semana).
export async function limparSemanas(semanas: string[]): Promise<ActionResult> {
  const sem = [...new Set(semanas)].filter((s) => RE.test(s)).sort();
  if (sem.length === 0)
    return { ok: false, error: "Escolhe pelo menos uma semana." };
  try {
    const intervalos = sem.map((s) => ({
      data: {
        gte: fromDateStr(s),
        lt: fromDateStr(adicionarDias(s, 7)),
      },
    }));
    // Só se apagam sessões sem treino registado.
    const where = { AND: [{ OR: intervalos }, SEM_TREINO] };
    const protegidas = await prisma.sessao.count({
      where: { AND: [{ OR: intervalos }, COM_TREINO] },
    });
    const snap = await snapshotSessoes(where);
    const r = await prisma.sessao.deleteMany({ where });
    revalidatePath("/planeamento");
    revalidatePath("/calendario");
    return {
      ok: true,
      criadas: r.count,
      semanas: sem.length,
      protegidas,
      undo: { apagou: snap },
    };
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao limpar." };
  }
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
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao guardar template." };
  }
  revalidatePath("/planeamento");
  return { ok: true };
}

// Cria um template diretamente (sem ser a partir de uma sessão).
const templateSchema = sessaoSchema.omit({ data: true });
export async function criarTemplate(data: unknown): Promise<ActionResult> {
  const parsed = templateSchema.safeParse(data);
  if (!parsed.success)
    return { ok: false, error: parsed.error.issues[0]?.message };
  const { nomeSessao, grupos, atletasIds, horaInicio, duracaoMin } =
    parsed.data;
  try {
    await prisma.sessaoTemplate.create({
      data: {
        nome: nomeSessao,
        blocosJson: {
          nomeSessao,
          horaInicio: horaInicio ?? null,
          duracaoMin: duracaoMin ?? null,
          atletasIds,
          momentos: { grupos },
        } as never,
      },
    });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao criar template." };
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
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao aplicar template." };
  }
  revalidatePath("/planeamento");
  revalidatePath("/calendario");
  return { ok: true };
}

export async function eliminarTemplate(id: string): Promise<ActionResult> {
  try {
    await prisma.sessaoTemplate.delete({ where: { id } });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao eliminar." };
  }
  revalidatePath("/planeamento");
  return { ok: true };
}

// ===========================================================================
// Horário semanal-base (treinos recorrentes) + gerar treinos
// ===========================================================================

const recorrenteSchema = z.object({
  nome: z.string().trim().min(1, "Nome do grupo obrigatório").max(120),
  diaSemana: z.coerce.number().int().min(0).max(6),
  horaInicio: z.string().trim().max(10).nullable().optional(),
  duracaoMin: z.coerce.number().int().min(0).max(600).nullable().optional(),
  atletasIds: z.array(z.string()),
  templateId: z.string().nullable().optional(),
});

export async function criarRecorrente(data: unknown): Promise<ActionResult> {
  const p = recorrenteSchema.safeParse(data);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message };
  try {
    await prisma.treinoRecorrente.create({
      data: {
        nome: p.data.nome,
        diaSemana: p.data.diaSemana,
        horaInicio: p.data.horaInicio || null,
        duracaoMin: p.data.duracaoMin ?? null,
        atletasIds: p.data.atletasIds as never,
        templateId: p.data.templateId || null,
      },
    });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao guardar o treino do horário." };
  }
  revalidatePath("/planeamento");
  return { ok: true };
}

export async function atualizarRecorrente(
  id: string,
  data: unknown,
): Promise<ActionResult> {
  const p = recorrenteSchema.safeParse(data);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message };
  try {
    await prisma.treinoRecorrente.update({
      where: { id },
      data: {
        nome: p.data.nome,
        diaSemana: p.data.diaSemana,
        horaInicio: p.data.horaInicio || null,
        duracaoMin: p.data.duracaoMin ?? null,
        atletasIds: p.data.atletasIds as never,
        templateId: p.data.templateId || null,
      },
    });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao guardar." };
  }
  revalidatePath("/planeamento");
  return { ok: true };
}

export async function eliminarRecorrente(id: string): Promise<ActionResult> {
  try {
    await prisma.treinoRecorrente.delete({ where: { id } });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao eliminar." };
  }
  revalidatePath("/planeamento");
  return { ok: true };
}

/**
 * Gera Sessao reais a partir do horário-base, para [inicio, fim).
 * Não duplica (salta dias que já tenham um treino com o mesmo nome), exceto force.
 */
export async function gerarDoHorario(
  inicio: string,
  fim: string,
  force = false,
): Promise<ActionResult> {
  if (!RE.test(inicio) || !RE.test(fim) || inicio >= fim)
    return { ok: false, error: "Intervalo inválido." };
  const criadorId = await criadorIdPadrao();
  if (!criadorId) return { ok: false, error: "Sem utilizador." };

  const recorrentes = await prisma.treinoRecorrente.findMany({
    include: { template: { select: { blocosJson: true } } },
  });
  if (recorrentes.length === 0)
    return { ok: false, error: "Define primeiro o horário semanal." };

  // Sessões já existentes no intervalo (para não duplicar).
  const existentes = await prisma.sessao.findMany({
    where: { data: { gte: fromDateStr(inicio), lt: fromDateStr(fim) } },
    select: { data: true, nomeSessao: true },
  });
  const ocupado = new Set(
    existentes.map((s) => `${toDateStr(s.data)}|${s.nomeSessao ?? ""}`),
  );

  const porDia: Record<number, typeof recorrentes> = {};
  for (const r of recorrentes) (porDia[r.diaSemana] ??= []).push(r);

  const aCriar: {
    data: Date;
    nomeSessao: string;
    horaInicio: string | null;
    duracaoMin: number | null;
    criadorId: string;
    atletasIds: never;
    blocos: never;
  }[] = [];

  let d = inicio;
  let guarda = 0;
  while (d < fim && guarda++ < 800) {
    const lista = porDia[diaSemanaIndex(d)] ?? [];
    for (const r of lista) {
      const chave = `${d}|${r.nome}`;
      if (!force && ocupado.has(chave)) continue;
      ocupado.add(chave);
      // blocosJson do template é o wrapper {nomeSessao, horaInicio, ...,
      // momentos}; nos blocos da sessão só entram os momentos (como no
      // aplicarTemplate).
      const tpl = (r.template?.blocosJson ?? null) as {
        momentos?: unknown;
      } | null;
      aCriar.push({
        data: fromDateStr(d),
        nomeSessao: r.nome,
        horaInicio: r.horaInicio,
        duracaoMin: r.duracaoMin,
        criadorId,
        atletasIds: (r.atletasIds ?? []) as never,
        blocos: ((tpl?.momentos ?? []) as unknown) as never,
      });
    }
    d = adicionarDias(d, 1);
  }

  if (aCriar.length === 0)
    return { ok: true, criadas: 0, error: "Nada a gerar (já estava tudo criado)." };

  try {
    const criadas = await prisma.sessao.createManyAndReturn({
      data: aCriar,
      select: { id: true },
    });
    revalidatePath("/planeamento");
    return {
      ok: true,
      criadas: aCriar.length,
      undo: { criou: criadas.map((c) => c.id) },
    };
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao gerar os treinos." };
  }
}

// ===========================================================================
// Catálogos para o editor de grupos (diálogo criar/editar sessão)
// ===========================================================================

export type CatalogosPlaneamento = {
  saltos: { id: string; codigoFIG: string; nome: string; dd: number }[];
  passagens: { id: string; nome: string; saltos: string[] }[];
  medicoes: { id: string; nome: string; saltos: string[] }[];
  exercicios: {
    id: string;
    nome: string;
    categoria: string | null;
    series: number | null;
    reps: string | null;
    peso: string | null;
  }[];
  blocos: { id: string; nome: string; tipo: string; itens: unknown }[];
};

// Carregados on-demand na primeira abertura do diálogo — antes vinham com a
// página em cada navegação de semana/dia, mesmo sem abrir nenhum diálogo.
export async function carregarCatalogos(): Promise<CatalogosPlaneamento> {
  const [saltos, passagensRaw, medicoesRaw, exercicios, blocos] =
    await Promise.all([
      prisma.salto.findMany({
        orderBy: [{ dd: "asc" }, { nome: "asc" }],
        select: { id: true, codigoFIG: true, nome: true, dd: true },
      }),
      prisma.passagem.findMany({
        where: { tipo: { not: "MEDICAO" } },
        orderBy: { nome: "asc" },
        select: {
          id: true,
          nome: true,
          saltos: {
            orderBy: { ordem: "asc" },
            select: { salto: { select: { codigoFIG: true } } },
          },
        },
      }),
      prisma.passagem.findMany({
        where: { tipo: "MEDICAO" },
        orderBy: { nome: "asc" },
        select: {
          id: true,
          nome: true,
          saltos: {
            orderBy: { ordem: "asc" },
            select: { salto: { select: { codigoFIG: true } } },
          },
        },
      }),
      prisma.exercicio.findMany({
        orderBy: { nome: "asc" },
        select: {
          id: true,
          nome: true,
          categoria: true,
          series: true,
          reps: true,
          peso: true,
        },
      }),
      prisma.plano.findMany({
        orderBy: { nome: "asc" },
        select: { id: true, nome: true, tipo: true, itens: true },
      }),
    ]);
  const mapPass = (
    ps: { id: string; nome: string; saltos: { salto: { codigoFIG: string } }[] }[],
  ) =>
    ps.map((p) => ({
      id: p.id,
      nome: p.nome,
      saltos: p.saltos.map((s) => s.salto.codigoFIG),
    }));
  return {
    saltos,
    passagens: mapPass(passagensRaw),
    medicoes: mapPass(medicoesRaw),
    exercicios,
    blocos,
  };
}
