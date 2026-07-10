// Tipos e helpers do plano de treino por grupos.
// SEM "use client" — usado tanto no servidor (pages) como no cliente (editor).

export type FormatoPlan = "SERIE" | "PARTE_SERIE" | "PASSAGEM" | "MEDICAO";
export type PassagemPlan = {
  id: string;
  formato: FormatoPlan;
  nome: string;
  slot?: number; // SERIE / PARTE_SERIE (F1..F4)
  parteInicio?: number; // PARTE_SERIE
  parteFim?: number; // PARTE_SERIE
  passagemId?: string; // PASSAGEM / MEDICAO (catálogo)
  saltoIds?: string[]; // legado (passagens inline antigas)
  vezes: number; // repetições dentro da passagem
  nPassagens: number; // nº de passagens (voos) separadas
};
export type IndividualGrupo = {
  atletaId: string;
  passagens: PassagemPlan[]; // passagens próprias (acrescentadas)
  removidos: string[]; // ids de trampolimTodos retirados a este atleta
};
// Exercício de aquecimento / prep. física / alongamentos.
// Cada série (set) tem reps e peso (kg) — estilo app de ginásio.
export type SerieSet = { reps: number | null; peso: number | null };
export type ExercicioPlan = {
  id: string;
  exercicioId?: string | null; // ref ao catálogo (se veio de lá)
  nome: string;
  sets: SerieSet[];
};
export type Grupo = {
  id: string;
  nome: string;
  atletaIds: string[];
  aquecimento: ExercicioPlan[];
  trampolimTodos: PassagemPlan[]; // "para todos" do grupo
  individuais: IndividualGrupo[]; // passagens próprias de cada atleta
  prepFisica: ExercicioPlan[];
  alongamentos: ExercicioPlan[];
  ordemBlocos: string[]; // ordem de AQUECIMENTO/TRAMPOLIM/PREP_FISICA/ALONGAMENTO
};

export const BLOCOS_DEFAULT = [
  "AQUECIMENTO",
  "TRAMPOLIM",
  "PREP_FISICA",
  "ALONGAMENTO",
];
function ordemValida(v: unknown): string[] {
  const arr = Array.isArray(v) ? (v as string[]) : [];
  const limpa = arr.filter((x) => BLOCOS_DEFAULT.includes(x));
  for (const b of BLOCOS_DEFAULT) if (!limpa.includes(b)) limpa.push(b);
  return limpa;
}

export const SLOTS = [1, 2, 3, 4];

let _seq = 0;
export function novoId(prefix: string) {
  _seq += 1;
  const rnd =
    typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}_${_seq}_${rnd}`;
}

export function grupoDefault(atletaIds: string[]): Grupo {
  return {
    id: novoId("g"),
    nome: "Grupo 1",
    atletaIds: [...atletaIds],
    aquecimento: [],
    trampolimTodos: [],
    individuais: [],
    prepFisica: [],
    alongamentos: [],
    ordemBlocos: [...BLOCOS_DEFAULT],
  };
}

// Converte um exercício (formato novo com sets, ou antigo series/reps/peso).
function migraExercicio(e: Record<string, unknown>): ExercicioPlan {
  let sets: SerieSet[];
  if (Array.isArray(e.sets)) {
    sets = (e.sets as SerieSet[]).map((s) => ({
      reps: s.reps ?? null,
      peso: s.peso ?? null,
    }));
  } else {
    const n = Math.max(1, Number(e.series) || 1);
    const reps = e.reps != null ? parseInt(String(e.reps), 10) || null : null;
    const peso = e.peso != null ? parseFloat(String(e.peso)) || null : null;
    sets = Array.from({ length: n }, () => ({ reps, peso }));
  }
  return {
    id: (e.id as string) ?? novoId("e"),
    exercicioId: (e.exercicioId as string) ?? null,
    nome: (e.nome as string) ?? (e.texto as string) ?? "Exercício",
    sets,
  };
}

// Aceita o formato novo (lista) ou antigo (string) de um bloco de exercícios.
function lerExercicios(v: unknown): ExercicioPlan[] {
  if (Array.isArray(v))
    return (v as Record<string, unknown>[]).map(migraExercicio);
  if (typeof v === "string" && v.trim())
    return [{ id: novoId("e"), nome: v.trim(), sets: [] }];
  return [];
}

// Normaliza um grupo vindo da BD (tolera formatos antigos).
function normalizarGrupo(g: Partial<Grupo> & { trampolim?: PassagemPlan[] }): Grupo {
  const migra = (ps?: PassagemPlan[]): PassagemPlan[] =>
    (ps ?? []).map((p) => ({
      ...p,
      // formato antigo "SEQUENCIA" passa a "PASSAGEM"
      formato: (p.formato as string) === "SEQUENCIA" ? "PASSAGEM" : p.formato,
      vezes: p.vezes ?? 1,
      nPassagens: p.nPassagens ?? 1,
    }));
  return {
    id: g.id ?? novoId("g"),
    nome: g.nome ?? "Grupo 1",
    atletaIds: g.atletaIds ?? [],
    aquecimento: lerExercicios(g.aquecimento),
    trampolimTodos: migra(g.trampolimTodos ?? g.trampolim),
    individuais: (g.individuais ?? []).map((i) => ({
      atletaId: i.atletaId,
      passagens: migra(i.passagens),
      removidos: i.removidos ?? [],
    })),
    prepFisica: lerExercicios(g.prepFisica),
    alongamentos: lerExercicios(g.alongamentos),
    ordemBlocos: ordemValida(g.ordemBlocos),
  };
}

// Lê os grupos a partir do campo `blocos` (Json). Aceita o formato novo
// ({ grupos: [...] }) e cai para um grupo único nas sessões antigas/vazias.
export function lerGrupos(blocos: unknown, atletaIds: string[]): Grupo[] {
  if (
    blocos &&
    typeof blocos === "object" &&
    !Array.isArray(blocos) &&
    Array.isArray((blocos as { grupos?: unknown }).grupos)
  ) {
    const gs = (blocos as { grupos: (Partial<Grupo> & { trampolim?: PassagemPlan[] })[] })
      .grupos;
    if (gs.length > 0) return gs.map(normalizarGrupo);
  }
  return [grupoDefault(atletaIds)];
}

// Passagens efetivas de um atleta = "para todos" do grupo (menos as retiradas
// a este atleta) + as próprias.
export function passagensDoAtleta(g: Grupo, atletaId: string): PassagemPlan[] {
  const ind = g.individuais.find((i) => i.atletaId === atletaId);
  const removidos = new Set(ind?.removidos ?? []);
  const todos = g.trampolimTodos.filter((p) => !removidos.has(p.id));
  return [...todos, ...(ind?.passagens ?? [])];
}

export function rotuloPassagem(p: PassagemPlan): string {
  if (p.formato === "SERIE") return `F${p.slot ?? 1}`;
  if (p.formato === "PARTE_SERIE")
    return `F${p.slot ?? 1} (${p.parteInicio ?? 1}–${p.parteFim ?? "?"})`;
  return p.nome || "(passagem)";
}
