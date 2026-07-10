"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";

export type ActionResult = { ok: boolean; error?: string };

const TIPOS = [
  "DRILL",
  "EDUCATIVO",
  "EXERCICIO",
  "PROGRESSAO",
  "SALTO_COMPLETO",
] as const;

const etapaSchema = z.object({
  titulo: z.string().trim().min(1, "Título obrigatório").max(160),
  tipo: z.enum(TIPOS),
  descricao: z.string().trim().max(2000).nullable().optional(),
  obrigatorio: z.boolean().default(false),
});

// Notas gerais de aprendizagem/ensino do salto.
export async function guardarNotasSalto(
  saltoId: string,
  notas: string | null,
): Promise<ActionResult> {
  try {
    await prisma.salto.update({
      where: { id: saltoId },
      data: { notasAprendizagem: notas?.trim() || null },
    });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao guardar notas." };
  }
  revalidatePath("/aprendizagem");
  return { ok: true };
}

export async function criarEtapa(
  saltoId: string,
  data: unknown,
): Promise<ActionResult> {
  const p = etapaSchema.safeParse(data);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message };
  try {
    const max = await prisma.etapaAprendizagem.aggregate({
      where: { saltoId },
      _max: { secao: true },
    });
    await prisma.etapaAprendizagem.create({
      data: {
        saltoId,
        secao: (max._max.secao ?? -1) + 1,
        ramo: 0,
        ordem: 0,
        titulo: p.data.titulo,
        tipo: p.data.tipo,
        descricao: p.data.descricao?.trim() || null,
        obrigatorio: p.data.obrigatorio,
      },
    });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao criar passo." };
  }
  revalidatePath("/aprendizagem");
  return { ok: true };
}

// Insere uma nova secção numa posição: desloca as secções >= posicao e cria
// a nova etapa nesse lugar.
export async function inserirEtapa(
  saltoId: string,
  posicao: number,
): Promise<ActionResult> {
  try {
    await prisma.etapaAprendizagem.updateMany({
      where: { saltoId, secao: { gte: posicao } },
      data: { secao: { increment: 1 } },
    });
    await prisma.etapaAprendizagem.create({
      data: {
        saltoId,
        secao: posicao,
        ramo: 0,
        ordem: 0,
        titulo: "Nova etapa",
        tipo: "PROGRESSAO",
        obrigatorio: true,
      },
    });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao inserir etapa." };
  }
  revalidatePath("/aprendizagem");
  return { ok: true };
}

// Estende um ramo: nova etapa no fim do mesmo (secao, ramo).
export async function criarEtapaNoRamo(
  saltoId: string,
  secao: number,
  ramo: number,
): Promise<ActionResult> {
  try {
    const max = await prisma.etapaAprendizagem.aggregate({
      where: { saltoId, secao, ramo },
      _max: { ordem: true },
    });
    await prisma.etapaAprendizagem.create({
      data: {
        saltoId,
        secao,
        ramo,
        ordem: (max._max.ordem ?? -1) + 1,
        titulo: "Nova etapa",
        tipo: "PROGRESSAO",
        obrigatorio: true,
      },
    });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao criar etapa." };
  }
  revalidatePath("/aprendizagem");
  return { ok: true };
}

// Só actualiza os campos presentes — o diálogo de edição não envia tipo nem
// descrição, e não os deve apagar (schema próprio, sem defaults).
const etapaUpdateSchema = z.object({
  titulo: z.string().trim().min(1, "Título obrigatório").max(160).optional(),
  tipo: z.enum(TIPOS).optional(),
  descricao: z.string().trim().max(2000).nullable().optional(),
  obrigatorio: z.boolean().optional(),
});

export async function atualizarEtapa(
  id: string,
  data: unknown,
): Promise<ActionResult> {
  const p = etapaUpdateSchema.safeParse(data);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message };
  const d = p.data;
  try {
    await prisma.etapaAprendizagem.update({
      where: { id },
      data: {
        ...(d.titulo !== undefined ? { titulo: d.titulo } : {}),
        ...(d.tipo !== undefined ? { tipo: d.tipo } : {}),
        ...(d.descricao !== undefined
          ? { descricao: d.descricao?.trim() || null }
          : {}),
        ...(d.obrigatorio !== undefined ? { obrigatorio: d.obrigatorio } : {}),
      },
    });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao guardar passo." };
  }
  revalidatePath("/aprendizagem");
  return { ok: true };
}

export async function eliminarEtapa(id: string): Promise<ActionResult> {
  try {
    const etapa = await prisma.etapaAprendizagem.findUnique({
      where: { id },
      select: { titulo: true },
    });
    if (!etapa) return { ok: false, error: "Passo não encontrado." };
    await prisma.$transaction([
      // Os passos já copiados para atletas ficam com o título gravado
      // (snapshot) — sem isto ficariam órfãos e sem nome no fluxograma.
      prisma.passoAtleta.updateMany({
        where: { etapaId: id, tituloCustom: null },
        data: { tituloCustom: etapa.titulo },
      }),
      prisma.etapaAprendizagem.delete({ where: { id } }),
    ]);
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao eliminar passo." };
  }
  revalidatePath("/aprendizagem");
  return { ok: true };
}

// Reordenar passos: recebe a lista de ids na ordem pretendida.
export async function reordenarEtapas(
  saltoId: string,
  ids: string[],
): Promise<ActionResult> {
  try {
    await prisma.$transaction(
      ids.map((id, i) =>
        prisma.etapaAprendizagem.update({
          where: { id },
          data: { ordem: i },
        }),
      ),
    );
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao reordenar." };
  }
  revalidatePath("/aprendizagem");
  return { ok: true };
}

// Elimina todo o fluxo de aprendizagem de um salto (etapas + blocos em cascata).
export async function eliminarFluxoSalto(
  saltoId: string,
): Promise<ActionResult> {
  try {
    const etapas = await prisma.etapaAprendizagem.findMany({
      where: { saltoId },
      select: { id: true, titulo: true },
    });
    await prisma.$transaction([
      // Snapshot dos títulos nos passos dos atletas (como no eliminarEtapa).
      ...etapas.map((e) =>
        prisma.passoAtleta.updateMany({
          where: { etapaId: e.id, tituloCustom: null },
          data: { tituloCustom: e.titulo },
        }),
      ),
      prisma.etapaAprendizagem.deleteMany({ where: { saltoId } }),
    ]);
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao eliminar fluxo." };
  }
  revalidatePath("/aprendizagem");
  return { ok: true };
}

// Cria um ramo alternativo na mesma secção (bifurcação): novo ramo.
export async function criarBifurcacao(
  saltoId: string,
  secao: number,
): Promise<ActionResult> {
  try {
    const max = await prisma.etapaAprendizagem.aggregate({
      where: { saltoId, secao },
      _max: { ramo: true },
    });
    await prisma.etapaAprendizagem.create({
      data: {
        saltoId,
        secao,
        ramo: (max._max.ramo ?? -1) + 1,
        ordem: 0,
        titulo: "Alternativa",
        tipo: "PROGRESSAO",
        obrigatorio: true,
      },
    });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao criar bifurcação." };
  }
  revalidatePath("/aprendizagem");
  return { ok: true };
}

// Reordena os níveis (slots) do fluxo: recebe a lista de ordens na nova
// sequência; reescreve a ordem de todas as etapas de cada slot.
export async function reordenarNiveis(
  saltoId: string,
  ordens: number[],
): Promise<ActionResult> {
  try {
    await prisma.$transaction(
      ordens.flatMap((ordemAntiga, i) => [
        prisma.etapaAprendizagem.updateMany({
          where: { saltoId, ordem: ordemAntiga },
          data: { ordem: 1000 + i },
        }),
      ]),
    );
    // normaliza para 0..n
    await prisma.$transaction(
      ordens.map((_, i) =>
        prisma.etapaAprendizagem.updateMany({
          where: { saltoId, ordem: 1000 + i },
          data: { ordem: i },
        }),
      ),
    );
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao reordenar." };
  }
  revalidatePath("/aprendizagem");
  return { ok: true };
}

// --- Grafo de etapas (nós + ligações) -----------------------------------

export async function criarEtapaGrafo(
  saltoId: string,
  titulo: string,
  posX: number,
  posY: number,
): Promise<{ ok: boolean; id?: string; error?: string }> {
  const t = (titulo ?? "").trim() || "Nova etapa";
  try {
    const max = await prisma.etapaAprendizagem.aggregate({
      where: { saltoId },
      _max: { ordem: true },
    });
    const e = await prisma.etapaAprendizagem.create({
      data: {
        saltoId,
        ordem: (max._max.ordem ?? -1) + 1,
        titulo: t.slice(0, 160),
        tipo: "PROGRESSAO",
        obrigatorio: true,
        posX,
        posY,
      },
      select: { id: true },
    });
    revalidatePath("/aprendizagem");
    return { ok: true, id: e.id };
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao criar etapa." };
  }
}

export async function guardarPosicaoEtapa(
  id: string,
  posX: number,
  posY: number,
): Promise<ActionResult> {
  try {
    await prisma.etapaAprendizagem.update({
      where: { id },
      data: { posX, posY },
    });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao guardar posição." };
  }
  return { ok: true };
}

export async function criarLigacao(
  saltoId: string,
  deId: string,
  paraId: string,
): Promise<ActionResult> {
  if (deId === paraId) return { ok: false, error: "Ligação inválida." };
  try {
    // Evita ciclos: só liga se paraId não for ancestral de deId.
    const ligacoes = await prisma.etapaLigacao.findMany({
      where: { saltoId },
      select: { deId: true, paraId: true },
    });
    const adj = new Map<string, string[]>();
    for (const l of ligacoes) {
      if (!adj.has(l.deId)) adj.set(l.deId, []);
      adj.get(l.deId)!.push(l.paraId);
    }
    // procura caminho de paraId -> deId (criaria ciclo)
    const visto = new Set<string>();
    const stack = [paraId];
    while (stack.length) {
      const n = stack.pop()!;
      if (n === deId) return { ok: false, error: "Criaria um ciclo." };
      if (visto.has(n)) continue;
      visto.add(n);
      for (const m of adj.get(n) ?? []) stack.push(m);
    }
    await prisma.etapaLigacao.upsert({
      where: { deId_paraId: { deId, paraId } },
      create: { saltoId, deId, paraId },
      update: {},
    });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao ligar etapas." };
  }
  revalidatePath("/aprendizagem");
  return { ok: true };
}

export async function eliminarLigacao(
  deId: string,
  paraId: string,
): Promise<ActionResult> {
  try {
    await prisma.etapaLigacao.deleteMany({ where: { deId, paraId } });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao remover ligação." };
  }
  revalidatePath("/aprendizagem");
  return { ok: true };
}

// --- Blocos (caixinhas) de uma etapa ------------------------------------

const CATEGORIAS = ["PROGRESSAO", "DRILL", "REQUISITO", "FISICO"] as const;

const blocoSchema = z.object({
  categoria: z.enum(CATEGORIAS),
  nome: z.string().trim().min(1, "Nome obrigatório").max(160),
  descricao: z.string().trim().max(2000).nullable().optional(),
  criterio: z.string().trim().max(2000).nullable().optional(),
  obrigatorio: z.boolean().default(true),
  viaGrupo: z.coerce.number().int().nullable().optional(),
});

export async function criarBlocoEtapa(
  etapaId: string,
  data: unknown,
): Promise<ActionResult> {
  const p = blocoSchema.safeParse(data);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message };
  try {
    const max = await prisma.blocoEtapa.aggregate({
      where: { etapaId },
      _max: { ordem: true },
    });
    await prisma.blocoEtapa.create({
      data: {
        etapaId,
        ordem: (max._max.ordem ?? -1) + 1,
        categoria: p.data.categoria,
        nome: p.data.nome,
        descricao: p.data.descricao?.trim() || null,
        criterio: p.data.criterio?.trim() || null,
        obrigatorio: p.data.obrigatorio,
        viaGrupo: p.data.viaGrupo ?? null,
      },
    });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao criar bloco." };
  }
  revalidatePath("/aprendizagem");
  return { ok: true };
}

export async function atualizarBlocoEtapa(
  id: string,
  data: unknown,
): Promise<ActionResult> {
  const p = blocoSchema.partial().safeParse(data);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message };
  const d = p.data;
  try {
    await prisma.blocoEtapa.update({
      where: { id },
      data: {
        ...(d.categoria !== undefined ? { categoria: d.categoria } : {}),
        ...(d.nome !== undefined ? { nome: d.nome } : {}),
        ...(d.descricao !== undefined
          ? { descricao: d.descricao?.trim() || null }
          : {}),
        ...(d.criterio !== undefined
          ? { criterio: d.criterio?.trim() || null }
          : {}),
        ...(d.obrigatorio !== undefined ? { obrigatorio: d.obrigatorio } : {}),
        ...(d.viaGrupo !== undefined ? { viaGrupo: d.viaGrupo ?? null } : {}),
      },
    });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao guardar bloco." };
  }
  revalidatePath("/aprendizagem");
  return { ok: true };
}

export async function eliminarBlocoEtapa(id: string): Promise<ActionResult> {
  try {
    await prisma.blocoEtapa.delete({ where: { id } });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao eliminar bloco." };
  }
  revalidatePath("/aprendizagem");
  return { ok: true };
}
