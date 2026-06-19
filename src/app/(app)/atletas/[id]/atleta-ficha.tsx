"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import {
  ArrowLeft,
  Star,
  Plus,
  Trash2,
  Pencil,
  Check,
} from "lucide-react";
import dynamic from "next/dynamic";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
import { cn } from "@/lib/utils";
import {
  ESCALAO_LABEL,
  DIVISAO_LABEL,
  TIPO_SERIE_LABEL,
  ESTADO_SALTO_LABEL,
  PRIORIDADE_LABEL,
} from "@/lib/labels";
import {
  marcarRequisito,
  desmarcarRequisito,
  criarAprendizagem,
  atualizarAprendizagem,
  eliminarAprendizagem,
  criarObjetivo,
  toggleObjetivo,
  eliminarObjetivo,
  criarProblema,
  toggleProblema,
  eliminarProblema,
  criarNota,
  eliminarNota,
  definirSlotSerie,
} from "./actions";
import { AtletaCalendario } from "./atleta-calendario";

type CalendarioDados = {
  ano: number;
  sessoes: { data: string; nome: string; hora: string | null }[];
  eventos: {
    id: string;
    titulo: string;
    tipo: string;
    atletaId: string | null;
    dataInicio: string;
    dataFim: string;
  }[];
  competicoes: { nome: string; dataInicio: string; dataFim: string }[];
  periodos: {
    nome: string;
    cor: string | null;
    dataInicio: string;
    dataFim: string;
  }[];
};

// recharts só carrega quando a tab Estatísticas é aberta
const GraficoNiveis = dynamic(
  () => import("./grafico-niveis").then((m) => m.GraficoNiveis),
  {
    ssr: false,
    loading: () => (
      <div className="h-64 w-full animate-pulse rounded-md bg-muted" />
    ),
  },
);
const GraficoProgressao = dynamic(
  () => import("./grafico-progressao").then((m) => m.GraficoProgressao),
  {
    ssr: false,
    loading: () => (
      <div className="h-72 w-full animate-pulse rounded-md bg-muted" />
    ),
  },
);

type PontoMedicao = {
  data: string;
  valor: number;
  categoria: string;
  tipo: string;
};
type SlotSerie = { slot: number; serieId: string | null; serieNome: string | null };
type SerieOpt = { id: string; nome: string };
type TreinoStats = {
  treinos: number;
  mediaPassagens: number;
  presente: number;
  faltas: number;
  saltosPorPassagem: { label: string; valor: number }[];
  ddPorPassagem: { label: string; valor: number }[];
};

const GraficoBarras = dynamic(
  () => import("@/components/grafico-barras").then((m) => m.GraficoBarras),
  {
    ssr: false,
    loading: () => (
      <div className="h-56 w-full animate-pulse rounded-md bg-muted" />
    ),
  },
);

type Req = {
  id: string;
  tipo: string;
  obrigatorio: boolean;
  descricao: string;
  xp: number;
  saltoNome: string | null;
  marcado: boolean;
  cumpridoEm: string | null;
  por: string | null;
};
type Nivel = {
  id: string;
  numero: number;
  nome: string;
  cor: string | null;
  requisitos: Req[];
  obrigTotal: number;
  obrigDone: number;
  completo: boolean;
};
type SerieLite = {
  id: string;
  nome: string;
  tipo: string;
  ddTotal: number;
  pessoal: boolean;
};
type Aprend = {
  id: string;
  saltoId: string;
  saltoNome: string;
  estado: string;
  notas: string | null;
};
type Objetivo = {
  id: string;
  epoca: string;
  descricao: string;
  prazo: string | null;
  cumprido: boolean;
};
type Problema = {
  id: string;
  descricao: string;
  prioridade: number;
  resolvido: boolean;
};
type Nota = { id: string; texto: string; autor: string; criadaEm: string };
type SaltoOpt = { id: string; codigoFIG: string; nome: string };
type Atleta = {
  id: string;
  nome: string;
  dataNascimento: string;
  escalao: string;
  divisao: string;
  ativo: boolean;
  foto: string | null;
  contactoEnc: string | null;
  treinadorNome: string | null;
};

function idade(d: string): number {
  const [y, m, day] = d.split("-").map(Number);
  const h = new Date();
  let a = h.getFullYear() - y;
  const mo = h.getMonth() + 1 - m;
  if (mo < 0 || (mo === 0 && h.getDate() < day)) a--;
  return a;
}

export function AtletaFicha({
  atleta,
  niveis,
  nivelAtual,
  xpTotal,
  series,
  aprendizagens,
  objetivos,
  problemas,
  notas,
  saltos,
  calendario,
  medicoes,
  temposSerie,
  slots,
  todasSeries,
  treino,
}: {
  atleta: Atleta;
  niveis: Nivel[];
  nivelAtual: number;
  xpTotal: number;
  series: SerieLite[];
  aprendizagens: Aprend[];
  objetivos: Objetivo[];
  problemas: Problema[];
  notas: Nota[];
  saltos: SaltoOpt[];
  calendario: CalendarioDados;
  medicoes: PontoMedicao[];
  temposSerie: PontoMedicao[];
  slots: SlotSerie[];
  todasSeries: SerieOpt[];
  treino: TreinoStats;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, msg?: string) =>
    startTransition(async () => {
      const r = await fn();
      if (r.ok) {
        if (msg) toast.success(msg);
        router.refresh();
      } else toast.error(r.error ?? "Erro.");
    });

  const proximo = niveis.find((n) => !n.completo);

  return (
    <div>
      <Link
        href="/atletas"
        className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Atletas
      </Link>

      {/* Cabeçalho */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex size-14 items-center justify-center rounded-full bg-sporting-green text-xl font-bold text-white">
            {atleta.nome.slice(0, 1)}
          </div>
          <div>
            <h1 className="text-2xl font-semibold">{atleta.nome}</h1>
            <p className="text-sm text-muted-foreground">
              {idade(atleta.dataNascimento)} anos ·{" "}
              {ESCALAO_LABEL[atleta.escalao]} · {DIVISAO_LABEL[atleta.divisao]}
              {!atleta.ativo && " · Inativo"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-lg border bg-card px-4 py-2">
          <div className="text-center">
            <div className="text-xs text-muted-foreground">Nível</div>
            <div className="text-2xl font-bold text-sporting-green">
              {nivelAtual >= 0 ? nivelAtual : "—"}
            </div>
          </div>
          <div className="h-8 w-px bg-border" />
          <div className="text-center">
            <div className="text-xs text-muted-foreground">XP</div>
            <div className="text-2xl font-bold text-sporting-gold">{xpTotal}</div>
          </div>
        </div>
      </div>

      <Tabs defaultValue="resumo">
        <TabsList className="flex h-auto flex-wrap justify-start">
          <TabsTrigger value="resumo">Resumo</TabsTrigger>
          <TabsTrigger value="calendario">Calendário</TabsTrigger>
          <TabsTrigger value="niveis">Níveis</TabsTrigger>
          <TabsTrigger value="series">Séries</TabsTrigger>
          <TabsTrigger value="aprendizagem">Aprendizagem</TabsTrigger>
          <TabsTrigger value="objetivos">Objetivos</TabsTrigger>
          <TabsTrigger value="problemas">Problemas</TabsTrigger>
          <TabsTrigger value="notas">Notas</TabsTrigger>
          <TabsTrigger value="stats">Estatísticas</TabsTrigger>
        </TabsList>

        {/* RESUMO */}
        <TabsContent value="resumo" className="mt-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Dados</CardTitle>
              </CardHeader>
              <CardContent className="space-y-1 text-sm">
                <div>Idade: {idade(atleta.dataNascimento)} anos</div>
                <div>Escalão: {ESCALAO_LABEL[atleta.escalao]}</div>
                <div>Divisão: {DIVISAO_LABEL[atleta.divisao]}</div>
                <div>Treinador: {atleta.treinadorNome ?? "—"}</div>
                {atleta.contactoEnc && <div>Contacto: {atleta.contactoEnc}</div>}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Progresso</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div>
                  Nível atual:{" "}
                  <span className="font-semibold">
                    {nivelAtual >= 0 ? nivelAtual : "ainda nenhum"}
                  </span>
                </div>
                <div>XP total: {xpTotal}</div>
                {proximo && (
                  <div>
                    <div className="mb-1 text-xs text-muted-foreground">
                      Próximo: {proximo.nome} ({proximo.obrigDone}/
                      {proximo.obrigTotal} obrigatórios)
                    </div>
                    <Progress
                      value={
                        proximo.obrigTotal
                          ? (proximo.obrigDone / proximo.obrigTotal) * 100
                          : 0
                      }
                    />
                  </div>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Badges conquistados</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                {niveis.filter((n) => n.completo).length === 0 ? (
                  <span className="text-sm text-muted-foreground">
                    Ainda nenhum.
                  </span>
                ) : (
                  niveis
                    .filter((n) => n.completo)
                    .map((n) => (
                      <span
                        key={n.id}
                        className="flex size-9 items-center justify-center rounded-md text-sm font-bold text-white"
                        style={{ backgroundColor: n.cor ?? "#006633" }}
                        title={n.nome}
                      >
                        {n.numero}
                      </span>
                    ))
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* CALENDÁRIO */}
        <TabsContent value="calendario" className="mt-4">
          <AtletaCalendario
            atletaId={atleta.id}
            ano={calendario.ano}
            sessoes={calendario.sessoes}
            eventos={calendario.eventos}
            competicoes={calendario.competicoes}
            periodos={calendario.periodos}
          />
        </TabsContent>

        {/* NÍVEIS */}
        <TabsContent value="niveis" className="mt-4 space-y-3">
          {niveis.map((n) => (
            <Card key={n.id}>
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <span
                      className="flex size-9 items-center justify-center rounded-md text-sm font-bold text-white"
                      style={{ backgroundColor: n.cor ?? "#006633" }}
                    >
                      {n.numero}
                    </span>
                    <div>
                      <div className="flex items-center gap-2 font-semibold">
                        {n.nome}
                        {n.completo && (
                          <Star className="size-4 fill-sporting-gold text-sporting-gold" />
                        )}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {n.obrigDone}/{n.obrigTotal} obrigatórios
                      </div>
                    </div>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-1.5">
                {n.requisitos.map((r) => (
                  <label
                    key={r.id}
                    className="flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm hover:bg-accent/50"
                  >
                    <Checkbox
                      checked={r.marcado}
                      disabled={pending}
                      onCheckedChange={(c) =>
                        run(
                          () =>
                            c === true
                              ? marcarRequisito(atleta.id, r.id)
                              : desmarcarRequisito(atleta.id, r.id),
                          c === true ? "Requisito cumprido!" : undefined,
                        )
                      }
                    />
                    {r.obrigatorio && (
                      <Star className="size-3.5 shrink-0 fill-sporting-gold text-sporting-gold" />
                    )}
                    <span
                      className={cn(
                        "min-w-0 flex-1",
                        r.marcado && "text-muted-foreground line-through",
                      )}
                    >
                      {r.descricao}
                      {r.marcado && r.cumpridoEm && (
                        <span className="ml-1 text-xs text-muted-foreground no-underline">
                          ({r.por}, {r.cumpridoEm})
                        </span>
                      )}
                    </span>
                    <span className="shrink-0 text-xs font-medium text-muted-foreground">
                      {r.xp} XP
                    </span>
                  </label>
                ))}
              </CardContent>
            </Card>
          ))}
        </TabsContent>

        {/* SÉRIES */}
        <TabsContent value="series" className="mt-4 space-y-5">
          <SlotsSeries
            atletaId={atleta.id}
            slots={slots}
            todasSeries={todasSeries}
            run={run}
          />
          <div>
            <h3 className="mb-2 text-sm font-semibold text-muted-foreground">
              Séries do escalão/divisão e pessoais
            </h3>
          {series.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Sem séries obrigatórias ou pessoais.
            </p>
          ) : (
            <div className="space-y-2">
              {series.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center gap-3 rounded-lg border bg-card p-3"
                >
                  <span className="flex-1 font-medium">{s.nome}</span>
                  <Badge variant="secondary">
                    {TIPO_SERIE_LABEL[s.tipo] ?? s.tipo}
                  </Badge>
                  {s.pessoal ? (
                    <Badge>Pessoal</Badge>
                  ) : (
                    <Badge variant="outline">Obrigatória</Badge>
                  )}
                  <span className="tabular-nums font-semibold">
                    DD {s.ddTotal.toFixed(1)}
                  </span>
                </div>
              ))}
            </div>
          )}
          </div>
        </TabsContent>

        {/* APRENDIZAGEM */}
        <TabsContent value="aprendizagem" className="mt-4">
          <Aprendizagem
            atletaId={atleta.id}
            aprendizagens={aprendizagens}
            saltos={saltos}
            run={run}
            pending={pending}
          />
        </TabsContent>

        {/* OBJETIVOS */}
        <TabsContent value="objetivos" className="mt-4">
          <Objetivos
            atletaId={atleta.id}
            objetivos={objetivos}
            run={run}
            pending={pending}
          />
        </TabsContent>

        {/* PROBLEMAS */}
        <TabsContent value="problemas" className="mt-4">
          <Problemas
            atletaId={atleta.id}
            problemas={problemas}
            run={run}
            pending={pending}
          />
        </TabsContent>

        {/* NOTAS */}
        <TabsContent value="notas" className="mt-4">
          <Notas
            atletaId={atleta.id}
            notas={notas}
            run={run}
            pending={pending}
          />
        </TabsContent>

        {/* ESTATÍSTICAS */}
        <TabsContent value="stats" className="mt-4">
          <Estatisticas
            niveis={niveis}
            xpTotal={xpTotal}
            medicoes={medicoes}
            temposSerie={temposSerie}
            treino={treino}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}

type RunFn = (
  fn: () => Promise<{ ok: boolean; error?: string }>,
  msg?: string,
) => void;

// --- Aprendizagem -------------------------------------------------------
function Aprendizagem({
  atletaId,
  aprendizagens,
  saltos,
  run,
  pending,
}: {
  atletaId: string;
  aprendizagens: Aprend[];
  saltos: SaltoOpt[];
  run: RunFn;
  pending: boolean;
}) {
  const [dialog, setDialog] = useState(false);
  const [edit, setEdit] = useState<Aprend | null>(null);
  const [saltoId, setSaltoId] = useState("");
  const [estado, setEstado] = useState("A_INICIAR");
  const [notas, setNotas] = useState("");

  function abrirNovo() {
    setEdit(null);
    setSaltoId("");
    setEstado("A_INICIAR");
    setNotas("");
    setDialog(true);
  }
  function abrirEdit(a: Aprend) {
    setEdit(a);
    setSaltoId(a.saltoId);
    setEstado(a.estado);
    setNotas(a.notas ?? "");
    setDialog(true);
  }
  function guardar() {
    const payload = { saltoId, estado, notas: notas.trim() || null };
    run(
      () =>
        edit
          ? atualizarAprendizagem(atletaId, edit.id, payload)
          : criarAprendizagem(atletaId, payload),
      "Guardado.",
    );
    setDialog(false);
  }

  return (
    <div>
      <div className="mb-3 flex justify-end">
        <Button size="sm" onClick={abrirNovo}>
          <Plus className="size-4" /> Salto em aprendizagem
        </Button>
      </div>
      {aprendizagens.length === 0 ? (
        <p className="text-sm text-muted-foreground">Sem saltos em aprendizagem.</p>
      ) : (
        <div className="space-y-2">
          {aprendizagens.map((a) => (
            <div
              key={a.id}
              className="flex items-center gap-3 rounded-lg border bg-card p-3"
            >
              <div className="min-w-0 flex-1">
                <div className="font-medium">{a.saltoNome}</div>
                {a.notas && (
                  <div className="text-xs text-muted-foreground">{a.notas}</div>
                )}
              </div>
              <Badge variant="secondary">
                {ESTADO_SALTO_LABEL[a.estado] ?? a.estado}
              </Badge>
              <Button
                variant="ghost"
                size="icon"
                className="size-8"
                onClick={() => abrirEdit(a)}
              >
                <Pencil className="size-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="size-8"
                onClick={() => run(() => eliminarAprendizagem(atletaId, a.id))}
              >
                <Trash2 className="size-4 text-destructive" />
              </Button>
            </div>
          ))}
        </div>
      )}

      <Dialog open={dialog} onOpenChange={setDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{edit ? "Editar" : "Novo"} salto em aprendizagem</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="grid gap-2">
              <Label>Salto</Label>
              <Select value={saltoId} onValueChange={(v) => setSaltoId(v ?? "")}>
                <SelectTrigger>
                  <SelectValue placeholder="Escolher salto..." />
                </SelectTrigger>
                <SelectContent>
                  {saltos.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.codigoFIG} · {s.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label>Estado</Label>
              <Select value={estado} onValueChange={(v) => setEstado(v ?? "A_INICIAR")}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(ESTADO_SALTO_LABEL).map(([v, l]) => (
                    <SelectItem key={v} value={v}>
                      {l}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label>Notas</Label>
              <Textarea
                rows={2}
                value={notas}
                onChange={(e) => setNotas(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialog(false)}>
              Cancelar
            </Button>
            <Button onClick={guardar} disabled={pending || !saltoId}>
              Guardar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// --- Objetivos ----------------------------------------------------------
function Objetivos({
  atletaId,
  objetivos,
  run,
  pending,
}: {
  atletaId: string;
  objetivos: Objetivo[];
  run: RunFn;
  pending: boolean;
}) {
  const [epoca, setEpoca] = useState("");
  const [descricao, setDescricao] = useState("");
  const [prazo, setPrazo] = useState("");

  function adicionar() {
    if (!epoca.trim() || !descricao.trim()) return;
    run(
      () =>
        criarObjetivo(atletaId, {
          epoca,
          descricao,
          prazo: prazo || null,
        }),
      "Objetivo criado.",
    );
    setEpoca("");
    setDescricao("");
    setPrazo("");
  }

  return (
    <div>
      <div className="mb-4 grid gap-2 rounded-lg border p-3 sm:grid-cols-[8rem_1fr_10rem_auto]">
        <Input
          placeholder="Época (ex.: 2026/27)"
          value={epoca}
          onChange={(e) => setEpoca(e.target.value)}
        />
        <Input
          placeholder="Objetivo"
          value={descricao}
          onChange={(e) => setDescricao(e.target.value)}
        />
        <Input
          type="date"
          value={prazo}
          onChange={(e) => setPrazo(e.target.value)}
        />
        <Button onClick={adicionar} disabled={pending}>
          <Plus className="size-4" /> Adicionar
        </Button>
      </div>
      {objetivos.length === 0 ? (
        <p className="text-sm text-muted-foreground">Sem objetivos.</p>
      ) : (
        <div className="space-y-2">
          {objetivos.map((o) => (
            <div
              key={o.id}
              className="flex items-center gap-3 rounded-lg border bg-card p-3"
            >
              <Checkbox
                checked={o.cumprido}
                onCheckedChange={(c) =>
                  run(() => toggleObjetivo(atletaId, o.id, c === true))
                }
              />
              <div className={cn("min-w-0 flex-1", o.cumprido && "text-muted-foreground line-through")}>
                <span className="font-medium">{o.descricao}</span>
                <span className="ml-2 text-xs text-muted-foreground">
                  {o.epoca}
                  {o.prazo ? ` · até ${o.prazo}` : ""}
                </span>
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="size-8"
                onClick={() => run(() => eliminarObjetivo(atletaId, o.id))}
              >
                <Trash2 className="size-4 text-destructive" />
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// --- Problemas ----------------------------------------------------------
function Problemas({
  atletaId,
  problemas,
  run,
  pending,
}: {
  atletaId: string;
  problemas: Problema[];
  run: RunFn;
  pending: boolean;
}) {
  const [descricao, setDescricao] = useState("");
  const [prioridade, setPrioridade] = useState("2");

  function adicionar() {
    if (!descricao.trim()) return;
    run(() => criarProblema(atletaId, { descricao, prioridade }), "Problema registado.");
    setDescricao("");
    setPrioridade("2");
  }

  return (
    <div>
      <div className="mb-4 grid gap-2 rounded-lg border p-3 sm:grid-cols-[1fr_10rem_auto]">
        <Input
          placeholder="Problema técnico"
          value={descricao}
          onChange={(e) => setDescricao(e.target.value)}
        />
        <Select value={prioridade} onValueChange={(v) => setPrioridade(v ?? "2")}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="1">Alta</SelectItem>
            <SelectItem value="2">Média</SelectItem>
            <SelectItem value="3">Baixa</SelectItem>
          </SelectContent>
        </Select>
        <Button onClick={adicionar} disabled={pending}>
          <Plus className="size-4" /> Adicionar
        </Button>
      </div>
      {problemas.length === 0 ? (
        <p className="text-sm text-muted-foreground">Sem problemas técnicos.</p>
      ) : (
        <div className="space-y-2">
          {problemas.map((p) => (
            <div
              key={p.id}
              className="flex items-center gap-3 rounded-lg border bg-card p-3"
            >
              <Checkbox
                checked={p.resolvido}
                onCheckedChange={(c) =>
                  run(() => toggleProblema(atletaId, p.id, c === true))
                }
              />
              <span
                className={cn(
                  "min-w-0 flex-1 font-medium",
                  p.resolvido && "text-muted-foreground line-through",
                )}
              >
                {p.descricao}
              </span>
              <Badge
                variant={
                  p.prioridade === 1
                    ? "default"
                    : p.prioridade === 2
                      ? "secondary"
                      : "outline"
                }
              >
                {PRIORIDADE_LABEL[p.prioridade]}
              </Badge>
              <Button
                variant="ghost"
                size="icon"
                className="size-8"
                onClick={() => run(() => eliminarProblema(atletaId, p.id))}
              >
                <Trash2 className="size-4 text-destructive" />
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// --- Notas --------------------------------------------------------------
function Notas({
  atletaId,
  notas,
  run,
  pending,
}: {
  atletaId: string;
  notas: Nota[];
  run: RunFn;
  pending: boolean;
}) {
  const [texto, setTexto] = useState("");
  function adicionar() {
    if (!texto.trim()) return;
    run(() => criarNota(atletaId, texto), "Nota adicionada.");
    setTexto("");
  }
  return (
    <div>
      <div className="mb-4 flex gap-2">
        <Textarea
          rows={2}
          placeholder="Escrever nota..."
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
        />
        <Button onClick={adicionar} disabled={pending}>
          <Check className="size-4" /> Guardar
        </Button>
      </div>
      {notas.length === 0 ? (
        <p className="text-sm text-muted-foreground">Sem notas.</p>
      ) : (
        <div className="space-y-2">
          {notas.map((n) => (
            <div key={n.id} className="rounded-lg border bg-card p-3">
              <div className="flex items-start justify-between gap-2">
                <p className="min-w-0 flex-1 whitespace-pre-wrap text-sm">
                  {n.texto}
                </p>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-7"
                  onClick={() => run(() => eliminarNota(atletaId, n.id))}
                >
                  <Trash2 className="size-3.5 text-destructive" />
                </Button>
              </div>
              <div className="mt-1 text-xs text-muted-foreground">
                {n.autor} · {n.criadaEm}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// --- Estatísticas -------------------------------------------------------
function SlotsSeries({
  atletaId,
  slots,
  todasSeries,
  run,
}: {
  atletaId: string;
  slots: SlotSerie[];
  todasSeries: SerieOpt[];
  run: RunFn;
}) {
  return (
    <div>
      <h3 className="mb-2 text-sm font-semibold text-muted-foreground">
        Séries de competição (F1–F4)
      </h3>
      <div className="grid gap-2 sm:grid-cols-2">
        {slots.map((s) => (
          <div key={s.slot} className="flex items-center gap-2">
            <span className="w-7 shrink-0 font-semibold text-sporting-green">
              F{s.slot}
            </span>
            <Select
              value={s.serieId ?? "NENHUMA"}
              onValueChange={(v) =>
                run(
                  () =>
                    definirSlotSerie(
                      atletaId,
                      s.slot,
                      !v || v === "NENHUMA" ? null : v,
                    ),
                  "Série definida.",
                )
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="Escolher série..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="NENHUMA">—</SelectItem>
                {todasSeries.map((se) => (
                  <SelectItem key={se.id} value={se.id}>
                    {se.nome}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ))}
      </div>
    </div>
  );
}

function StatCard({ titulo, valor, cor }: { titulo: string; valor: string | number; cor?: string }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{titulo}</CardTitle>
      </CardHeader>
      <CardContent className={cn("text-3xl font-bold", cor)}>{valor}</CardContent>
    </Card>
  );
}
function ChartCard({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{titulo}</CardTitle>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}
const semDados = (
  <p className="text-sm text-muted-foreground">Sem dados ainda.</p>
);

function Estatisticas({
  niveis,
  xpTotal,
  medicoes,
  temposSerie,
  treino,
}: {
  niveis: Nivel[];
  xpTotal: number;
  medicoes: PontoMedicao[];
  temposSerie: PontoMedicao[];
  treino: TreinoStats;
}) {
  const dados = niveis.map((n) => ({
    nivel: `N${n.numero}`,
    cumpridos: n.requisitos.filter((r) => r.marcado).length,
    total: n.requisitos.length,
    cor: n.cor ?? "#006633",
  }));
  const conquistados = niveis.filter((n) => n.completo).length;
  const tof = medicoes.filter((m) => m.tipo === "TOF");
  const crono = medicoes.filter((m) => m.tipo === "CRONOMETRO");
  const serieTof = temposSerie.filter((m) => m.tipo === "TOF");
  const serieCrono = temposSerie.filter((m) => m.tipo === "CRONOMETRO");

  return (
    <Tabs defaultValue="gerais">
      <TabsList>
        <TabsTrigger value="gerais">Gerais</TabsTrigger>
        <TabsTrigger value="treino">Treino</TabsTrigger>
        <TabsTrigger value="tempos">Tempos</TabsTrigger>
      </TabsList>

      <TabsContent value="gerais" className="mt-4 space-y-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard titulo="XP total" valor={xpTotal} cor="text-sporting-gold" />
          <StatCard
            titulo="Níveis conquistados"
            valor={`${conquistados}/${niveis.length}`}
            cor="text-sporting-green"
          />
          <StatCard
            titulo="Requisitos cumpridos"
            valor={niveis.reduce(
              (s, n) => s + n.requisitos.filter((r) => r.marcado).length,
              0,
            )}
          />
        </div>
        <ChartCard titulo="Requisitos cumpridos por nível">
          <GraficoNiveis dados={dados} />
        </ChartCard>
      </TabsContent>

      <TabsContent value="treino" className="mt-4 space-y-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard titulo="Treinos registados" valor={treino.treinos} />
          <StatCard
            titulo="Média de passagens / treino"
            valor={treino.mediaPassagens}
            cor="text-sporting-green"
          />
          <StatCard
            titulo="Presenças / faltas"
            valor={`${treino.presente} / ${treino.faltas}`}
          />
        </div>
        <ChartCard titulo="Nº de saltos por passagem">
          {treino.saltosPorPassagem.length ? (
            <GraficoBarras dados={treino.saltosPorPassagem} />
          ) : (
            semDados
          )}
        </ChartCard>
        <ChartCard titulo="Dificuldade (DD) por passagem">
          {treino.ddPorPassagem.length ? (
            <GraficoBarras dados={treino.ddPorPassagem} cor="#d4af37" />
          ) : (
            semDados
          )}
        </ChartCard>
      </TabsContent>

      <TabsContent value="tempos" className="mt-4 space-y-4">
        <ChartCard titulo="Séries — ToF">
          {serieTof.length ? <GraficoProgressao pontos={serieTof} /> : semDados}
        </ChartCard>
        <ChartCard titulo="Séries — Cronómetro">
          {serieCrono.length ? (
            <GraficoProgressao pontos={serieCrono} />
          ) : (
            semDados
          )}
        </ChartCard>
        <ChartCard titulo="Passagens cronometradas — ToF">
          {tof.length ? <GraficoProgressao pontos={tof} /> : semDados}
        </ChartCard>
        <ChartCard titulo="Passagens cronometradas — Cronómetro">
          {crono.length ? <GraficoProgressao pontos={crono} /> : semDados}
        </ChartCard>
      </TabsContent>
    </Tabs>
  );
}
