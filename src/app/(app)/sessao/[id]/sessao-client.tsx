"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowLeft,
  Plus,
  X,
  Check,
  Clock,
  Flag,
  Search,
  Radio,
  RotateCcw,
  Lock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { formatarData } from "@/lib/semana";
import { novoId } from "../../planeamento/grupos";
import {
  guardarPresenca,
  guardarPassagemRegisto,
  terminarTreino,
  definirEmDireto,
  reabrirTreino,
} from "./actions";

export type ItemLive = {
  chave: string;
  rotulo: string;
  formato: string;
  serieId: string | null;
  serieSlot: number | null;
  passagemId: string | null;
  vezes: number;
  ddTotal: number | null;
  saltos: string[];
  detalhe: string[];
  tempoMetric: "TOF" | "CRONOMETRO" | null;
  extra: boolean;
  feito: boolean;
  falhou: boolean;
  tempo: number | null;
};
type Linha = {
  atletaId: string;
  nome: string;
  escalao: string;
  divisao: string;
  presenca: string;
  observacoes: string;
  passagens: ItemLive[];
};

type CatPassagem = {
  id: string;
  nome: string;
  saltos: string[];
  dd: number | null;
  medicao: boolean;
  metrica: "TOF" | "CRONOMETRO" | null;
};
type SaltoOpt = { id: string; codigoFIG: string; nome: string; dd: number };
type SlotInfo = {
  slot: number;
  serieId: string;
  serieNome: string;
  saltos: string[];
  dd: number;
};

function iniciais(nome: string): string {
  const p = nome.trim().split(/\s+/);
  return ((p[0]?.[0] ?? "") + (p[p.length - 1]?.[0] ?? "")).toUpperCase();
}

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
  emCurso: emCursoInicial,
  realizada: realizadaInicial,
  linhas: linhasIniciais,
  catalogo,
  saltos,
  slotsPorAtleta,
}: {
  sessaoId: string;
  nome: string;
  data: string;
  horaInicio: string | null;
  emCurso: boolean;
  realizada: boolean;
  linhas: Linha[];
  catalogo: CatPassagem[];
  saltos: SaltoOpt[];
  slotsPorAtleta: Record<string, SlotInfo[]>;
}) {
  const router = useRouter();
  const [linhas, setLinhas] = useState<Linha[]>(linhasIniciais);
  const [emCurso, setEmCurso] = useState(emCursoInicial);
  const [realizada, setRealizada] = useState(realizadaInicial);
  const [, startTransition] = useTransition();
  // Diálogo "adicionar passagem" (para um atleta)
  const [addAtleta, setAddAtleta] = useState<string | null>(null);

  // Treino terminado -> modo de visualização (só leitura).
  const bloqueado = realizada;

  function alternarDireto() {
    const novo = !emCurso;
    setEmCurso(novo);
    startTransition(async () => {
      const res = await definirEmDireto(sessaoId, novo);
      if (res.ok) {
        toast.success(novo ? "Treino em direto." : "Saiu de direto.");
        router.refresh();
      } else {
        setEmCurso(!novo);
        toast.error(res.error ?? "Erro ao atualizar.");
      }
    });
  }

  function terminar() {
    if (!confirm("Terminar o treino? Fica em modo de visualização.")) return;
    startTransition(async () => {
      const res = await terminarTreino(sessaoId);
      if (res.ok) {
        setRealizada(true);
        setEmCurso(false);
        toast.success("Treino terminado.");
        router.refresh();
      } else toast.error(res.error ?? "Erro ao terminar.");
    });
  }

  function reabrir() {
    if (!confirm("Reabrir o treino para voltar a editar?")) return;
    startTransition(async () => {
      const res = await reabrirTreino(sessaoId);
      if (res.ok) {
        setRealizada(false);
        toast.success("Treino reaberto.");
        router.refresh();
      } else toast.error(res.error ?? "Erro ao reabrir.");
    });
  }

  function persistItem(atletaId: string, item: ItemLive) {
    startTransition(async () => {
      const res = await guardarPassagemRegisto(sessaoId, atletaId, item.chave, {
        feito: item.feito,
        falhou: item.falhou,
        tempo: item.tempo,
        rotulo: item.rotulo,
        formato: item.formato,
        serieId: item.serieId,
        serieSlot: item.serieSlot,
        passagemId: item.passagemId,
        vezes: item.vezes,
        ddTotal: item.ddTotal,
        saltos: item.saltos,
        tempoMetric: item.tempoMetric,
        extra: item.extra,
      });
      if (!res.ok) toast.error(res.error ?? "Erro ao guardar.");
    });
  }

  function updItem(atletaId: string, chave: string, patch: Partial<ItemLive>) {
    let alvo: ItemLive | undefined;
    setLinhas((ls) =>
      ls.map((l) => {
        if (l.atletaId !== atletaId) return l;
        return {
          ...l,
          passagens: l.passagens.map((p) => {
            if (p.chave !== chave) return p;
            alvo = { ...p, ...patch };
            return alvo;
          }),
        };
      }),
    );
    if (alvo) persistItem(atletaId, alvo);
  }

  function toggleFeito(atletaId: string, p: ItemLive) {
    const feito = !p.feito;
    updItem(atletaId, p.chave, { feito, falhou: feito ? p.falhou : false });
  }
  function toggleFalhou(atletaId: string, p: ItemLive) {
    if (!p.feito) {
      updItem(atletaId, p.chave, { feito: true, falhou: true });
    } else {
      updItem(atletaId, p.chave, { falhou: !p.falhou });
    }
  }
  function setTempo(atletaId: string, p: ItemLive, raw: string) {
    const tempo = raw.trim() === "" ? null : Number(raw);
    updItem(atletaId, p.chave, { tempo, feito: p.feito || tempo != null });
  }

  // Adiciona um item (extra) a um atleta e grava.
  function adicionarItem(atletaId: string, base: Partial<ItemLive>) {
    const item: ItemLive = {
      chave: novoId("x"),
      rotulo: base.rotulo ?? "Passagem",
      formato: base.formato ?? "PASSAGEM",
      serieId: base.serieId ?? null,
      serieSlot: base.serieSlot ?? null,
      passagemId: base.passagemId ?? null,
      vezes: base.vezes ?? 1,
      ddTotal: base.ddTotal ?? null,
      saltos: base.saltos ?? [],
      detalhe: base.detalhe ?? base.saltos ?? [],
      tempoMetric: base.tempoMetric ?? null,
      extra: true,
      feito: true,
      falhou: false,
      tempo: null,
    };
    setLinhas((ls) =>
      ls.map((l) =>
        l.atletaId === atletaId
          ? { ...l, passagens: [...l.passagens, item] }
          : l,
      ),
    );
    setAddAtleta(null);
    persistItem(atletaId, item);
  }
  function removerItem(atletaId: string, p: ItemLive) {
    setLinhas((ls) =>
      ls.map((l) =>
        l.atletaId === atletaId
          ? { ...l, passagens: l.passagens.filter((x) => x.chave !== p.chave) }
          : l,
      ),
    );
    persistItem(atletaId, { ...p, feito: false }); // apaga na BD
  }

  function setPresenca(atletaId: string, presenca: string) {
    let obs = "";
    setLinhas((ls) =>
      ls.map((l) => {
        if (l.atletaId !== atletaId) return l;
        obs = l.observacoes;
        return { ...l, presenca };
      }),
    );
    startTransition(async () => {
      const res = await guardarPresenca(sessaoId, atletaId, presenca, obs);
      if (!res.ok) toast.error(res.error ?? "Erro na presença.");
    });
  }
  function setObs(atletaId: string, observacoes: string) {
    setLinhas((ls) =>
      ls.map((l) => (l.atletaId === atletaId ? { ...l, observacoes } : l)),
    );
  }
  function salvarObs(atletaId: string) {
    const l = linhas.find((x) => x.atletaId === atletaId);
    if (!l) return;
    startTransition(async () => {
      await guardarPresenca(sessaoId, atletaId, l.presenca, l.observacoes);
    });
  }

  const presentes = linhas.filter(
    (l) => l.presenca === "PRESENTE" || l.presenca === "ATRASO",
  ).length;

  // Estatísticas globais (para o resumo do modo de visualização).
  const feitasTotal = linhas.flatMap((l) => l.passagens).filter((p) => p.feito);
  const totalPassagens = feitasTotal.reduce((a, p) => a + p.vezes, 0);
  const totalSaltos = feitasTotal.reduce(
    (a, p) => a + p.saltos.length * p.vezes,
    0,
  );
  const totalFalhas = feitasTotal.filter((p) => p.falhou).length;

  return (
    <div className="flex max-w-[1240px] flex-col gap-4">
      <Link
        href="/planeamento"
        className="inline-flex items-center gap-1 font-mono text-[11px] text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> PLANEAMENTO
      </Link>

      {/* Barra de estado ao vivo */}
      <div className="flex flex-wrap items-center gap-3.5 rounded-[14px] border border-line bg-raise px-5 py-4 shadow-[0_0_22px_var(--eq-glow)]">
        <span
          className={cn(
            "size-3 rounded-full",
            emCurso
              ? "animate-eq-pulse bg-neon shadow-[0_0_12px_var(--eq-neon)]"
              : "bg-muted-foreground/40",
          )}
        />
        <div className="min-w-0 flex-1">
          <div className="font-display text-[24px] uppercase leading-none text-[var(--eq-raise-ink)]">
            {nome}
          </div>
          <div className="mt-1 font-mono text-[10px] text-neon">
            {emCurso ? "EM DIRETO" : "TREINO"} · {formatarData(data)}
            {horaInicio ? ` · ${horaInicio}` : ""} · {linhas.length}{" "}
            {linhas.length === 1 ? "ATLETA" : "ATLETAS"}
          </div>
        </div>
        <div className="border-l border-line px-4 text-center">
          <div className="font-mono text-[9px] text-muted-foreground">
            PRESENTES
          </div>
          <div className="font-display text-[28px] leading-none text-neon">
            {presentes}/{linhas.length}
          </div>
        </div>
        {bloqueado ? (
          <Button onClick={reabrir} className="shrink-0">
            <RotateCcw className="size-4" /> Reabrir treino
          </Button>
        ) : (
          <>
            <Button
              variant={emCurso ? "secondary" : "default"}
              onClick={alternarDireto}
              className="shrink-0"
            >
              <Radio className={cn("size-4", emCurso && "animate-pulse")} />
              {emCurso ? "Sair de direto" : "Pôr em direto"}
            </Button>
            <Button variant="outline" onClick={terminar} className="shrink-0">
              <Flag className="size-4" /> Terminar treino
            </Button>
          </>
        )}
      </div>

      {bloqueado && (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-[14px] border border-line bg-card px-5 py-3">
          <span className="mr-2 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wide text-muted-foreground">
            <Lock className="size-3.5" /> Treino terminado · só leitura
          </span>
          {[
            { v: `${presentes}/${linhas.length}`, label: "presentes" },
            { v: totalPassagens, label: "passagens" },
            { v: totalSaltos, label: "saltos" },
            { v: totalFalhas, label: "falhas", danger: totalFalhas > 0 },
          ].map((s) => (
            <span key={s.label} className="flex items-baseline gap-1.5">
              <span
                className={cn(
                  "text-lg font-bold tabular-nums",
                  s.danger ? "text-[var(--eq-danger)]" : "text-neon",
                )}
              >
                {s.v}
              </span>
              <span className="text-sm text-muted-foreground">{s.label}</span>
            </span>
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
            const falhadas = l.passagens.filter(
              (p) => p.feito && p.falhou,
            ).length;
            return (
              <div
                key={l.atletaId}
                className="rounded-[14px] border border-line bg-card p-4"
              >
                <div className="mb-3 flex items-center gap-3">
                  <Link
                    href={`/atletas/${l.atletaId}`}
                    className="flex min-w-0 flex-1 items-center gap-3 rounded-lg transition-opacity hover:opacity-80"
                  >
                    <div className="font-display flex size-12 shrink-0 items-center justify-center rounded-[11px] bg-[repeating-linear-gradient(180deg,var(--eq-green)_0_6px,var(--eq-green-dark)_6px_12px)] text-[18px] text-white">
                      {iniciais(l.nome)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[15px] font-bold hover:underline">
                        {l.nome}
                      </div>
                      <div className="font-mono text-[9px] text-muted-foreground">
                        {l.escalao} · {l.divisao}
                      </div>
                    </div>
                  </Link>
                  <div className="text-right">
                    <span className="font-display text-[18px] text-neon">
                      {feitas}
                    </span>
                    {falhadas > 0 && (
                      <span className="ml-1 font-mono text-[11px] text-[var(--eq-danger)]">
                        ✗{falhadas}
                      </span>
                    )}
                  </div>
                </div>

                {/* Presença */}
                {bloqueado ? (
                  <div className="mb-3">
                    <span
                      className={cn(
                        "inline-block rounded-md border px-3 py-1 text-xs font-medium",
                        PRESENCAS.find((p) => p.v === l.presenca)?.cls,
                      )}
                    >
                      {PRESENCAS.find((p) => p.v === l.presenca)?.label ??
                        l.presenca}
                    </span>
                  </div>
                ) : (
                  <div className="mb-3 grid grid-cols-4 gap-1">
                    {PRESENCAS.map((p) => (
                      <button
                        key={p.v}
                        onClick={() => setPresenca(l.atletaId, p.v)}
                        className={cn(
                          "rounded-md border py-2 text-xs font-medium transition-colors",
                          l.presenca === p.v ? p.cls : "hover:bg-accent",
                        )}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                )}

                {/* Passagens */}
                {l.presenca === "FALTA" || l.presenca === "FALTA_JUSTIFICADA" ? (
                  <p className="rounded-md border border-dashed py-3 text-center text-xs text-muted-foreground">
                    Atleta ausente.
                  </p>
                ) : (
                  <>
                    <div className="mb-1 flex items-center justify-between text-xs font-medium text-muted-foreground">
                      <span>Passagens</span>
                      <span>
                        {feitas}
                        {!bloqueado && `/${l.passagens.length}`} feitas
                      </span>
                    </div>
                    <div className="space-y-1">
                      {(bloqueado
                        ? l.passagens.filter((p) => p.feito)
                        : l.passagens
                      ).length === 0 && (
                        <p className="text-xs text-muted-foreground">
                          {bloqueado
                            ? "Sem passagens registadas."
                            : "Sem passagens no plano. Adiciona abaixo."}
                        </p>
                      )}
                      {(bloqueado
                        ? l.passagens.filter((p) => p.feito)
                        : l.passagens
                      ).map((p) => (
                        <div
                          key={p.chave}
                          className={cn(
                            "rounded-md border px-2 py-1.5",
                            !p.feito
                              ? "border-line"
                              : p.falhou
                                ? "border-[var(--eq-danger)]/50 bg-[var(--eq-danger)]/5"
                                : "border-neon/40 bg-neon/5",
                          )}
                        >
                          <div className="flex items-start gap-2">
                            {/* feito */}
                            <button
                              type="button"
                              onClick={() =>
                                !bloqueado && toggleFeito(l.atletaId, p)
                              }
                              disabled={bloqueado}
                              aria-label="Feito"
                              className={cn(
                                "flex size-5 shrink-0 items-center justify-center rounded border",
                                p.feito
                                  ? "border-neon bg-neon text-[#06120c]"
                                  : "border-line",
                                bloqueado && "cursor-default",
                              )}
                            >
                              {p.feito && <Check className="size-3.5" />}
                            </button>
                            <span className="min-w-0 flex-1">
                              <span className="text-sm">
                                {p.rotulo}
                                {p.vezes > 1 && (
                                  <span className="text-muted-foreground">
                                    {" "}
                                    (×{p.vezes})
                                  </span>
                                )}
                                {p.ddTotal != null && (
                                  <span className="ml-1 font-mono text-[10px] text-muted-foreground">
                                    DD {p.ddTotal.toFixed(1)}
                                  </span>
                                )}
                              </span>
                              {p.detalhe.length > 0 ? (
                                <span className="block break-words font-mono text-[10px] leading-relaxed text-muted-foreground">
                                  {p.detalhe.join("  ")}
                                </span>
                              ) : p.saltos.length > 0 ? (
                                <span className="block break-words font-mono text-[10px] leading-relaxed text-muted-foreground">
                                  {p.saltos.join("  ")}
                                </span>
                              ) : null}
                            </span>

                            {/* falhou */}
                            {bloqueado ? (
                              p.falhou && (
                                <span className="shrink-0 rounded border border-[var(--eq-danger)] bg-[var(--eq-danger)] px-1.5 py-0.5 text-[10px] font-medium text-white">
                                  Falhou
                                </span>
                              )
                            ) : (
                              <button
                                type="button"
                                onClick={() => toggleFalhou(l.atletaId, p)}
                                title="Falhou"
                                className={cn(
                                  "shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-medium",
                                  p.feito && p.falhou
                                    ? "border-[var(--eq-danger)] bg-[var(--eq-danger)] text-white"
                                    : "border-line text-muted-foreground hover:bg-accent",
                                )}
                              >
                                Falhou
                              </button>
                            )}

                            {/* tempo */}
                            {bloqueado ? (
                              p.tempo != null && (
                                <span className="flex shrink-0 items-center gap-1 font-mono text-[10px] text-muted-foreground">
                                  <Clock className="size-3" />
                                  {p.tempo}
                                  <span className="text-[9px]">
                                    {p.tempoMetric === "CRONOMETRO"
                                      ? "s"
                                      : "TOF"}
                                  </span>
                                </span>
                              )
                            ) : (
                            <span className="flex shrink-0 items-center gap-0.5">
                              <button
                                type="button"
                                onClick={() =>
                                  updItem(l.atletaId, p.chave, {
                                    tempoMetric:
                                      p.tempoMetric === "CRONOMETRO"
                                        ? "TOF"
                                        : "CRONOMETRO",
                                  })
                                }
                                title="Alternar TOF / Cronómetro"
                                className="rounded border border-line px-1.5 py-0.5 font-mono text-[9px] text-muted-foreground hover:bg-accent"
                              >
                                {p.tempoMetric === "CRONOMETRO" ? "CRON" : "TOF"}
                              </button>
                              <Clock className="size-3 text-muted-foreground" />
                              <Input
                                type="number"
                                step="0.1"
                                inputMode="decimal"
                                placeholder={
                                  p.tempoMetric === "CRONOMETRO" ? "s" : "TOF"
                                }
                                className="h-7 w-14 text-center"
                                value={p.tempo ?? ""}
                                onChange={(e) =>
                                  setLinhas((ls) =>
                                    ls.map((x) =>
                                      x.atletaId === l.atletaId
                                        ? {
                                            ...x,
                                            passagens: x.passagens.map((q) =>
                                              q.chave === p.chave
                                                ? {
                                                    ...q,
                                                    tempo:
                                                      e.target.value === ""
                                                        ? null
                                                        : Number(e.target.value),
                                                  }
                                                : q,
                                            ),
                                          }
                                        : x,
                                    ),
                                  )
                                }
                                onBlur={(e) =>
                                  setTempo(l.atletaId, p, e.target.value)
                                }
                              />
                            </span>
                            )}

                            {p.extra && !bloqueado && (
                              <button
                                type="button"
                                onClick={() => removerItem(l.atletaId, p)}
                                aria-label="Remover"
                                className="shrink-0"
                              >
                                <X className="size-3.5 text-muted-foreground hover:text-destructive" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>

                    {!bloqueado && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="mt-1.5 w-full"
                        onClick={() => setAddAtleta(l.atletaId)}
                      >
                        <Plus className="size-4" /> Adicionar passagem
                      </Button>
                    )}
                  </>
                )}

                {/* Observações */}
                {bloqueado ? (
                  l.observacoes.trim() && (
                    <p className="mt-3 rounded-md border border-line bg-muted/30 px-3 py-2 text-sm">
                      {l.observacoes}
                    </p>
                  )
                ) : (
                  <Input
                    className="mt-3"
                    placeholder="Observações..."
                    value={l.observacoes}
                    onChange={(e) => setObs(l.atletaId, e.target.value)}
                    onBlur={() => salvarObs(l.atletaId)}
                  />
                )}
              </div>
            );
          })}
        </div>
      )}

      {!bloqueado && (
        <p className="mt-2 text-xs text-muted-foreground">
          Guardado automaticamente. Marca só o que falhou; o resto conta como
          acertado.
        </p>
      )}

      {addAtleta && (
        <AddPassagemDialog
          open
          onClose={() => setAddAtleta(null)}
          catalogo={catalogo}
          saltos={saltos}
          slots={slotsPorAtleta[addAtleta] ?? []}
          onAdd={(base) => adicionarItem(addAtleta, base)}
        />
      )}
    </div>
  );
}

function AddPassagemDialog({
  open,
  onClose,
  catalogo,
  saltos,
  slots,
  onAdd,
}: {
  open: boolean;
  onClose: () => void;
  catalogo: CatPassagem[];
  saltos: SaltoOpt[];
  slots: SlotInfo[];
  onAdd: (base: Partial<ItemLive>) => void;
}) {
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<SaltoOpt[]>([]);
  const [nome, setNome] = useState("");
  const [nrPass, setNrPass] = useState("1");

  const catFiltrado = q.trim()
    ? catalogo.filter((c) =>
        `${c.nome} ${c.saltos.join(" ")}`
          .toLowerCase()
          .includes(q.trim().toLowerCase()),
      )
    : catalogo;
  const saltosFiltrados = q.trim()
    ? saltos.filter((s) =>
        `${s.codigoFIG} ${s.nome}`.toLowerCase().includes(q.trim().toLowerCase()),
      )
    : saltos;
  const ddSel = Math.round(sel.reduce((a, b) => a + b.dd, 0) * 10) / 10;

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Adicionar passagem</DialogTitle>
        </DialogHeader>
        <Tabs defaultValue="passagens">
          <TabsList>
            <TabsTrigger value="passagens">Passagens</TabsTrigger>
            <TabsTrigger value="series">Séries do atleta</TabsTrigger>
            <TabsTrigger value="saltos">Construir passagem</TabsTrigger>
          </TabsList>

          <TabsContent value="passagens" className="mt-3">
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
              {catFiltrado.length === 0 ? (
                <p className="p-3 text-center text-sm text-muted-foreground">
                  Sem passagens.
                </p>
              ) : (
                catFiltrado.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() =>
                      onAdd({
                        rotulo: c.nome,
                        formato: c.medicao ? "MEDICAO" : "PASSAGEM",
                        passagemId: c.id,
                        saltos: c.saltos,
                        ddTotal: c.dd,
                        tempoMetric: c.medicao ? c.metrica : null,
                      })
                    }
                    className="block w-full rounded px-2 py-1.5 text-left hover:bg-accent"
                  >
                    <span className="block truncate text-sm">
                      {c.nome}
                      {c.medicao && (
                        <span className="ml-1 font-mono text-[9px] text-muted-foreground">
                          MEDIÇÃO
                        </span>
                      )}
                    </span>
                    {c.saltos.length > 0 && (
                      <span className="block truncate font-mono text-[10px] text-muted-foreground">
                        {c.saltos.join("; ")}
                      </span>
                    )}
                  </button>
                ))
              )}
            </div>
          </TabsContent>

          <TabsContent value="series" className="mt-3">
            <div className="max-h-64 overflow-y-auto rounded-md border p-1">
              {slots.length === 0 ? (
                <p className="p-3 text-center text-sm text-muted-foreground">
                  Este atleta não tem séries (F1–F4) atribuídas.
                </p>
              ) : (
                slots.map((s) => (
                  <button
                    key={s.slot}
                    type="button"
                    onClick={() =>
                      onAdd({
                        rotulo: `F${s.slot} · ${s.serieNome}`,
                        formato: "SERIE",
                        serieId: s.serieId,
                        serieSlot: s.slot,
                        saltos: s.saltos,
                        ddTotal: s.dd,
                        tempoMetric: "TOF",
                      })
                    }
                    className="block w-full rounded px-2 py-1.5 text-left hover:bg-accent"
                  >
                    <span className="block text-sm">
                      <span className="font-semibold text-sporting-green">
                        F{s.slot}
                      </span>{" "}
                      {s.serieNome}{" "}
                      <span className="font-mono text-[10px] text-muted-foreground">
                        DD {s.dd.toFixed(1)}
                      </span>
                    </span>
                    {s.saltos.length > 0 && (
                      <span className="block truncate font-mono text-[10px] text-muted-foreground">
                        {s.saltos.join("; ")}
                      </span>
                    )}
                  </button>
                ))
              )}
            </div>
          </TabsContent>

          <TabsContent value="saltos" className="mt-3 space-y-3">
            <div className="flex gap-2">
              <Input
                placeholder="Nome (opcional)"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                className="flex-1"
              />
              <div className="flex items-center gap-2">
                <span className="whitespace-nowrap text-sm text-muted-foreground">
                  Nº de passagens
                </span>
                <Input
                  type="number"
                  min="1"
                  value={nrPass}
                  onChange={(e) => setNrPass(e.target.value)}
                  className="w-16"
                />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col rounded-md border">
                <div className="border-b p-2">
                  <div className="relative">
                    <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      placeholder="Procurar salto..."
                      value={q}
                      onChange={(e) => setQ(e.target.value)}
                      className="pl-8"
                    />
                  </div>
                </div>
                <div className="max-h-52 overflow-y-auto p-1">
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
                <div className="flex items-center justify-between border-b p-2 text-sm font-medium">
                  <span>{sel.length} salto(s)</span>
                  <span className="tabular-nums">
                    DD{" "}
                    <span className="font-display text-neon-ink">
                      {ddSel.toFixed(1)}
                    </span>
                  </span>
                </div>
                <div className="max-h-44 overflow-y-auto p-1">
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
                        <span className="min-w-0 flex-1 truncate">
                          {s.codigoFIG} {s.nome}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setSel((p) => p.filter((_, idx) => idx !== i))
                          }
                          aria-label="Remover"
                        >
                          <X className="size-3.5 text-destructive" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
                <div className="border-t p-2">
                  <Button
                    className="w-full"
                    disabled={sel.length === 0}
                    onClick={() => {
                      const vezes = Math.max(1, Number(nrPass) || 1);
                      onAdd({
                        rotulo:
                          nome.trim() || sel.map((s) => s.codigoFIG).join("; "),
                        formato: "PASSAGEM",
                        saltos: sel.map((s) => s.codigoFIG),
                        ddTotal: Math.round(ddSel * vezes * 10) / 10,
                        vezes,
                      });
                    }}
                  >
                    Adicionar
                  </Button>
                </div>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
