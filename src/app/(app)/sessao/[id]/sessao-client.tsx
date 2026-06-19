"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { ArrowLeft, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import { TIPO_PLANO_LABEL } from "@/lib/labels";
import { formatarData } from "@/lib/semana";
import { type Momento } from "../../planeamento/planeamento-client";
import { guardarRegisto, guardarMedicao, guardarTempoSerie } from "./actions";

type SlotInfo = { slot: number; serieId: string; serieNome: string };
type TemposSerieMap = Record<
  string,
  Record<string, { TOF?: number; CRONOMETRO?: number }>
>;

type Passagem = { nome: string; vezes: number | null; feito: boolean; extra?: boolean };
type Linha = {
  atletaId: string;
  nome: string;
  escalao: string;
  divisao: string;
  presenca: string;
  observacoes: string;
  passagens: Passagem[];
};
type CategoriaMed = { id: string; nome: string };
type MedMap = Record<string, Record<string, { TOF?: number; CRONOMETRO?: number }>>;

const PRESENCAS: { v: string; label: string; cls: string }[] = [
  { v: "PRESENTE", label: "Presente", cls: "bg-sporting-green text-white" },
  { v: "ATRASO", label: "Atraso", cls: "bg-sporting-gold text-sporting-green-dark" },
  { v: "FALTA_JUSTIFICADA", label: "Falta just.", cls: "bg-muted text-foreground" },
  { v: "FALTA", label: "Falta", cls: "bg-destructive text-white" },
];

export function SessaoLiveClient({
  sessaoId,
  nome,
  data,
  horaInicio,
  momentos,
  linhas: linhasIniciais,
  categorias,
  medicoes,
  slotsPorAtleta,
  temposSerie,
}: {
  sessaoId: string;
  nome: string;
  data: string;
  horaInicio: string | null;
  momentos: Momento[];
  linhas: Linha[];
  categorias: CategoriaMed[];
  medicoes: MedMap;
  slotsPorAtleta: Record<string, SlotInfo[]>;
  temposSerie: TemposSerieMap;
}) {
  const [linhas, setLinhas] = useState<Linha[]>(linhasIniciais);
  const [novaPass, setNovaPass] = useState<Record<string, string>>({});
  const [med, setMed] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    for (const [aid, cats] of Object.entries(medicoes))
      for (const [cid, mm] of Object.entries(cats)) {
        if (mm.TOF != null) init[`${aid}:${cid}:TOF`] = String(mm.TOF);
        if (mm.CRONOMETRO != null)
          init[`${aid}:${cid}:CRONOMETRO`] = String(mm.CRONOMETRO);
      }
    return init;
  });
  const [slotFiltro, setSlotFiltro] = useState<number | "TODAS">("TODAS");
  const [tser, setTser] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    for (const [aid, series] of Object.entries(temposSerie))
      for (const [sid, mm] of Object.entries(series)) {
        if (mm.TOF != null) init[`${aid}:${sid}:TOF`] = String(mm.TOF);
        if (mm.CRONOMETRO != null)
          init[`${aid}:${sid}:CRONOMETRO`] = String(mm.CRONOMETRO);
      }
    return init;
  });
  const [, startTransition] = useTransition();

  function guardarTempoSerieFn(
    atletaId: string,
    serieId: string,
    metric: "TOF" | "CRONOMETRO",
    raw: string,
  ) {
    const valor = raw.trim() === "" ? null : Number(raw);
    startTransition(async () => {
      const res = await guardarTempoSerie(
        sessaoId,
        atletaId,
        serieId,
        metric,
        data,
        valor,
      );
      if (!res.ok) toast.error(res.error ?? "Erro no tempo.");
    });
  }

  function guardarLinha(l: Linha) {
    startTransition(async () => {
      const res = await guardarRegisto(sessaoId, {
        atletaId: l.atletaId,
        presenca: l.presenca,
        observacoes: l.observacoes,
        passagens: l.passagens,
      });
      if (!res.ok) toast.error(res.error ?? "Erro ao guardar.");
    });
  }
  function atualizar(atletaId: string, patch: Partial<Linha>, salvar = true) {
    const novo = linhas.map((l) =>
      l.atletaId === atletaId ? { ...l, ...patch } : l,
    );
    setLinhas(novo);
    if (salvar) {
      const l = novo.find((x) => x.atletaId === atletaId);
      if (l) guardarLinha(l);
    }
  }
  function togglePassagem(atletaId: string, i: number) {
    const l = linhas.find((x) => x.atletaId === atletaId);
    if (!l) return;
    const passagens = l.passagens.map((p, idx) =>
      idx === i ? { ...p, feito: !p.feito } : p,
    );
    atualizar(atletaId, { passagens });
  }
  function adicionarPassagem(atletaId: string) {
    const txt = (novaPass[atletaId] ?? "").trim();
    if (!txt) return;
    const l = linhas.find((x) => x.atletaId === atletaId);
    if (!l) return;
    const passagens = [
      ...l.passagens,
      { nome: txt, vezes: null, feito: true, extra: true },
    ];
    setNovaPass((m) => ({ ...m, [atletaId]: "" }));
    atualizar(atletaId, { passagens });
  }
  function removerPassagem(atletaId: string, i: number) {
    const l = linhas.find((x) => x.atletaId === atletaId);
    if (!l) return;
    atualizar(atletaId, {
      passagens: l.passagens.filter((_, idx) => idx !== i),
    });
  }
  function guardarMed(
    atletaId: string,
    categoriaId: string,
    metric: "TOF" | "CRONOMETRO",
    raw: string,
  ) {
    const valor = raw.trim() === "" ? null : Number(raw);
    startTransition(async () => {
      const res = await guardarMedicao(
        sessaoId,
        atletaId,
        categoriaId,
        metric,
        data,
        valor,
      );
      if (!res.ok) toast.error(res.error ?? "Erro na medição.");
    });
  }

  const presentes = linhas.filter(
    (l) => l.presenca === "PRESENTE" || l.presenca === "ATRASO",
  ).length;

  return (
    <div>
      <Link
        href="/planeamento"
        className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Planeamento
      </Link>

      <div className="mb-4">
        <h1 className="text-2xl font-semibold">{nome}</h1>
        <p className="text-sm text-muted-foreground">
          {formatarData(data)}
          {horaInicio ? ` · ${horaInicio}` : ""} · {presentes}/{linhas.length}{" "}
          presentes
        </p>
      </div>

      {momentos.length > 0 && (
        <div className="mb-4 flex flex-wrap gap-2">
          {momentos.map((m) => (
            <Badge key={m.id} variant="secondary">
              {TIPO_PLANO_LABEL[m.tipo] ?? m.tipo}
              {m.modo === "INDIVIDUAL" ? " (individual)" : ""}
            </Badge>
          ))}
        </div>
      )}

      {/* Filtro de série (F1..F4) para focar nos tempos */}
      {linhas.some((l) => (slotsPorAtleta[l.atletaId]?.length ?? 0) > 0) && (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted-foreground">Tempos de:</span>
          {(["TODAS", 1, 2, 3, 4] as const).map((f) => (
            <Button
              key={f}
              variant={slotFiltro === f ? "default" : "outline"}
              size="sm"
              onClick={() => setSlotFiltro(f)}
            >
              {f === "TODAS" ? "Todas" : `F${f}`}
            </Button>
          ))}
        </div>
      )}

      {linhas.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Este grupo não tem atletas selecionados.
        </p>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {linhas.map((l) => {
            const feitas = l.passagens.filter((p) => p.feito).length;
            return (
              <div key={l.atletaId} className="rounded-lg border bg-card p-4">
                <div className="mb-3">
                  <div className="text-lg font-semibold">{l.nome}</div>
                  <div className="text-xs text-muted-foreground">
                    {l.escalao} · {l.divisao}
                  </div>
                </div>

                {/* Presença */}
                <div className="mb-3 grid grid-cols-4 gap-1">
                  {PRESENCAS.map((p) => (
                    <button
                      key={p.v}
                      onClick={() => atualizar(l.atletaId, { presenca: p.v })}
                      className={cn(
                        "rounded-md border py-2 text-xs font-medium transition-colors",
                        l.presenca === p.v ? p.cls : "hover:bg-accent",
                      )}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>

                {/* Passagens (checklist) */}
                <div className="mb-3">
                  <div className="mb-1 text-xs font-medium text-muted-foreground">
                    Passagens ({feitas}/{l.passagens.length})
                  </div>
                  <div className="space-y-1">
                    {l.passagens.length === 0 && (
                      <p className="text-xs text-muted-foreground">
                        Sem passagens definidas no plano. Adiciona abaixo.
                      </p>
                    )}
                    {l.passagens.map((p, i) => (
                      <label
                        key={i}
                        className="flex cursor-pointer items-center gap-2 rounded border px-2 py-1.5 text-sm hover:bg-accent/50"
                      >
                        <Checkbox
                          checked={p.feito}
                          onCheckedChange={() => togglePassagem(l.atletaId, i)}
                        />
                        <span
                          className={cn(
                            "min-w-0 flex-1",
                            p.feito && "text-muted-foreground line-through",
                          )}
                        >
                          {p.nome}
                          {p.vezes ? ` ×${p.vezes}` : ""}
                        </span>
                        {p.extra && (
                          <Badge variant="outline" className="text-[10px]">
                            extra
                          </Badge>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            removerPassagem(l.atletaId, i);
                          }}
                          aria-label="Remover"
                        >
                          <X className="size-3.5 text-muted-foreground hover:text-destructive" />
                        </button>
                      </label>
                    ))}
                  </div>
                  <div className="mt-1.5 flex gap-1">
                    <Input
                      className="h-8"
                      placeholder="Adicionar passagem..."
                      value={novaPass[l.atletaId] ?? ""}
                      onChange={(e) =>
                        setNovaPass((m) => ({
                          ...m,
                          [l.atletaId]: e.target.value,
                        }))
                      }
                      onKeyDown={(e) => {
                        if (e.key === "Enter") adicionarPassagem(l.atletaId);
                      }}
                    />
                    <Button
                      variant="outline"
                      size="icon"
                      className="size-8 shrink-0"
                      onClick={() => adicionarPassagem(l.atletaId)}
                      aria-label="Adicionar"
                    >
                      <Plus className="size-4" />
                    </Button>
                  </div>
                </div>

                {/* Tempos das séries do atleta (F1..F4) */}
                {(() => {
                  const slots = (slotsPorAtleta[l.atletaId] ?? []).filter(
                    (s) => slotFiltro === "TODAS" || s.slot === slotFiltro,
                  );
                  if (slots.length === 0) return null;
                  return (
                    <div className="mb-3 border-t pt-2">
                      <div className="mb-1 flex items-center justify-between text-xs font-medium text-muted-foreground">
                        <span>Séries — tempos (s)</span>
                        <span className="flex gap-4">
                          <span>ToF</span>
                          <span>Cronó.</span>
                        </span>
                      </div>
                      <div className="space-y-1">
                        {slots.map((s) => (
                          <div key={s.serieId} className="flex items-center gap-2">
                            <span className="min-w-0 flex-1 truncate text-sm">
                              <span className="font-semibold text-sporting-green">
                                F{s.slot}
                              </span>{" "}
                              · {s.serieNome}
                            </span>
                            <Input
                              type="number"
                              step="0.1"
                              inputMode="decimal"
                              className="h-7 w-16 text-center"
                              value={tser[`${l.atletaId}:${s.serieId}:TOF`] ?? ""}
                              onChange={(e) =>
                                setTser((m) => ({
                                  ...m,
                                  [`${l.atletaId}:${s.serieId}:TOF`]:
                                    e.target.value,
                                }))
                              }
                              onBlur={(e) =>
                                guardarTempoSerieFn(
                                  l.atletaId,
                                  s.serieId,
                                  "TOF",
                                  e.target.value,
                                )
                              }
                            />
                            <Input
                              type="number"
                              step="0.1"
                              inputMode="decimal"
                              className="h-7 w-16 text-center"
                              value={
                                tser[`${l.atletaId}:${s.serieId}:CRONOMETRO`] ??
                                ""
                              }
                              onChange={(e) =>
                                setTser((m) => ({
                                  ...m,
                                  [`${l.atletaId}:${s.serieId}:CRONOMETRO`]:
                                    e.target.value,
                                }))
                              }
                              onBlur={(e) =>
                                guardarTempoSerieFn(
                                  l.atletaId,
                                  s.serieId,
                                  "CRONOMETRO",
                                  e.target.value,
                                )
                              }
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })()}

                {/* Tempos por passagem específica (genéricas) */}
                {categorias.length > 0 && (
                  <div className="mb-2 border-t pt-2">
                    <div className="mb-1 flex items-center justify-between text-xs font-medium text-muted-foreground">
                      <span>Tempos (s)</span>
                      <span className="flex gap-4">
                        <span>ToF</span>
                        <span>Cronó.</span>
                      </span>
                    </div>
                    <div className="space-y-1">
                      {categorias.map((c) => (
                        <div key={c.id} className="flex items-center gap-2">
                          <span className="min-w-0 flex-1 truncate text-sm">
                            {c.nome}
                          </span>
                          <Input
                            type="number"
                            step="0.1"
                            inputMode="decimal"
                            className="h-7 w-16 text-center"
                            value={med[`${l.atletaId}:${c.id}:TOF`] ?? ""}
                            onChange={(e) =>
                              setMed((m) => ({
                                ...m,
                                [`${l.atletaId}:${c.id}:TOF`]: e.target.value,
                              }))
                            }
                            onBlur={(e) =>
                              guardarMed(l.atletaId, c.id, "TOF", e.target.value)
                            }
                          />
                          <Input
                            type="number"
                            step="0.1"
                            inputMode="decimal"
                            className="h-7 w-16 text-center"
                            value={med[`${l.atletaId}:${c.id}:CRONOMETRO`] ?? ""}
                            onChange={(e) =>
                              setMed((m) => ({
                                ...m,
                                [`${l.atletaId}:${c.id}:CRONOMETRO`]:
                                  e.target.value,
                              }))
                            }
                            onBlur={(e) =>
                              guardarMed(
                                l.atletaId,
                                c.id,
                                "CRONOMETRO",
                                e.target.value,
                              )
                            }
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Observações */}
                <Input
                  placeholder="Observações..."
                  value={l.observacoes}
                  onChange={(e) =>
                    atualizar(l.atletaId, { observacoes: e.target.value }, false)
                  }
                  onBlur={() => {
                    const cur = linhas.find((x) => x.atletaId === l.atletaId);
                    if (cur) guardarLinha(cur);
                  }}
                />
              </div>
            );
          })}
        </div>
      )}

      <p className="mt-4 text-xs text-muted-foreground">
        Guardado automaticamente. As medições alimentam a progressão na ficha do
        atleta (Estatísticas).
      </p>
    </div>
  );
}
