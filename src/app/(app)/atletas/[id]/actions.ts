"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { recalcularAtleta } from "@/lib/progressao";
import { fromDateStr, epocaAtual } from "@/lib/semana";

export type ActionResult = { ok: boolean; error?: string };

async function userPadraoId(): Promise<string | null> {
  const u =
    (await prisma.user.findFirst({ where: { role: "ADMIN" } })) ??
    (await prisma.user.findFirst());
  return u?.id ?? null;
}

// --- Requisitos (checklist) ---------------------------------------------

export async function marcarRequisito(
  atletaId: string,
  requisitoId: string,
): Promise<ActionResult> {
  const marcadoPorId = await userPadraoId();
  if (!marcadoPorId) return { ok: false, error: "Sem utilizador para marcar." };
  try {
    await prisma.marcacaoRequisito.upsert({
      where: { atletaId_requisitoId: { atletaId, requisitoId } },
      create: { atletaId, requisitoId, marcadoPorId },
      update: { marcadoPorId, cumpridoEm: new Date() },
    });
    await recalcularAtleta(atletaId);
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao marcar." };
  }
  revalidatePath(`/atletas/${atletaId}`);
  return { ok: true };
}

export async function desmarcarRequisito(
  atletaId: string,
  requisitoId: string,
): Promise<ActionResult> {
  try {
    await prisma.marcacaoRequisito.deleteMany({
      where: { atletaId, requisitoId },
    });
    await recalcularAtleta(atletaId);
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao desmarcar." };
  }
  revalidatePath(`/atletas/${atletaId}`);
  return { ok: true };
}

// --- Aprendizagem de saltos ---------------------------------------------

const aprendSchema = z.object({
  saltoId: z.string().min(1, "Escolhe um salto"),
  estado: z.enum(["A_INICIAR", "EM_CONSOLIDACAO", "PRONTO", "REVISITAR"]),
  notas: z.string().trim().max(500).nullable().optional(),
});

export async function criarAprendizagem(
  atletaId: string,
  data: unknown,
): Promise<ActionResult> {
  const p = aprendSchema.safeParse(data);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message };
  try {
    await prisma.saltoAprendizagem.create({
      data: {
        atletaId,
        saltoId: p.data.saltoId,
        estado: p.data.estado,
        notas: p.data.notas || null,
        dataDominio: p.data.estado === "PRONTO" ? new Date() : null,
      },
    });
  } catch (e) {
    console.error(e);
    const msg = e instanceof Error ? e.message : String(e);
    if (msg.toLowerCase().includes("unique"))
      return {
        ok: false,
        error: "Este salto já está na aprendizagem do atleta.",
      };
    return { ok: false, error: "Erro ao guardar." };
  }
  revalidatePath(`/atletas/${atletaId}`);
  return { ok: true };
}

// Árvore de saltos do atleta: desbloquear (dominado) / bloquear um salto.
export async function definirDesbloqueioArvore(
  atletaId: string,
  saltoId: string,
  desbloquear: boolean,
): Promise<ActionResult> {
  try {
    if (desbloquear) {
      await prisma.saltoAprendizagem.upsert({
        where: { atletaId_saltoId: { atletaId, saltoId } },
        create: { atletaId, saltoId, estado: "PRONTO", dataDominio: new Date() },
        update: { estado: "PRONTO", dataDominio: new Date() },
      });
    } else {
      // Bloquear só desfaz a marca manual PRONTO — os estados pedagógicos da
      // tab Aprendizagem (EM_CONSOLIDACAO/REVISITAR/...) ficam intactos.
      // Volta a "em consolidação" (não sabemos o estado anterior; A_INICIAR
      // apagaria progresso a mais).
      await prisma.saltoAprendizagem.updateMany({
        where: { atletaId, saltoId, estado: "PRONTO" },
        data: { estado: "EM_CONSOLIDACAO", dataDominio: null },
      });
    }
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao atualizar o salto." };
  }
  revalidatePath(`/atletas/${atletaId}`);
  return { ok: true };
}

export async function atualizarAprendizagem(
  atletaId: string,
  id: string,
  data: unknown,
): Promise<ActionResult> {
  const p = aprendSchema.safeParse(data);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message };
  try {
    await prisma.saltoAprendizagem.update({
      where: { id },
      data: {
        saltoId: p.data.saltoId,
        estado: p.data.estado,
        notas: p.data.notas || null,
        dataDominio: p.data.estado === "PRONTO" ? new Date() : null,
      },
    });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao guardar." };
  }
  revalidatePath(`/atletas/${atletaId}`);
  return { ok: true };
}

export async function eliminarAprendizagem(
  atletaId: string,
  id: string,
): Promise<ActionResult> {
  try {
    await prisma.saltoAprendizagem.delete({ where: { id } });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao eliminar." };
  }
  revalidatePath(`/atletas/${atletaId}`);
  return { ok: true };
}

// --- Progresso por bloco (novo modelo de aprendizagem) -------------------

// Marca/desmarca um bloco como concluído para o atleta.
export async function definirProgressoBloco(
  atletaId: string,
  blocoId: string,
  concluido: boolean,
): Promise<ActionResult> {
  try {
    if (!concluido) {
      await prisma.progressoBloco.deleteMany({ where: { atletaId, blocoId } });
    } else {
      const existente = await prisma.progressoBloco.findFirst({
        where: { atletaId, blocoId },
        select: { id: true },
      });
      if (existente) {
        await prisma.progressoBloco.update({
          where: { id: existente.id },
          data: { concluido: true, data: new Date() },
        });
      } else {
        await prisma.progressoBloco.create({
          data: { atletaId, blocoId, concluido: true, data: new Date() },
        });
      }
    }
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao guardar progresso." };
  }
  revalidatePath(`/atletas/${atletaId}`);
  return { ok: true };
}

// --- Passos do fluxograma de aprendizagem (PassoAtleta) ------------------

const passoSchema = z.object({
  estado: z.enum(["A_TREINAR", "DOMINADO", "REVISITAR"]).default("A_TREINAR"),
  notas: z.string().trim().max(1000).nullable().optional(),
});
const criarPassoSchema = passoSchema.extend({
  etapaId: z.string().nullable().optional(),
  tituloCustom: z.string().trim().max(160).nullable().optional(),
});

export async function criarPasso(
  atletaId: string,
  aprendizagemId: string,
  data: unknown,
): Promise<ActionResult> {
  const p = criarPassoSchema.safeParse(data);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message };
  const { etapaId, tituloCustom, estado, notas } = p.data;
  if (!etapaId && !tituloCustom?.trim())
    return { ok: false, error: "Escolhe um passo ou escreve um título." };
  try {
    const max = await prisma.passoAtleta.aggregate({
      where: { aprendizagemId },
      _max: { ordem: true },
    });
    await prisma.passoAtleta.create({
      data: {
        aprendizagemId,
        etapaId: etapaId || null,
        tituloCustom: etapaId ? null : tituloCustom?.trim() || null,
        ordem: (max._max.ordem ?? -1) + 1,
        estado,
        notas: notas?.trim() || null,
        data: estado === "DOMINADO" ? new Date() : null,
      },
    });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao adicionar passo." };
  }
  revalidatePath(`/atletas/${atletaId}`);
  return { ok: true };
}

export async function atualizarPasso(
  atletaId: string,
  passoId: string,
  data: unknown,
): Promise<ActionResult> {
  const p = passoSchema.safeParse(data);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message };
  try {
    await prisma.passoAtleta.update({
      where: { id: passoId },
      data: {
        estado: p.data.estado,
        notas: p.data.notas?.trim() || null,
        data: p.data.estado === "DOMINADO" ? new Date() : null,
      },
    });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao guardar passo." };
  }
  revalidatePath(`/atletas/${atletaId}`);
  return { ok: true };
}

// Define (cria/atualiza/remove) o progresso de um passo do MOLDE para o atleta.
// estado null/"" => "por fazer" (remove a linha de progresso).
export async function definirPassoEtapa(
  atletaId: string,
  aprendizagemId: string,
  etapaId: string,
  estado: string | null,
  notas: string | null,
): Promise<ActionResult> {
  const valido =
    estado === null || ["A_TREINAR", "DOMINADO", "REVISITAR"].includes(estado);
  if (!valido) return { ok: false, error: "Estado inválido." };
  try {
    const existente = await prisma.passoAtleta.findFirst({
      where: { aprendizagemId, etapaId },
      select: { id: true },
    });
    if (!estado) {
      if (existente)
        await prisma.passoAtleta.delete({ where: { id: existente.id } });
    } else if (existente) {
      await prisma.passoAtleta.update({
        where: { id: existente.id },
        data: {
          estado: estado as never,
          notas: notas?.trim() || null,
          data: estado === "DOMINADO" ? new Date() : null,
        },
      });
    } else {
      await prisma.passoAtleta.create({
        data: {
          aprendizagemId,
          etapaId,
          estado: estado as never,
          notas: notas?.trim() || null,
          data: estado === "DOMINADO" ? new Date() : null,
        },
      });
    }
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao guardar passo." };
  }
  revalidatePath(`/atletas/${atletaId}`);
  return { ok: true };
}

export async function eliminarPasso(
  atletaId: string,
  passoId: string,
): Promise<ActionResult> {
  try {
    await prisma.passoAtleta.delete({ where: { id: passoId } });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao eliminar passo." };
  }
  revalidatePath(`/atletas/${atletaId}`);
  return { ok: true };
}

// --- Objetivos -----------------------------------------------------------

const objetivoSchema = z.object({
  epoca: z.string().trim().min(1, "Época obrigatória").max(20),
  descricao: z.string().trim().min(1, "Descrição obrigatória").max(500),
  prazo: z.string().nullable().optional(),
});

export async function criarObjetivo(
  atletaId: string,
  data: unknown,
): Promise<ActionResult> {
  const p = objetivoSchema.safeParse(data);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message };
  try {
    await prisma.objetivo.create({
      data: {
        atletaId,
        epoca: p.data.epoca,
        descricao: p.data.descricao,
        prazo: p.data.prazo ? new Date(p.data.prazo) : null,
      },
    });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao guardar." };
  }
  revalidatePath(`/atletas/${atletaId}`);
  return { ok: true };
}

export async function toggleObjetivo(
  atletaId: string,
  id: string,
  cumprido: boolean,
): Promise<ActionResult> {
  try {
    await prisma.objetivo.update({ where: { id }, data: { cumprido } });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro." };
  }
  revalidatePath(`/atletas/${atletaId}`);
  return { ok: true };
}

export async function eliminarObjetivo(
  atletaId: string,
  id: string,
): Promise<ActionResult> {
  try {
    await prisma.objetivo.delete({ where: { id } });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao eliminar." };
  }
  revalidatePath(`/atletas/${atletaId}`);
  return { ok: true };
}

// --- Problemas técnicos --------------------------------------------------

const problemaSchema = z.object({
  descricao: z.string().trim().min(1, "Descrição obrigatória").max(500),
  prioridade: z.coerce.number().int().min(1).max(3),
});

export async function criarProblema(
  atletaId: string,
  data: unknown,
): Promise<ActionResult> {
  const p = problemaSchema.safeParse(data);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message };
  try {
    await prisma.problemaTecnico.create({
      data: {
        atletaId,
        descricao: p.data.descricao,
        prioridade: p.data.prioridade,
      },
    });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao guardar." };
  }
  revalidatePath(`/atletas/${atletaId}`);
  return { ok: true };
}

export async function toggleProblema(
  atletaId: string,
  id: string,
  resolvido: boolean,
): Promise<ActionResult> {
  try {
    await prisma.problemaTecnico.update({
      where: { id },
      data: { resolvido, dataResolucao: resolvido ? new Date() : null },
    });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro." };
  }
  revalidatePath(`/atletas/${atletaId}`);
  return { ok: true };
}

export async function eliminarProblema(
  atletaId: string,
  id: string,
): Promise<ActionResult> {
  try {
    await prisma.problemaTecnico.delete({ where: { id } });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao eliminar." };
  }
  revalidatePath(`/atletas/${atletaId}`);
  return { ok: true };
}

// --- Notas ---------------------------------------------------------------

export async function criarNota(
  atletaId: string,
  texto: string,
): Promise<ActionResult> {
  const t = texto.trim();
  if (!t) return { ok: false, error: "Nota vazia." };
  const autorId = await userPadraoId();
  if (!autorId) return { ok: false, error: "Sem utilizador." };
  try {
    await prisma.notaAtleta.create({
      data: { atletaId, texto: t.slice(0, 2000), autorId },
    });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao guardar." };
  }
  revalidatePath(`/atletas/${atletaId}`);
  return { ok: true };
}

export async function eliminarNota(
  atletaId: string,
  id: string,
): Promise<ActionResult> {
  try {
    await prisma.notaAtleta.delete({ where: { id } });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao eliminar." };
  }
  revalidatePath(`/atletas/${atletaId}`);
  return { ok: true };
}

// --- Séries de competição do atleta (F1..F4) ----------------------------

export async function definirSlotSerie(
  atletaId: string,
  slot: number,
  serieId: string | null,
): Promise<ActionResult> {
  if (!Number.isInteger(slot) || slot < 1 || slot > 4)
    return { ok: false, error: "Slot inválido (F1–F4)." };
  try {
    if (!serieId) {
      await prisma.atletaSerie.deleteMany({ where: { atletaId, slot } });
    } else {
      await prisma.atletaSerie.upsert({
        where: { atletaId_slot: { atletaId, slot } },
        create: { atletaId, slot, serieId },
        update: { serieId },
      });
    }
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao definir série." };
  }
  revalidatePath(`/atletas/${atletaId}`);
  return { ok: true };
}

// --- Série própria do atleta num slot (construtor) ----------------------

const serieAtletaSchema = z.object({
  nome: z.string().trim().max(80).optional(),
  saltoIds: z.array(z.string().min(1)).min(1, "Escolhe pelo menos um salto."),
});

export async function guardarSerieDoAtleta(
  atletaId: string,
  slot: number,
  data: unknown,
): Promise<ActionResult> {
  if (!Number.isInteger(slot) || slot < 1 || slot > 4)
    return { ok: false, error: "Slot inválido (F1–F4)." };
  const p = serieAtletaSchema.safeParse(data);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message };
  const { saltoIds } = p.data;
  const nome = p.data.nome?.trim() || `F${slot}`;
  try {
    const saltos = await prisma.salto.findMany({
      where: { id: { in: saltoIds } },
      select: { id: true, dd: true },
    });
    const ddMap = new Map(saltos.map((s) => [s.id, s.dd]));
    if (saltoIds.some((id) => !ddMap.has(id)))
      return { ok: false, error: "Salto inválido." };
    const ddTotal =
      Math.round(
        saltoIds.reduce((s, id) => s + (ddMap.get(id) ?? 0), 0) * 10,
      ) / 10;

    const existente = await prisma.atletaSerie.findUnique({
      where: { atletaId_slot: { atletaId, slot } },
      include: { serie: { select: { id: true, atletaId: true } } },
    });

    if (existente && existente.serie.atletaId === atletaId) {
      // Atualiza a série PRÓPRIA já ligada a este slot (transação: uma falha
      // a meio não pode deixar a série sem saltos)
      const serieId = existente.serieId;
      await prisma.$transaction([
        prisma.saltoSerie.deleteMany({ where: { serieId } }),
        prisma.serie.update({
          where: { id: serieId },
          data: {
            nome,
            ddTotal,
            saltos: {
              create: saltoIds.map((saltoId, ordem) => ({ saltoId, ordem })),
            },
          },
        }),
      ]);
    } else {
      // Cria nova série própria e liga-a ao slot
      const nova = await prisma.serie.create({
        data: {
          nome,
          tipo: "TREINO",
          ddTotal,
          atletaId,
          saltos: {
            create: saltoIds.map((saltoId, ordem) => ({ saltoId, ordem })),
          },
        },
      });
      await prisma.atletaSerie.upsert({
        where: { atletaId_slot: { atletaId, slot } },
        create: { atletaId, slot, serieId: nova.id },
        update: { serieId: nova.id },
      });
    }
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao guardar a série." };
  }
  revalidatePath(`/atletas/${atletaId}`);
  return { ok: true };
}

// --- Eventos do calendário do atleta ------------------------------------

const RE_DATA = /^\d{4}-\d{2}-\d{2}$/;
const eventoSchema = z.object({
  titulo: z.string().trim().min(1, "Título obrigatório").max(160),
  tipo: z.enum(["ESTAGIO", "AVALIACAO", "OUTRO"], { message: "Tipo inválido" }),
  data: z.string().regex(RE_DATA, "Data inválida"),
  dataFim: z.string().regex(RE_DATA).nullable().optional(),
  notas: z.string().trim().max(500).nullable().optional(),
});

export async function criarEvento(
  atletaId: string,
  data: unknown,
): Promise<ActionResult> {
  const p = eventoSchema.safeParse(data);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message };
  try {
    await prisma.evento.create({
      data: {
        atletaId,
        titulo: p.data.titulo,
        tipo: p.data.tipo,
        data: fromDateStr(p.data.data),
        dataFim: p.data.dataFim ? fromDateStr(p.data.dataFim) : null,
        notas: p.data.notas || null,
      },
    });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao guardar evento." };
  }
  revalidatePath(`/atletas/${atletaId}`);
  revalidatePath("/calendario");
  return { ok: true };
}

export async function eliminarEvento(
  atletaId: string,
  id: string,
): Promise<ActionResult> {
  try {
    await prisma.evento.delete({ where: { id } });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao eliminar evento." };
  }
  revalidatePath(`/atletas/${atletaId}`);
  revalidatePath("/calendario");
  return { ok: true };
}

// --- Categoria de competição por época (histórico) ----------------------

const categoriaSchema = z.object({
  epoca: z.string().trim().regex(/^\d{4}\/\d{2}$/, "Época inválida (AAAA/AA)"),
  categoria: z.enum(["BASE", "PRIMEIRA_DIVISAO", "ELITE"]),
});

export async function definirCategoria(
  atletaId: string,
  data: unknown,
): Promise<ActionResult> {
  const p = categoriaSchema.safeParse(data);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message };
  const { epoca, categoria } = p.data;
  try {
    await prisma.categoriaAtleta.upsert({
      where: { atletaId_epoca: { atletaId, epoca } },
      create: { atletaId, epoca, categoria },
      update: { categoria },
    });
    // Se for a época atual, sincroniza a "divisão" atual do atleta (usada em
    // filtros/mínimos/séries).
    if (epoca === epocaAtual())
      await prisma.atleta.update({
        where: { id: atletaId },
        data: { divisao: categoria },
      });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao guardar categoria." };
  }
  revalidatePath(`/atletas/${atletaId}`);
  return { ok: true };
}

export async function eliminarCategoria(
  atletaId: string,
  id: string,
): Promise<ActionResult> {
  try {
    await prisma.categoriaAtleta.delete({ where: { id } });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao eliminar categoria." };
  }
  revalidatePath(`/atletas/${atletaId}`);
  return { ok: true };
}

// ===========================================================================
// Lesão e recuperação
// ===========================================================================
const FASES_PADRAO = [
  "Proteção / Repouso",
  "Mobilidade e controlo da dor",
  "Reforço progressivo",
  "Retorno ao treino",
  "Regresso à competição",
];

const lesaoSchema = z.object({
  tipo: z.string().trim().min(1, "Indica qual a lesão").max(140),
  zona: z.string().trim().max(120).nullable().optional(),
  descricao: z.string().trim().max(2000).nullable().optional(),
  gravidade: z.enum(["LEVE", "MODERADA", "GRAVE"]),
  dataInicio: z.string().min(1, "Data de início obrigatória"),
  semanasPrevistas: z.coerce
    .number()
    .int()
    .min(0)
    .max(260)
    .nullable()
    .optional(),
  notas: z.string().trim().max(2000).nullable().optional(),
});

function previstaDe(dataInicio: Date, semanas: number | null | undefined) {
  return semanas != null
    ? new Date(dataInicio.getTime() + semanas * 7 * 86400000)
    : null;
}

export async function criarLesao(
  atletaId: string,
  data: unknown,
): Promise<ActionResult> {
  const p = lesaoSchema.safeParse(data);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message };
  try {
    const ini = fromDateStr(p.data.dataInicio);
    await prisma.lesao.create({
      data: {
        atletaId,
        tipo: p.data.tipo,
        zona: p.data.zona?.trim() || null,
        descricao: p.data.descricao?.trim() || null,
        gravidade: p.data.gravidade,
        dataInicio: ini,
        semanasPrevistas: p.data.semanasPrevistas ?? null,
        dataPrevista: previstaDe(ini, p.data.semanasPrevistas),
        notas: p.data.notas?.trim() || null,
        fases: {
          create: FASES_PADRAO.map((nome, i) => ({
            ordem: i,
            nome,
            estado: i === 0 ? "EM_CURSO" : "NAO_INICIADA",
          })),
        },
      },
    });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao registar lesão." };
  }
  revalidatePath(`/atletas/${atletaId}`);
  return { ok: true };
}

export async function atualizarLesao(
  atletaId: string,
  lesaoId: string,
  data: unknown,
): Promise<ActionResult> {
  const p = lesaoSchema.safeParse(data);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message };
  try {
    const ini = fromDateStr(p.data.dataInicio);
    await prisma.lesao.update({
      where: { id: lesaoId },
      data: {
        tipo: p.data.tipo,
        zona: p.data.zona?.trim() || null,
        descricao: p.data.descricao?.trim() || null,
        gravidade: p.data.gravidade,
        dataInicio: ini,
        semanasPrevistas: p.data.semanasPrevistas ?? null,
        dataPrevista: previstaDe(ini, p.data.semanasPrevistas),
        notas: p.data.notas?.trim() || null,
      },
    });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao guardar lesão." };
  }
  revalidatePath(`/atletas/${atletaId}`);
  return { ok: true };
}

export async function definirEstadoLesao(
  atletaId: string,
  lesaoId: string,
  recuperado: boolean,
): Promise<ActionResult> {
  try {
    await prisma.$transaction([
      prisma.lesao.update({
        where: { id: lesaoId },
        data: {
          estado: recuperado ? "RECUPERADO" : "ATIVA",
          dataRecuperado: recuperado ? new Date() : null,
        },
      }),
      // Recuperar fecha as fases pendentes — não ficam "em curso" penduradas
      // no histórico. (Reabrir a lesão não as reabre: estado a decidir à mão.)
      ...(recuperado
        ? [
            prisma.faseRecuperacao.updateMany({
              where: { lesaoId, estado: { not: "CONCLUIDA" } },
              data: { estado: "CONCLUIDA" },
            }),
          ]
        : []),
    ]);
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao atualizar lesão." };
  }
  revalidatePath(`/atletas/${atletaId}`);
  return { ok: true };
}

export async function eliminarLesao(
  atletaId: string,
  lesaoId: string,
): Promise<ActionResult> {
  try {
    await prisma.lesao.delete({ where: { id: lesaoId } });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao eliminar lesão." };
  }
  revalidatePath(`/atletas/${atletaId}`);
  return { ok: true };
}

// --- Fases de recuperação ---
export async function definirEstadoFase(
  atletaId: string,
  faseId: string,
  estado: "NAO_INICIADA" | "EM_CURSO" | "CONCLUIDA",
): Promise<ActionResult> {
  try {
    await prisma.faseRecuperacao.update({
      where: { id: faseId },
      data: { estado },
    });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao atualizar fase." };
  }
  revalidatePath(`/atletas/${atletaId}`);
  return { ok: true };
}

export async function criarFase(
  atletaId: string,
  lesaoId: string,
  nome: string,
): Promise<ActionResult> {
  const n = (nome ?? "").trim();
  if (!n) return { ok: false, error: "Indica o nome da fase." };
  try {
    const max = await prisma.faseRecuperacao.aggregate({
      where: { lesaoId },
      _max: { ordem: true },
    });
    await prisma.faseRecuperacao.create({
      data: { lesaoId, ordem: (max._max.ordem ?? -1) + 1, nome: n.slice(0, 120) },
    });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao criar fase." };
  }
  revalidatePath(`/atletas/${atletaId}`);
  return { ok: true };
}

const faseSchema = z.object({
  nome: z.string().trim().min(1).max(120),
  descricao: z.string().trim().max(2000).nullable().optional(),
  criterios: z.string().trim().max(2000).nullable().optional(),
});

export async function atualizarFase(
  atletaId: string,
  faseId: string,
  data: unknown,
): Promise<ActionResult> {
  const p = faseSchema.safeParse(data);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message };
  try {
    await prisma.faseRecuperacao.update({
      where: { id: faseId },
      data: {
        nome: p.data.nome,
        descricao: p.data.descricao?.trim() || null,
        criterios: p.data.criterios?.trim() || null,
      },
    });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao guardar fase." };
  }
  revalidatePath(`/atletas/${atletaId}`);
  return { ok: true };
}

export async function eliminarFase(
  atletaId: string,
  faseId: string,
): Promise<ActionResult> {
  try {
    await prisma.faseRecuperacao.delete({ where: { id: faseId } });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao eliminar fase." };
  }
  revalidatePath(`/atletas/${atletaId}`);
  return { ok: true };
}

// --- Itens dos planos (fisio / preparador) ---
export async function criarItemPlano(
  atletaId: string,
  lesaoId: string,
  responsavel: "FISIO" | "PREPARADOR",
  descricao: string,
): Promise<ActionResult> {
  const d = (descricao ?? "").trim();
  if (!d) return { ok: false, error: "Escreve o item." };
  try {
    const max = await prisma.itemPlano.aggregate({
      where: { lesaoId, responsavel },
      _max: { ordem: true },
    });
    await prisma.itemPlano.create({
      data: {
        lesaoId,
        responsavel,
        ordem: (max._max.ordem ?? -1) + 1,
        descricao: d.slice(0, 500),
      },
    });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao adicionar item." };
  }
  revalidatePath(`/atletas/${atletaId}`);
  return { ok: true };
}

export async function toggleItemPlano(
  atletaId: string,
  itemId: string,
  feito: boolean,
): Promise<ActionResult> {
  try {
    await prisma.itemPlano.update({ where: { id: itemId }, data: { feito } });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao atualizar item." };
  }
  revalidatePath(`/atletas/${atletaId}`);
  return { ok: true };
}

export async function eliminarItemPlano(
  atletaId: string,
  itemId: string,
): Promise<ActionResult> {
  try {
    await prisma.itemPlano.delete({ where: { id: itemId } });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao eliminar item." };
  }
  revalidatePath(`/atletas/${atletaId}`);
  return { ok: true };
}
