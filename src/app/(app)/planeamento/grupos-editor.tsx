"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import {
  Plus,
  X,
  Search,
  Trash2,
  Users,
  RotateCcw,
  Copy,
  GripVertical,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import {
  novoId,
  SLOTS,
  BLOCOS_DEFAULT,
  type PassagemPlan,
  type Grupo,
  type ExercicioPlan,
  type SerieSet,
} from "./grupos";
import {
  criarPassagemRapida,
  criarExercicioRapido,
  criarBloco,
} from "./actions";

type AtletaOpt = { id: string; nome: string };
type SaltoOpt = { id: string; codigoFIG: string; nome: string; dd: number };
export type PassCat = { id: string; nome: string; saltos: string[] };
export type ExercicioCat = {
  id: string;
  nome: string;
  categoria: string | null;
  series: number | null;
  reps: string | null;
  peso: string | null;
};
export type BlocoPreFeito = { id: string; nome: string; tipo: string; itens: unknown };

// Descrição de uma passagem para mostrar (etiqueta + sequência de saltos).
function descreve(
  p: PassagemPlan,
  catMap: Map<string, PassCat>,
): { etiqueta: string; saltos: string[]; serie: boolean } {
  if (p.formato === "SERIE")
    return { etiqueta: `F${p.slot ?? 1} · série do ginasta`, saltos: [], serie: true };
  if (p.formato === "PARTE_SERIE")
    return {
      etiqueta: `F${p.slot ?? 1} · saltos ${p.parteInicio ?? 1}–${p.parteFim ?? "?"}`,
      saltos: [],
      serie: true,
    };
  const cat = p.passagemId ? catMap.get(p.passagemId) : undefined;
  return { etiqueta: p.nome, saltos: cat?.saltos ?? [], serie: false };
}

// Linha de leitura de uma passagem (usada nos cards p/ as "para todos").
function ResumoPassagem({
  p,
  catMap,
}: {
  p: PassagemPlan;
  catMap: Map<string, PassCat>;
}) {
  const d = descreve(p, catMap);
  return (
    <span className="min-w-0 flex-1">
      <span className="text-[13px]">
        {d.etiqueta}
        {p.vezes > 1 && (
          <span className="text-muted-foreground"> (×{p.vezes})</span>
        )}
      </span>
      {!d.serie && d.saltos.length > 0 ? (
        <span className="block truncate font-mono text-[10px] text-muted-foreground">
          {d.saltos.join("  ")}
        </span>
      ) : null}
    </span>
  );
}

export function GruposEditor({
  atletas,
  saltos,
  passagensCatalogo,
  medicoes,
  exercicios,
  blocos,
  grupos,
  onChange,
}: {
  atletas: AtletaOpt[];
  saltos: SaltoOpt[];
  passagensCatalogo: PassCat[];
  medicoes: PassCat[];
  exercicios: ExercicioCat[];
  blocos: BlocoPreFeito[];
  grupos: Grupo[];
  onChange: (g: Grupo[]) => void;
}) {
  const [ativo, setAtivo] = useState<string>(grupos[0]?.id ?? "");
  const grupoAtivo = grupos.find((g) => g.id === ativo) ?? grupos[0];
  const nomeAtleta = useMemo(
    () => new Map(atletas.map((a) => [a.id, a.nome])),
    [atletas],
  );
  // Catálogo de passagens em estado (cresce quando se cria uma nova).
  const [catalogo, setCatalogo] = useState<PassCat[]>(passagensCatalogo);
  const catMap = useMemo(
    () => new Map([...catalogo, ...medicoes].map((c) => [c.id, c])),
    [catalogo, medicoes],
  );
  const [exCatalogo, setExCatalogo] = useState<ExercicioCat[]>(exercicios);
  const [blocosCat, setBlocosCat] = useState<BlocoPreFeito[]>(blocos);
  // Os catálogos chegam on-demand (depois do mount) — sincroniza quando
  // aparecem. Só com conteúdo, para não apagar criações locais entretanto.
  useEffect(() => {
    if (passagensCatalogo.length) setCatalogo(passagensCatalogo);
  }, [passagensCatalogo]);
  useEffect(() => {
    if (exercicios.length) setExCatalogo(exercicios);
  }, [exercicios]);
  useEffect(() => {
    if (blocos.length) setBlocosCat(blocos);
  }, [blocos]);
  const [pending, startTransition] = useTransition();

  // Guardar o conteúdo de um bloco como "bloco pré-feito" (modelo Plano).
  function guardarBloco(tipo: string, itens: unknown[]) {
    if (!itens.length) {
      toast.error("Bloco vazio.");
      return;
    }
    const nome = window.prompt("Nome do bloco pré-feito:");
    if (!nome || !nome.trim()) return;
    startTransition(async () => {
      const res = await criarBloco(nome.trim(), tipo, itens);
      if (res.ok && res.id) {
        setBlocosCat((c) => [
          ...c,
          { id: res.id!, nome: nome.trim(), tipo, itens },
        ]);
        toast.success("Bloco guardado.");
      } else toast.error(res.error ?? "Erro ao guardar bloco.");
    });
  }

  function criarExercicio(
    nome: string,
    categoria: string,
    series: number | null,
    reps: string | null,
    peso: string | null,
  ): Promise<ExercicioCat | null> {
    return new Promise((resolve) => {
      startTransition(async () => {
        const res = await criarExercicioRapido(nome, {
          categoria,
          series,
          reps,
          peso,
        });
        if (res.ok && res.id) {
          const novo: ExercicioCat = {
            id: res.id,
            nome,
            categoria,
            series,
            reps,
            peso,
          };
          setExCatalogo((c) =>
            [...c, novo].sort((a, b) => a.nome.localeCompare(b.nome)),
          );
          resolve(novo);
        } else {
          toast.error(res.error ?? "Erro ao criar exercício.");
          resolve(null);
        }
      });
    });
  }

  function criarPassagem(
    nome: string,
    sel: SaltoOpt[],
  ): Promise<PassCat | null> {
    return new Promise((resolve) => {
      startTransition(async () => {
        const res = await criarPassagemRapida(
          nome,
          sel.map((s) => s.id),
        );
        if (res.ok && res.id) {
          const nova: PassCat = {
            id: res.id,
            nome: res.nome ?? nome,
            saltos: sel.map((s) => s.codigoFIG),
          };
          setCatalogo((c) =>
            [...c, nova].sort((a, b) => a.nome.localeCompare(b.nome)),
          );
          resolve(nova);
        } else {
          toast.error(res.error ?? "Erro ao criar passagem.");
          resolve(null);
        }
      });
    });
  }

  function patch(grupoId: string, p: Partial<Grupo>) {
    onChange(grupos.map((g) => (g.id === grupoId ? { ...g, ...p } : g)));
  }
  function addGrupo() {
    const novo: Grupo = {
      id: novoId("g"),
      nome: `Grupo ${grupos.length + 1}`,
      atletaIds: [],
      aquecimento: [],
      trampolimTodos: [],
      individuais: [],
      prepFisica: [],
      alongamentos: [],
      ordemBlocos: [...BLOCOS_DEFAULT],
    };
    onChange([...grupos, novo]);
    setAtivo(novo.id);
  }
  function removeGrupo(grupoId: string) {
    if (grupos.length === 1) return;
    const restantes = grupos.filter((g) => g.id !== grupoId);
    const removido = grupos.find((g) => g.id === grupoId);
    if (removido && restantes[0])
      restantes[0] = {
        ...restantes[0],
        atletaIds: [...restantes[0].atletaIds, ...removido.atletaIds],
      };
    onChange(restantes);
    if (ativo === grupoId) setAtivo(restantes[0]?.id ?? "");
  }
  function moverAtleta(atletaId: string, grupoId: string) {
    onChange(
      grupos.map((g) => ({
        ...g,
        atletaIds:
          g.id === grupoId
            ? [...new Set([...g.atletaIds, atletaId])]
            : g.atletaIds.filter((x) => x !== atletaId),
      })),
    );
  }
  const grupoDoAtleta = (atletaId: string) =>
    grupos.find((g) => g.atletaIds.includes(atletaId))?.id ?? "";

  // Edição das listas de passagens do grupo ativo.
  function setTodos(ps: PassagemPlan[]) {
    if (grupoAtivo) patch(grupoAtivo.id, { trampolimTodos: ps });
  }
  function individualDe(atletaId: string) {
    return (
      grupoAtivo?.individuais.find((i) => i.atletaId === atletaId) ?? {
        atletaId,
        passagens: [] as PassagemPlan[],
        removidos: [] as string[],
      }
    );
  }
  function setIndividual(
    atletaId: string,
    patchInd: Partial<{ passagens: PassagemPlan[]; removidos: string[] }>,
  ) {
    if (!grupoAtivo) return;
    const atual = individualDe(atletaId);
    const novo = { ...atual, ...patchInd };
    const outros = grupoAtivo.individuais.filter((i) => i.atletaId !== atletaId);
    patch(grupoAtivo.id, { individuais: [...outros, novo] });
  }
  function toggleRemovido(atletaId: string, passagemId: string) {
    const atual = individualDe(atletaId);
    const set = new Set(atual.removidos);
    if (set.has(passagemId)) set.delete(passagemId);
    else set.add(passagemId);
    setIndividual(atletaId, { removidos: [...set] });
  }

  // Reordenar blocos (arrastar)
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  function moverBloco(from: number, to: number) {
    if (!grupoAtivo || from === to) return;
    const arr = [...grupoAtivo.ordemBlocos];
    const [m] = arr.splice(from, 1);
    arr.splice(to, 0, m);
    patch(grupoAtivo.id, { ordemBlocos: arr });
  }

  if (!grupoAtivo) return null;
  const g = grupoAtivo;

  const BLOCO_TITULO: Record<string, string> = {
    AQUECIMENTO: "Aquecimento",
    TRAMPOLIM: "Trampolim",
    PREP_FISICA: "Preparação física",
    ALONGAMENTO: "Alongamentos",
  };

  function renderBloco(key: string) {
    if (key === "AQUECIMENTO")
      return (
        <BlocoExercicios
          titulo="Aquecimento"
          categoria="AQUECIMENTO"
          value={g.aquecimento}
          onChange={(v) => patch(g.id, { aquecimento: v })}
          catalogo={exCatalogo}
          criarExercicio={criarExercicio}
          blocos={blocosCat}
          onGuardarBloco={(itens) => guardarBloco("AQUECIMENTO", itens)}
        />
      );
    if (key === "PREP_FISICA")
      return (
        <BlocoExercicios
          titulo="Preparação física"
          categoria="PREP_FISICA"
          value={g.prepFisica}
          onChange={(v) => patch(g.id, { prepFisica: v })}
          catalogo={exCatalogo}
          criarExercicio={criarExercicio}
          blocos={blocosCat}
          onGuardarBloco={(itens) => guardarBloco("PREP_FISICA", itens)}
        />
      );
    if (key === "ALONGAMENTO")
      return (
        <BlocoExercicios
          titulo="Alongamentos"
          categoria="ALONGAMENTO"
          value={g.alongamentos}
          onChange={(v) => patch(g.id, { alongamentos: v })}
          catalogo={exCatalogo}
          criarExercicio={criarExercicio}
          blocos={blocosCat}
          onGuardarBloco={(itens) => guardarBloco("ALONGAMENTO", itens)}
        />
      );
    // TRAMPOLIM
    return (
      <div className="rounded-md border border-line bg-card p-3">
        <div className="mb-2 font-black-eq text-[12px] tracking-wide text-neon-ink">
          TRAMPOLIM
        </div>

        <div className="mb-3 rounded-md border border-line bg-secondary/40 p-2">
          <div className="mb-1.5 font-mono text-[10px] uppercase tracking-wide text-muted-foreground">
            Para todos do grupo
          </div>
          <ListaPassagens
            value={g.trampolimTodos}
            onChange={setTodos}
            saltos={saltos}
            catalogo={catalogo}
            catMap={catMap}
            medicoes={medicoes}
            criarPassagem={criarPassagem}
            pending={pending}
          />
          <div className="mt-1.5 flex flex-wrap items-center gap-1">
            <Select
              items={blocosCat
                .filter((b) => b.tipo === "TRAMPOLIM")
                .map((b) => ({ value: b.id, label: b.nome }))}
              value=""
              onValueChange={(v) => {
                const b = blocosCat.find((x) => x.id === v);
                if (!b) return;
                const itens = (
                  Array.isArray(b.itens) ? b.itens : []
                ) as Record<string, unknown>[];
                const novos: PassagemPlan[] = itens
                  .filter((p) => p.formato) // só passagens do formato novo
                  .map((p) => ({
                    id: novoId("p"),
                    formato: p.formato as PassagemPlan["formato"],
                    nome: (p.nome as string) ?? "",
                    slot: p.slot as number | undefined,
                    parteInicio: p.parteInicio as number | undefined,
                    parteFim: p.parteFim as number | undefined,
                    passagemId: p.passagemId as string | undefined,
                    saltoIds: p.saltoIds as string[] | undefined,
                    vezes: (p.vezes as number) ?? 1,
                    nPassagens: (p.nPassagens as number) ?? 1,
                  }));
                setTodos([...g.trampolimTodos, ...novos]);
              }}
            >
              <SelectTrigger size="sm" className="h-8 w-auto min-w-[8rem]">
                <SelectValue placeholder="Inserir bloco..." />
              </SelectTrigger>
              <SelectContent>
                {blocosCat.filter((b) => b.tipo === "TRAMPOLIM").length ===
                0 ? (
                  <div className="px-2 py-1.5 text-sm text-muted-foreground">
                    Sem blocos pré-feitos.
                  </div>
                ) : (
                  blocosCat
                    .filter((b) => b.tipo === "TRAMPOLIM")
                    .map((b) => (
                      <SelectItem key={b.id} value={b.id}>
                        {b.nome}
                      </SelectItem>
                    ))
                )}
              </SelectContent>
            </Select>
            {g.trampolimTodos.length > 0 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => guardarBloco("TRAMPOLIM", g.trampolimTodos)}
                title="Guardar estas passagens como bloco pré-feito"
              >
                Guardar como bloco
              </Button>
            )}
          </div>
        </div>

        {g.atletaIds.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Sem atletas neste grupo.
          </p>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            {g.atletaIds.map((aid) => {
              const ind = individualDe(aid);
              const removidos = new Set(ind.removidos);
              return (
                <div
                  key={aid}
                  className="rounded-md border border-line bg-muted/20 p-2"
                >
                  <div className="mb-1.5 flex items-center gap-1.5">
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-neon/15 text-[11px] font-bold text-neon-ink">
                      {(nomeAtleta.get(aid) ?? "?").slice(0, 1).toUpperCase()}
                    </span>
                    <span className="truncate text-sm font-medium">
                      {nomeAtleta.get(aid) ?? "?"}
                    </span>
                  </div>

                  {g.trampolimTodos.length > 0 && (
                    <div className="mb-1.5 space-y-1">
                      {g.trampolimTodos.map((p) => {
                        const fora = removidos.has(p.id);
                        return (
                          <div
                            key={p.id}
                            className={cn(
                              "flex items-start gap-1.5 rounded border px-1.5 py-1",
                              fora
                                ? "border-line opacity-50"
                                : "border-neon/30 bg-neon/5",
                            )}
                          >
                            <span
                              className={cn(
                                "min-w-0 flex-1",
                                fora && "line-through",
                              )}
                            >
                              <ResumoPassagem p={p} catMap={catMap} />
                            </span>
                            <button
                              type="button"
                              onClick={() => toggleRemovido(aid, p.id)}
                              title={
                                fora
                                  ? "Repor para este atleta"
                                  : "Retirar a este atleta"
                              }
                              className="mt-0.5 shrink-0 text-muted-foreground hover:text-foreground"
                            >
                              {fora ? (
                                <RotateCcw className="size-3.5" />
                              ) : (
                                <X className="size-3.5 text-destructive" />
                              )}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <ListaPassagens
                    value={ind.passagens}
                    onChange={(ps) => setIndividual(aid, { passagens: ps })}
                    saltos={saltos}
                    catalogo={catalogo}
                    catMap={catMap}
                    medicoes={medicoes}
                    criarPassagem={criarPassagem}
                    pending={pending}
                    compacto
                  />
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Tabs dos grupos */}
      <div className="flex flex-wrap items-center gap-1.5">
        {grupos.map((g) => (
          <button
            key={g.id}
            type="button"
            onClick={() => setAtivo(g.id)}
            className={cn(
              "rounded-md border px-3 py-1.5 text-sm",
              g.id === ativo
                ? "border-neon bg-neon/10 font-medium text-neon-ink"
                : "border-line text-muted-foreground hover:bg-accent",
            )}
          >
            {g.nome}
            <span className="ml-1.5 font-mono text-[10px] text-muted-foreground">
              {g.atletaIds.length}
            </span>
          </button>
        ))}
        <Button variant="outline" size="sm" onClick={addGrupo}>
          <Plus className="size-4" /> Grupo
        </Button>
      </div>

      {/* Atribuição de atletas a grupos (só quando há mais de um grupo) */}
      {grupos.length > 1 && (
        <div className="rounded-md border border-line bg-muted/30 p-3">
          <div className="mb-2 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wide text-muted-foreground">
            <Users className="size-3.5" /> Atletas — escolhe o grupo de cada um
          </div>
          <div className="flex flex-wrap gap-2">
            {atletas.map((a) => (
              <div
                key={a.id}
                className="flex items-center gap-1 rounded border border-line bg-card px-2 py-1"
              >
                <span className="text-sm">{a.nome}</span>
                <Select
                  items={grupos.map((g) => ({ value: g.id, label: g.nome }))}
                  value={grupoDoAtleta(a.id)}
                  onValueChange={(v) => v && moverAtleta(a.id, v)}
                >
                  <SelectTrigger size="sm" className="h-7 w-auto min-w-[6.5rem]">
                    <SelectValue placeholder="Grupo..." />
                  </SelectTrigger>
                  <SelectContent>
                    {grupos.map((g) => (
                      <SelectItem key={g.id} value={g.id}>
                        {g.nome}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Editor do grupo ativo */}
      <div className="rounded-md border border-line p-3">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <Input
            value={grupoAtivo.nome}
            onChange={(e) => patch(grupoAtivo.id, { nome: e.target.value })}
            className="h-8 w-48 font-medium"
          />
          {grupos.length > 1 && (
            <Button
              variant="ghost"
              size="sm"
              className="ml-auto"
              onClick={() => removeGrupo(grupoAtivo.id)}
            >
              <Trash2 className="size-4 text-destructive" /> Eliminar grupo
            </Button>
          )}
        </div>

        <p className="mb-1 font-mono text-[9px] uppercase tracking-wide text-muted-foreground">
          Arrasta <GripVertical className="inline size-3" /> para reordenar os
          blocos.
        </p>
        {g.ordemBlocos.map((key, idx) => (
          <div
            key={key}
            onDragOver={(e) => {
              if (dragIdx != null) e.preventDefault();
            }}
            onDrop={() => {
              if (dragIdx != null) moverBloco(dragIdx, idx);
              setDragIdx(null);
            }}
            className={cn(
              "relative mt-2 rounded-md",
              dragIdx === idx && "opacity-40",
            )}
          >
            <span
              draggable
              onDragStart={() => setDragIdx(idx)}
              onDragEnd={() => setDragIdx(null)}
              title={`Arrastar ${BLOCO_TITULO[key] ?? key}`}
              className="absolute -left-0.5 top-2 z-10 cursor-grab text-muted-foreground hover:text-foreground active:cursor-grabbing"
            >
              <GripVertical className="size-4" />
            </span>
            <div className="pl-4">{renderBloco(key)}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function BlocoExercicios({
  titulo,
  categoria,
  value,
  onChange,
  catalogo,
  criarExercicio,
  blocos,
  onGuardarBloco,
  ocultarBlocos,
}: {
  titulo: string;
  categoria: string;
  value: ExercicioPlan[];
  onChange: (v: ExercicioPlan[]) => void;
  catalogo: ExercicioCat[];
  criarExercicio: (
    nome: string,
    categoria: string,
    series: number | null,
    reps: string | null,
    peso: string | null,
  ) => Promise<ExercicioCat | null>;
  blocos: BlocoPreFeito[];
  onGuardarBloco: (itens: ExercicioPlan[]) => void;
  ocultarBlocos?: boolean;
}) {
  const doCategoria = catalogo.filter(
    (c) => !c.categoria || c.categoria === categoria,
  );
  const blocosDoTipo = blocos.filter((b) => b.tipo === categoria);
  function setsDoCatalogo(c: ExercicioCat): SerieSet[] {
    const n = Math.max(1, c.series ?? 1);
    const reps = c.reps != null ? parseInt(String(c.reps), 10) || null : null;
    const peso = c.peso != null ? parseFloat(String(c.peso)) || null : null;
    return Array.from({ length: n }, () => ({ reps, peso }));
  }
  function inserirBloco(b: BlocoPreFeito) {
    const itens = (
      Array.isArray(b.itens) ? b.itens : []
    ) as Record<string, unknown>[];
    const novos: ExercicioPlan[] = itens.map((e) => ({
      id: novoId("e"),
      exercicioId: (e.exercicioId as string) ?? null,
      nome: (e.nome as string) ?? (e.texto as string) ?? "Exercício",
      sets: Array.isArray(e.sets)
        ? (e.sets as SerieSet[]).map((s) => ({
            reps: s.reps ?? null,
            peso: s.peso ?? null,
          }))
        : [{ reps: null, peso: null }],
    }));
    onChange([...value, ...novos]);
  }
  function add(e: Omit<ExercicioPlan, "id">) {
    onChange([...value, { id: novoId("e"), ...e }]);
  }
  function patchE(id: string, patch: Partial<ExercicioPlan>) {
    onChange(value.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  }
  function rmE(id: string) {
    onChange(value.filter((x) => x.id !== id));
  }
  function patchSet(id: string, i: number, s: Partial<SerieSet>) {
    const ex = value.find((x) => x.id === id);
    if (!ex) return;
    patchE(id, {
      sets: ex.sets.map((set, idx) => (idx === i ? { ...set, ...s } : set)),
    });
  }
  function addSet(id: string) {
    const ex = value.find((x) => x.id === id);
    if (!ex) return;
    const ult = ex.sets[ex.sets.length - 1] ?? { reps: null, peso: null };
    patchE(id, { sets: [...ex.sets, { ...ult }] });
  }
  function rmSet(id: string, i: number) {
    const ex = value.find((x) => x.id === id);
    if (!ex) return;
    patchE(id, { sets: ex.sets.filter((_, idx) => idx !== i) });
  }
  async function guardarNoCatalogo(e: ExercicioPlan) {
    const novo = await criarExercicio(
      (e.nome ?? "").trim(),
      categoria,
      e.sets.length || null,
      e.sets[0]?.reps != null ? String(e.sets[0].reps) : null,
      e.sets[0]?.peso != null ? String(e.sets[0].peso) : null,
    );
    if (novo) patchE(e.id, { exercicioId: novo.id });
  }

  return (
    <details className="mt-2 rounded-md border border-line" open={value.length > 0}>
      <summary className="cursor-pointer select-none px-2 py-1.5 font-mono text-[10px] uppercase tracking-wide text-muted-foreground">
        {titulo}
        {value.length > 0 ? (
          <span className="ml-1.5 normal-case text-foreground">
            · {value.length} exercício(s)
          </span>
        ) : null}
      </summary>
      <div className="space-y-1.5 px-2 pb-2">
        {value.map((e) => (
          <div
            key={e.id}
            className="rounded border border-line bg-card px-2 py-1.5"
          >
            <div className="flex items-center gap-1.5">
              <Input
                className="h-7 min-w-[8rem] flex-1"
                placeholder="Exercício"
                value={e.nome ?? ""}
                onChange={(ev) => patchE(e.id, { nome: ev.target.value })}
              />
              {!e.exercicioId && (e.nome ?? "").trim() && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-7"
                  onClick={() => guardarNoCatalogo(e)}
                  title="Guardar no catálogo para reutilizar"
                >
                  <Plus className="size-3.5" />
                </Button>
              )}
              <Button
                variant="ghost"
                size="icon"
                className="size-7"
                onClick={() => rmE(e.id)}
                aria-label="Remover"
              >
                <X className="size-4 text-destructive" />
              </Button>
            </div>
            {/* Séries (sets): reps × peso (kg) */}
            <div className="mt-1 space-y-1">
              {e.sets.map((s, i) => (
                <div
                  key={i}
                  className="flex items-center gap-1 font-mono text-[10px] text-muted-foreground"
                >
                  <span className="w-8 shrink-0">{i + 1}ª</span>
                  <Input
                    type="number"
                    className="h-7 w-14"
                    placeholder="reps"
                    value={s.reps ?? ""}
                    onChange={(ev) =>
                      patchSet(e.id, i, {
                        reps: ev.target.value ? Number(ev.target.value) : null,
                      })
                    }
                  />
                  <span>×</span>
                  <Input
                    type="number"
                    step="0.5"
                    className="h-7 w-16"
                    placeholder="kg"
                    value={s.peso ?? ""}
                    onChange={(ev) =>
                      patchSet(e.id, i, {
                        peso: ev.target.value ? Number(ev.target.value) : null,
                      })
                    }
                  />
                  <span>kg</span>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-6"
                    onClick={() => rmSet(e.id, i)}
                    aria-label="Remover série"
                  >
                    <X className="size-3 text-destructive" />
                  </Button>
                </div>
              ))}
              <Button
                variant="ghost"
                size="sm"
                className="h-6 text-[10px]"
                onClick={() => addSet(e.id)}
              >
                <Plus className="size-3" /> série
              </Button>
            </div>
          </div>
        ))}

        <div className="flex flex-wrap gap-1">
          <Button
            variant="outline"
            size="sm"
            onClick={() => add({ nome: "", sets: [{ reps: null, peso: null }] })}
          >
            <Plus className="size-3.5" /> Novo exercício
          </Button>
          <Select
            items={doCategoria.map((c) => ({ value: c.id, label: c.nome }))}
            value=""
            onValueChange={(v) => {
              const c = doCategoria.find((x) => x.id === v);
              if (c)
                add({
                  exercicioId: c.id,
                  nome: c.nome,
                  sets: setsDoCatalogo(c),
                });
            }}
          >
            <SelectTrigger size="sm" className="h-8 w-auto min-w-[9rem]">
              <SelectValue placeholder="Do catálogo..." />
            </SelectTrigger>
            <SelectContent>
              {doCategoria.length === 0 ? (
                <div className="px-2 py-1.5 text-sm text-muted-foreground">
                  Sem exercícios. Cria com &quot;Novo&quot;.
                </div>
              ) : (
                doCategoria.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.nome}
                    {c.series ? ` · ${c.series}x` : ""}
                    {c.reps ? `${c.reps}` : ""}
                  </SelectItem>
                ))
              )}
            </SelectContent>
          </Select>

          {/* Blocos pré-feitos */}
          {!ocultarBlocos && (
            <Select
              items={blocosDoTipo.map((b) => ({ value: b.id, label: b.nome }))}
              value=""
              onValueChange={(v) => {
                const b = blocosDoTipo.find((x) => x.id === v);
                if (b) inserirBloco(b);
              }}
            >
              <SelectTrigger size="sm" className="h-8 w-auto min-w-[8rem]">
                <SelectValue placeholder="Inserir bloco..." />
              </SelectTrigger>
              <SelectContent>
                {blocosDoTipo.length === 0 ? (
                  <div className="px-2 py-1.5 text-sm text-muted-foreground">
                    Sem blocos pré-feitos.
                  </div>
                ) : (
                  blocosDoTipo.map((b) => (
                    <SelectItem key={b.id} value={b.id}>
                      {b.nome}
                    </SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
          )}

          {!ocultarBlocos && value.length > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onGuardarBloco(value)}
              title="Guardar estes exercícios como bloco pré-feito"
            >
              Guardar como bloco
            </Button>
          )}
        </div>
      </div>
    </details>
  );
}

// Lista editável de passagens (usada no "para todos" e em cada card).
export function ListaPassagens({
  value,
  onChange,
  saltos,
  catalogo,
  catMap,
  medicoes,
  criarPassagem,
  pending,
  compacto,
}: {
  value: PassagemPlan[];
  onChange: (v: PassagemPlan[]) => void;
  saltos: SaltoOpt[];
  catalogo: PassCat[];
  catMap: Map<string, PassCat>;
  medicoes: PassCat[];
  criarPassagem: (nome: string, sel: SaltoOpt[]) => Promise<PassCat | null>;
  pending: boolean;
  compacto?: boolean;
}) {
  const [dialogModo, setDialogModo] = useState<"" | "passagem" | "medicao">("");
  const [qtd, setQtd] = useState(1);

  // Adiciona `quantas` linhas iguais (cada passagem é uma entrada/linha).
  function add(
    p: Omit<PassagemPlan, "id" | "vezes" | "nPassagens">,
    quantas = qtd,
  ) {
    const novas = Array.from({ length: Math.max(1, quantas) }, () => ({
      id: novoId("p"),
      vezes: 1,
      nPassagens: 1,
      ...p,
    }));
    onChange([...value, ...novas]);
  }
  function patchP(id: string, patch: Partial<PassagemPlan>) {
    onChange(value.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  }
  function rmP(id: string) {
    onChange(value.filter((x) => x.id !== id));
  }
  function duplicar(p: PassagemPlan) {
    const idx = value.findIndex((x) => x.id === p.id);
    const copia = { ...p, id: novoId("p") };
    const next = [...value];
    next.splice(idx + 1, 0, copia);
    onChange(next);
  }

  return (
    <div className="space-y-1.5">
      {value.map((p) => {
        const d = descreve(p, catMap);
        return (
          <div
            key={p.id}
            className="rounded border border-neon/40 bg-neon/5 px-2 py-1"
          >
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant="outline" className="font-mono text-[9px]">
                {p.formato === "SERIE"
                  ? "Série"
                  : p.formato === "PARTE_SERIE"
                    ? "Parte"
                    : p.formato === "MEDICAO"
                      ? "Medição"
                      : "Passagem"}
              </Badge>

              {(p.formato === "SERIE" || p.formato === "PARTE_SERIE") && (
                <Select
                  items={SLOTS.map((s) => ({
                    value: String(s),
                    label: `F${s}`,
                  }))}
                  value={String(p.slot ?? 1)}
                  onValueChange={(v) => patchP(p.id, { slot: Number(v) || 1 })}
                >
                  <SelectTrigger size="sm" className="h-7 w-16">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SLOTS.map((s) => (
                      <SelectItem key={s} value={String(s)}>
                        F{s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
              {p.formato === "PARTE_SERIE" && (
                <span className="flex items-center gap-1 font-mono text-[10px]">
                  <Input
                    type="number"
                    className="h-7 w-12"
                    value={p.parteInicio ?? 1}
                    onChange={(e) =>
                      patchP(p.id, { parteInicio: Number(e.target.value) || 1 })
                    }
                  />
                  a
                  <Input
                    type="number"
                    className="h-7 w-12"
                    value={p.parteFim ?? ""}
                    onChange={(e) =>
                      patchP(p.id, {
                        parteFim: Number(e.target.value) || undefined,
                      })
                    }
                  />
                </span>
              )}
              {(p.formato === "PASSAGEM" || p.formato === "MEDICAO") && (
                <span className="min-w-0 flex-1 truncate text-sm">
                  {p.nome}
                </span>
              )}

              {/* vezes = multiplicador dentro da passagem */}
              <span
                className="ml-auto flex items-center gap-0.5 font-mono text-[9px] text-muted-foreground"
                title="Multiplicador dentro da passagem"
              >
                ×
                <Input
                  type="number"
                  min={1}
                  className="h-7 w-11"
                  value={p.vezes}
                  onChange={(e) =>
                    patchP(p.id, {
                      vezes: Math.max(1, Number(e.target.value) || 1),
                    })
                  }
                />
                vezes
              </span>
              <Button
                variant="ghost"
                size="icon"
                className="size-7"
                onClick={() => duplicar(p)}
                aria-label="Duplicar (mais uma linha igual)"
                title="Duplicar"
              >
                <Copy className="size-3.5" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="size-7"
                onClick={() => rmP(p.id)}
                aria-label="Remover"
              >
                <X className="size-4 text-destructive" />
              </Button>
            </div>

            {/* Sequência de saltos (séries resolvem-se na série do ginasta) */}
            {!d.serie && d.saltos.length > 0 ? (
              <div className="mt-0.5 truncate font-mono text-[10px] text-muted-foreground">
                {d.saltos.join("  ")}
              </div>
            ) : null}
          </div>
        );
      })}

      <div className="flex flex-wrap items-center gap-1">
        <span
          className="flex items-center gap-1 font-mono text-[9px] text-muted-foreground"
          title="Quantas passagens (entradas) adicionar de uma vez"
        >
          nº de passagens
          <Input
            type="number"
            min={1}
            className="h-8 w-12"
            value={qtd}
            onChange={(e) => setQtd(Math.max(1, Number(e.target.value) || 1))}
          />
        </span>
        <Button
          variant="outline"
          size="sm"
          onClick={() => add({ formato: "SERIE", nome: "F1", slot: 1 })}
        >
          <Plus className="size-3.5" /> Série
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() =>
            add({
              formato: "PARTE_SERIE",
              nome: "Parte",
              slot: 1,
              parteInicio: 1,
              parteFim: 5,
            })
          }
        >
          <Plus className="size-3.5" /> Parte
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setDialogModo("passagem")}
        >
          <Plus className="size-3.5" /> Passagem
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setDialogModo("medicao")}
        >
          <Plus className="size-3.5" /> Medição
        </Button>
      </div>

      <PassagemDialog
        open={dialogModo !== ""}
        onOpenChange={(o) => !o && setDialogModo("")}
        titulo={dialogModo === "medicao" ? "Adicionar medição" : "Adicionar passagem"}
        catalogo={dialogModo === "medicao" ? medicoes : catalogo}
        saltos={saltos}
        criarPassagem={criarPassagem}
        pending={pending}
        compacto={compacto}
        esconderCriar={dialogModo === "medicao"}
        onEscolher={(ref) => {
          add({
            formato: dialogModo === "medicao" ? "MEDICAO" : "PASSAGEM",
            nome: ref.nome,
            passagemId: ref.id,
          });
          setDialogModo("");
        }}
      />
    </div>
  );
}

// Diálogo para adicionar passagem: escolher das feitas ou criar uma nova.
function PassagemDialog({
  open,
  onOpenChange,
  catalogo,
  saltos,
  criarPassagem,
  pending,
  onEscolher,
  titulo = "Adicionar passagem",
  esconderCriar = false,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  catalogo: PassCat[];
  saltos: SaltoOpt[];
  criarPassagem: (nome: string, sel: SaltoOpt[]) => Promise<PassCat | null>;
  pending: boolean;
  compacto?: boolean;
  onEscolher: (ref: PassCat) => void;
  titulo?: string;
  esconderCriar?: boolean;
}) {
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<SaltoOpt[]>([]);
  const [nome, setNome] = useState("");
  const [qSalto, setQSalto] = useState("");

  const filtradas = useMemo(() => {
    const t = q.trim().toLowerCase();
    return t ? catalogo.filter((c) => c.nome.toLowerCase().includes(t)) : catalogo;
  }, [catalogo, q]);
  const saltosFiltrados = useMemo(() => {
    const t = qSalto.trim().toLowerCase();
    return t
      ? saltos.filter((s) => `${s.codigoFIG} ${s.nome}`.toLowerCase().includes(t))
      : saltos;
  }, [saltos, qSalto]);

  function fechar(o: boolean) {
    if (!o) {
      setQ("");
      setSel([]);
      setNome("");
      setQSalto("");
    }
    onOpenChange(o);
  }

  return (
    <Dialog open={open} onOpenChange={fechar}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{titulo}</DialogTitle>
        </DialogHeader>
        <Tabs defaultValue="escolher">
          <TabsList>
            <TabsTrigger value="escolher">Escolher das feitas</TabsTrigger>
            {!esconderCriar && (
              <TabsTrigger value="criar">Criar nova</TabsTrigger>
            )}
          </TabsList>

          <TabsContent value="escolher" className="mt-3">
            <div className="relative mb-2">
              <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Procurar passagem..."
                value={q}
                onChange={(e) => setQ(e.target.value)}
                className="pl-8"
              />
            </div>
            <div className="max-h-64 overflow-y-auto rounded-md border p-1">
              {filtradas.length === 0 ? (
                <p className="p-3 text-center text-sm text-muted-foreground">
                  Sem passagens. Cria uma nova no separador ao lado.
                </p>
              ) : (
                filtradas.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onEscolher(c)}
                    className="block w-full rounded px-2 py-1.5 text-left hover:bg-accent"
                  >
                    <span className="block truncate text-sm">{c.nome}</span>
                    {c.saltos.length > 0 && (
                      <span className="block truncate font-mono text-[10px] text-muted-foreground">
                        {c.saltos.join("  ")}
                      </span>
                    )}
                  </button>
                ))
              )}
            </div>
          </TabsContent>

          {!esconderCriar && (
          <TabsContent value="criar" className="mt-3 space-y-3">
            <Input
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Nome da passagem"
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col rounded-md border">
                <div className="border-b p-2">
                  <div className="relative">
                    <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      placeholder="Procurar salto..."
                      value={qSalto}
                      onChange={(e) => setQSalto(e.target.value)}
                      className="pl-8"
                    />
                  </div>
                </div>
                <div className="max-h-56 overflow-y-auto p-1">
                  {saltosFiltrados.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSel((p) => [...p, s])}
                      className="flex w-full items-center justify-between gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-accent"
                    >
                      <span className="truncate">
                        <span className="font-mono text-xs text-muted-foreground">
                          {s.codigoFIG}
                        </span>{" "}
                        {s.nome}
                      </span>
                      <span className="shrink-0 tabular-nums text-muted-foreground">
                        {s.dd.toFixed(1)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex flex-col rounded-md border">
                <div className="border-b p-2 text-sm font-medium">
                  {sel.length} salto(s)
                </div>
                <div className="max-h-56 overflow-y-auto p-1">
                  {sel.length === 0 ? (
                    <p className="p-3 text-center text-sm text-muted-foreground">
                      Clica nos saltos à esquerda.
                    </p>
                  ) : (
                    sel.map((s, i) => (
                      <div
                        key={`${s.id}-${i}`}
                        className="flex items-center gap-1 rounded px-2 py-1 text-sm"
                      >
                        <span className="w-5 shrink-0 text-xs text-muted-foreground">
                          {i + 1}.
                        </span>
                        <span className="min-w-0 flex-1 truncate">
                          {s.codigoFIG} {s.nome}
                        </span>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-7"
                          onClick={() =>
                            setSel((p) => p.filter((_, idx) => idx !== i))
                          }
                          aria-label="Remover"
                        >
                          <X className="size-3.5 text-destructive" />
                        </Button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => fechar(false)}>
                Cancelar
              </Button>
              <Button
                disabled={pending || sel.length === 0 || !nome.trim()}
                onClick={async () => {
                  const ref = await criarPassagem(nome.trim(), sel);
                  if (ref) {
                    onEscolher(ref);
                    fechar(false);
                  }
                }}
              >
                {pending ? "A criar..." : "Criar e adicionar"}
              </Button>
            </DialogFooter>
          </TabsContent>
          )}
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
