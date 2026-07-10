"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Plus,
  Pencil,
  Trash2,
  Users,
  Link2,
  Trophy,
  Layers,
  Hammer,
  Search,
  ArrowUp,
  ArrowDown,
  X,
} from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogDescription,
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
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  ESPECIALIDADE_LABEL,
  GENERO_LABEL,
  EQUIPA_TIPO_LABEL,
  CATEGORIA_COMP_LABEL,
  ESCALAO_LABEL,
} from "@/lib/labels";
import { epocaAtual, epocasOpcoes } from "@/lib/semana";
import {
  criarEquipa,
  atualizarEquipa,
  eliminarEquipa,
  criarPar,
  atualizarPar,
  eliminarPar,
  guardarSerieDoPar,
  eliminarSerieDoPar,
} from "./actions";

type AtletaOpcao = {
  id: string;
  nome: string;
  escalao: string;
  genero: string | null;
};

type EquipaDto = {
  id: string;
  nome: string;
  especialidade: string;
  genero: string | null;
  escalao: string | null;
  categoria: string | null;
  epoca: string;
  tipo: string;
  membrosIds: string[];
};

type SaltoSlot = {
  saltoId: string;
  codigoFIG: string;
  nome: string;
  dd: number;
};

type ParSerie = {
  slot: number;
  nome: string;
  ddTotal: number;
  saltos: SaltoSlot[];
};

type SaltoOpt = {
  id: string;
  codigoFIG: string;
  nome: string;
  dd: number;
};

type ParDto = {
  id: string;
  epoca: string;
  escalao: string | null;
  categoria: string | null;
  atletaAId: string;
  atletaANome: string;
  atletaAEscalao: string | null;
  atletaBId: string | null;
  atletaBNome: string | null;
  atletaBEscalao: string | null;
  parceiroExterno: string | null;
  clubeExterno: string | null;
  notas: string | null;
  series: ParSerie[];
};

type RunFn = (
  fn: () => Promise<{ ok: boolean; error?: string }>,
  msg?: string,
) => void;

const NENHUM = "NENHUM";
const ESPECIALIDADES = Object.keys(ESPECIALIDADE_LABEL);
const TIPOS = Object.keys(EQUIPA_TIPO_LABEL);
const ESCALOES = Object.keys(ESCALAO_LABEL);
const CATEGORIAS = Object.keys(CATEGORIA_COMP_LABEL);

const EQUIPA_VAZIA = {
  nome: "",
  especialidade: "TRI",
  tipo: "CN",
  genero: NENHUM,
  escalao: NENHUM,
  categoria: NENHUM,
  epoca: epocaAtual(),
};

const PAR_VAZIO = {
  atletaAId: "",
  parceiro: "CLUBE" as "CLUBE" | "EXTERNO",
  atletaBId: "",
  parceiroExterno: "",
  clubeExterno: "",
  epoca: epocaAtual(),
  escalao: NENHUM,
  categoria: NENHUM,
  notas: "",
};

function Panel({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-[14px] border border-line bg-card">{children}</div>
  );
}

function membrosOk(tipo: string, n: number): boolean {
  if (tipo === "CN") return n >= 3 && n <= 4;
  if (tipo === "TACA_PORTUGAL") return n === 5;
  return true;
}

function escalaoTexto(escalao: string | null): string {
  if (!escalao) return "—";
  return ESCALAO_LABEL[escalao] ?? escalao;
}

export function EquipasClient({
  atletas,
  equipas,
  pares,
  saltos,
}: {
  atletas: AtletaOpcao[];
  equipas: EquipaDto[];
  pares: ParDto[];
  saltos: SaltoOpt[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const run: RunFn = (fn, msg) =>
    startTransition(async () => {
      const r = await fn();
      if (r.ok) {
        if (msg) toast.success(msg);
        router.refresh();
      } else toast.error(r.error ?? "Erro.");
    });
  const epocas = useMemo(() => epocasOpcoes(), []);
  const nomeMap = useMemo(
    () => new Map(atletas.map((a) => [a.id, a.nome])),
    [atletas],
  );

  // ---- Equipas ----
  const [eqDialog, setEqDialog] = useState(false);
  const [eqEditar, setEqEditar] = useState<EquipaDto | null>(null);
  const [eqForm, setEqForm] = useState<typeof EQUIPA_VAZIA>(EQUIPA_VAZIA);
  const [eqMembros, setEqMembros] = useState<string[]>([]);

  function abrirNovaEquipa() {
    setEqEditar(null);
    setEqForm(EQUIPA_VAZIA);
    setEqMembros([]);
    setEqDialog(true);
  }
  function abrirEdicaoEquipa(e: EquipaDto) {
    setEqEditar(e);
    setEqForm({
      nome: e.nome,
      especialidade: e.especialidade,
      tipo: e.tipo,
      genero: e.genero ?? NENHUM,
      escalao: e.escalao ?? NENHUM,
      categoria: e.categoria ?? NENHUM,
      epoca: e.epoca,
    });
    setEqMembros(e.membrosIds);
    setEqDialog(true);
  }
  function toggleMembro(id: string) {
    setEqMembros((prev) =>
      prev.includes(id) ? prev.filter((m) => m !== id) : [...prev, id],
    );
  }
  function guardarEquipa() {
    if (eqMembros.length === 0) {
      toast.error("Seleciona pelo menos um membro.");
      return;
    }
    if (!membrosOk(eqForm.tipo, eqMembros.length)) {
      const alvo = eqForm.tipo === "CN" ? "3 a 4" : "5";
      toast.warning(
        `Aviso: ${EQUIPA_TIPO_LABEL[eqForm.tipo]} costuma ter ${alvo} membros (tens ${eqMembros.length}).`,
      );
    }
    const payload = {
      nome: eqForm.nome,
      especialidade: eqForm.especialidade,
      tipo: eqForm.tipo,
      genero: eqForm.genero === NENHUM ? null : eqForm.genero,
      escalao: eqForm.escalao === NENHUM ? null : eqForm.escalao,
      categoria: eqForm.categoria === NENHUM ? null : eqForm.categoria,
      epoca: eqForm.epoca,
      membrosIds: eqMembros,
    };
    startTransition(async () => {
      const res = eqEditar
        ? await atualizarEquipa(eqEditar.id, payload)
        : await criarEquipa(payload);
      if (res.ok) {
        toast.success(eqEditar ? "Equipa atualizada." : "Equipa criada.");
        setEqDialog(false);
        router.refresh();
      } else toast.error(res.error ?? "Erro ao guardar.");
    });
  }
  function eliminarEquipaFn(e: EquipaDto) {
    if (!confirm(`Eliminar a equipa "${e.nome}"?`)) return;
    startTransition(async () => {
      const res = await eliminarEquipa(e.id);
      if (res.ok) {
        toast.success("Equipa eliminada.");
        router.refresh();
      } else toast.error(res.error ?? "Erro ao eliminar.");
    });
  }

  // ---- Pares ----
  const [parDialog, setParDialog] = useState(false);
  const [parEditar, setParEditar] = useState<ParDto | null>(null);
  const [parForm, setParForm] = useState<typeof PAR_VAZIO>(PAR_VAZIO);

  // Séries de sincro do par
  const [seriesParId, setSeriesParId] = useState<string | null>(null);
  const seriesPar = useMemo(
    () => pares.find((p) => p.id === seriesParId) ?? null,
    [pares, seriesParId],
  );

  function abrirNovoPar() {
    setParEditar(null);
    setParForm(PAR_VAZIO);
    setParDialog(true);
  }
  function abrirEdicaoPar(p: ParDto) {
    setParEditar(p);
    setParForm({
      atletaAId: p.atletaAId,
      parceiro: p.atletaBId ? "CLUBE" : "EXTERNO",
      atletaBId: p.atletaBId ?? "",
      parceiroExterno: p.parceiroExterno ?? "",
      clubeExterno: p.clubeExterno ?? "",
      epoca: p.epoca,
      escalao: p.escalao ?? NENHUM,
      categoria: p.categoria ?? NENHUM,
      notas: p.notas ?? "",
    });
    setParDialog(true);
  }
  function guardarPar() {
    const payload = {
      atletaAId: parForm.atletaAId,
      atletaBId: parForm.parceiro === "CLUBE" ? parForm.atletaBId || null : null,
      parceiroExterno:
        parForm.parceiro === "EXTERNO" ? parForm.parceiroExterno.trim() || null : null,
      clubeExterno:
        parForm.parceiro === "EXTERNO" ? parForm.clubeExterno.trim() || null : null,
      epoca: parForm.epoca,
      escalao: parForm.escalao === NENHUM ? null : parForm.escalao,
      categoria: parForm.categoria === NENHUM ? null : parForm.categoria,
      notas: parForm.notas.trim() || null,
    };
    startTransition(async () => {
      const res = parEditar
        ? await atualizarPar(parEditar.id, payload)
        : await criarPar(payload);
      if (res.ok) {
        toast.success(parEditar ? "Par atualizado." : "Par criado.");
        setParDialog(false);
        router.refresh();
      } else toast.error(res.error ?? "Erro ao guardar.");
    });
  }
  function eliminarParFn(p: ParDto) {
    const desc = `${p.atletaANome} / ${p.atletaBNome ?? p.parceiroExterno ?? "?"}`;
    if (!confirm(`Eliminar o par "${desc}"?`)) return;
    startTransition(async () => {
      const res = await eliminarPar(p.id);
      if (res.ok) {
        toast.success("Par eliminado.");
        router.refresh();
      } else toast.error(res.error ?? "Erro ao eliminar.");
    });
  }

  return (
    <div>
      <PageHeader
        title="Equipas"
        description="Equipas de competição e pares de sincronizado"
      />

      <Tabs defaultValue="equipas">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <TabsList>
            <TabsTrigger value="equipas">
              <Users className="size-4" />
              Equipas
            </TabsTrigger>
            <TabsTrigger value="pares">
              <Link2 className="size-4" />
              Pares (TRS)
            </TabsTrigger>
          </TabsList>
        </div>

        {/* ===================== EQUIPAS ===================== */}
        <TabsContent value="equipas">
          <div className="mb-4 flex justify-end">
            <Button onClick={abrirNovaEquipa}>
              <Plus className="size-4" />
              Nova equipa
            </Button>
          </div>

          {equipas.length === 0 ? (
            <div className="rounded-[14px] border border-line bg-card py-12 text-center text-sm text-muted-foreground">
              Ainda não há equipas.
            </div>
          ) : (
            <div className="grid gap-3.5 md:grid-cols-2 xl:grid-cols-3">
              {equipas.map((e) => {
                const ok = membrosOk(e.tipo, e.membrosIds.length);
                return (
                  <Panel key={e.id}>
                    <div className="group p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-display truncate text-[16px] uppercase">
                            {e.nome}
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5 font-mono text-[10px] text-muted-foreground">
                            <span className="text-neon">
                              {ESPECIALIDADE_LABEL[e.especialidade] ??
                                e.especialidade}
                            </span>
                            <span>·</span>
                            <span>{e.epoca}</span>
                          </div>
                        </div>
                        <div className="flex shrink-0 gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                          <button
                            onClick={() => abrirEdicaoEquipa(e)}
                            aria-label="Editar"
                            className="flex size-7 items-center justify-center rounded-md bg-secondary text-muted-foreground hover:text-foreground"
                          >
                            <Pencil className="size-3.5" />
                          </button>
                          <button
                            onClick={() => eliminarEquipaFn(e)}
                            aria-label="Eliminar"
                            className="flex size-7 items-center justify-center rounded-md bg-secondary text-destructive hover:bg-destructive/10"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap gap-1.5">
                        <Badge variant="outline">
                          {EQUIPA_TIPO_LABEL[e.tipo] ?? e.tipo}
                        </Badge>
                        {e.escalao && (
                          <Badge variant="secondary">
                            {ESCALAO_LABEL[e.escalao] ?? e.escalao}
                          </Badge>
                        )}
                        {e.categoria && (
                          <Badge variant="secondary">
                            {CATEGORIA_COMP_LABEL[e.categoria] ?? e.categoria}
                          </Badge>
                        )}
                        {e.genero && (
                          <Badge variant="secondary">
                            {GENERO_LABEL[e.genero] ?? e.genero}
                          </Badge>
                        )}
                        <Badge variant={ok ? "secondary" : "destructive"}>
                          {e.membrosIds.length}{" "}
                          {e.membrosIds.length === 1 ? "membro" : "membros"}
                        </Badge>
                      </div>

                      <div className="mt-3 border-t border-line pt-3 text-[12px] text-muted-foreground">
                        {e.membrosIds.length === 0
                          ? "Sem membros."
                          : e.membrosIds
                              .map((id) => nomeMap.get(id) ?? "—")
                              .join(", ")}
                      </div>
                    </div>
                  </Panel>
                );
              })}
            </div>
          )}
          <p className="mt-3 font-mono text-[11px] text-muted-foreground">
            {equipas.length} {equipas.length === 1 ? "equipa" : "equipas"}
          </p>
        </TabsContent>

        {/* ===================== PARES ===================== */}
        <TabsContent value="pares">
          <div className="mb-4 flex justify-end">
            <Button onClick={abrirNovoPar}>
              <Plus className="size-4" />
              Novo par
            </Button>
          </div>

          {pares.length === 0 ? (
            <div className="rounded-[14px] border border-line bg-card py-12 text-center text-sm text-muted-foreground">
              Ainda não há pares.
            </div>
          ) : (
            <div className="grid gap-3.5 md:grid-cols-2 xl:grid-cols-3">
              {pares.map((p) => {
                const externo = !p.atletaBNome;
                const nomeB = p.atletaBNome ?? p.parceiroExterno ?? "—";
                const escalaoBTexto = externo
                  ? p.clubeExterno
                    ? `Externo · ${p.clubeExterno}`
                    : "Externo"
                  : escalaoTexto(p.atletaBEscalao);
                const escaloesDiferentes =
                  !externo &&
                  !!p.atletaAEscalao &&
                  !!p.atletaBEscalao &&
                  p.atletaAEscalao !== p.atletaBEscalao;
                return (
                  <Panel key={p.id}>
                    <div className="group p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          {/* Elemento A */}
                          <div className="font-display truncate text-[15px] uppercase">
                            {p.atletaANome}
                          </div>
                          <div className="font-mono text-[10px] text-muted-foreground">
                            {escalaoTexto(p.atletaAEscalao)}
                          </div>
                          {/* Elemento B */}
                          <div className="mt-2 flex items-center gap-1.5">
                            <Link2 className="size-3.5 shrink-0 text-neon" />
                            <span className="truncate font-display text-[13px] uppercase">
                              {nomeB}
                            </span>
                            {externo && (
                              <span className="font-mono text-[9px] text-gold">
                                EXT
                              </span>
                            )}
                          </div>
                          <div className="ml-5 font-mono text-[10px] text-muted-foreground">
                            {escalaoBTexto}
                          </div>
                        </div>
                        <div className="flex shrink-0 gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                          <button
                            onClick={() => abrirEdicaoPar(p)}
                            aria-label="Editar"
                            className="flex size-7 items-center justify-center rounded-md bg-secondary text-muted-foreground hover:text-foreground"
                          >
                            <Pencil className="size-3.5" />
                          </button>
                          <button
                            onClick={() => eliminarParFn(p)}
                            aria-label="Eliminar"
                            className="flex size-7 items-center justify-center rounded-md bg-secondary text-destructive hover:bg-destructive/10"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Escalão onde o par compete */}
                      <div className="mt-3">
                        <span className="inline-flex items-center gap-1 rounded-md border border-neon/40 bg-neon/10 px-2 py-0.5 font-mono text-[10px] text-neon">
                          <Trophy className="size-3" />
                          Compete em: {escalaoTexto(p.escalao)}
                        </span>
                        {escaloesDiferentes && (
                          <p className="mt-1 font-mono text-[10px] text-muted-foreground">
                            Escalões diferentes — compete no escalão do par.
                          </p>
                        )}
                      </div>

                      <div className="mt-3 flex flex-wrap gap-1.5">
                        <Badge variant="outline">{p.epoca}</Badge>
                        {p.categoria && (
                          <Badge variant="secondary">
                            {CATEGORIA_COMP_LABEL[p.categoria] ?? p.categoria}
                          </Badge>
                        )}
                      </div>

                      {/* Séries de sincro */}
                      <div className="mt-3 border-t border-line pt-3">
                        <div className="mb-2 flex items-center justify-between">
                          <span className="font-mono text-[10px] tracking-wide text-muted-foreground">
                            SÉRIES DE SINCRO
                          </span>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setSeriesParId(p.id)}
                          >
                            <Layers className="size-4" /> Séries de sincro
                          </Button>
                        </div>
                        {p.series.length === 0 ? (
                          <p className="font-mono text-[11px] text-muted-foreground">
                            Sem séries de sincro.
                          </p>
                        ) : (
                          <div className="space-y-1.5">
                            {p.series.map((s) => (
                              <div
                                key={s.slot}
                                className="rounded-[10px] border border-line px-2.5 py-1.5"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-display text-[13px] text-neon">
                                    F{s.slot}
                                  </span>
                                  <span className="truncate font-medium text-[12px]">
                                    {s.nome}
                                  </span>
                                  <span className="ml-auto shrink-0 font-display text-[12px] text-neon-ink">
                                    DD {s.ddTotal.toFixed(1)}
                                  </span>
                                </div>
                                {s.saltos.length > 0 && (
                                  <div className="mt-1 truncate font-mono text-[10px] text-muted-foreground">
                                    {s.saltos.map((x) => x.codigoFIG).join(" · ")}
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {p.notas && (
                        <div className="mt-3 border-t border-line pt-3 text-[12px] text-muted-foreground">
                          {p.notas}
                        </div>
                      )}
                    </div>
                  </Panel>
                );
              })}
            </div>
          )}
          <p className="mt-3 font-mono text-[11px] text-muted-foreground">
            {pares.length} {pares.length === 1 ? "par" : "pares"}
          </p>
        </TabsContent>
      </Tabs>

      {/* ===================== DIALOG EQUIPA ===================== */}
      <Dialog open={eqDialog} onOpenChange={setEqDialog}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {eqEditar ? "Editar equipa" : "Nova equipa"}
            </DialogTitle>
            <DialogDescription>
              CN tem 3-4 membros; Taça de Portugal tem 5.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="eq-nome">Nome</Label>
              <Input
                id="eq-nome"
                value={eqForm.nome}
                onChange={(e) => setEqForm({ ...eqForm, nome: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label>Especialidade</Label>
                <Select
                  value={eqForm.especialidade}
                  onValueChange={(v) =>
                    setEqForm({ ...eqForm, especialidade: v ?? "TRI" })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ESPECIALIDADES.map((s) => (
                      <SelectItem key={s} value={s}>
                        {ESPECIALIDADE_LABEL[s]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label>Tipo</Label>
                <Select
                  value={eqForm.tipo}
                  onValueChange={(v) => setEqForm({ ...eqForm, tipo: v ?? "CN" })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {TIPOS.map((t) => (
                      <SelectItem key={t} value={t}>
                        {EQUIPA_TIPO_LABEL[t]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-4">
              <div className="grid gap-2">
                <Label>Época</Label>
                <Select
                  value={eqForm.epoca}
                  onValueChange={(v) =>
                    setEqForm({ ...eqForm, epoca: v ?? epocaAtual() })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {epocas.map((ep) => (
                      <SelectItem key={ep} value={ep}>
                        {ep}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label>Escalão</Label>
                <Select
                  value={eqForm.escalao}
                  onValueChange={(v) =>
                    setEqForm({ ...eqForm, escalao: v ?? NENHUM })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NENHUM}>—</SelectItem>
                    {ESCALOES.map((s) => (
                      <SelectItem key={s} value={s}>
                        {ESCALAO_LABEL[s]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label>Género</Label>
                <Select
                  value={eqForm.genero}
                  onValueChange={(v) =>
                    setEqForm({ ...eqForm, genero: v ?? NENHUM })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NENHUM}>—</SelectItem>
                    {Object.entries(GENERO_LABEL).map(([v, l]) => (
                      <SelectItem key={v} value={v}>
                        {l}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid gap-2">
              <Label>Categoria</Label>
              <Select
                value={eqForm.categoria}
                onValueChange={(v) =>
                  setEqForm({ ...eqForm, categoria: v ?? NENHUM })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NENHUM}>—</SelectItem>
                  {CATEGORIAS.filter((c) => !c.startsWith("NIVEL_")).map((c) => (
                    <SelectItem key={c} value={c}>
                      {CATEGORIA_COMP_LABEL[c]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-2">
              <div className="flex items-center justify-between">
                <Label>Membros</Label>
                <span className="font-mono text-[11px] text-muted-foreground">
                  {eqMembros.length} selecionados
                </span>
              </div>
              {atletas.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Não há atletas ativos.
                </p>
              ) : (
                <div className="max-h-56 overflow-y-auto rounded-[10px] border border-line">
                  {atletas.map((a) => {
                    const checked = eqMembros.includes(a.id);
                    return (
                      <label
                        key={a.id}
                        className={cn(
                          "flex cursor-pointer items-center gap-3 border-b border-line px-3 py-2 text-sm last:border-b-0 hover:bg-secondary",
                          checked && "bg-secondary",
                        )}
                      >
                        <Checkbox
                          checked={checked}
                          onCheckedChange={() => toggleMembro(a.id)}
                        />
                        <span className="flex-1">{a.nome}</span>
                        <span className="font-mono text-[10px] text-muted-foreground">
                          {ESCALAO_LABEL[a.escalao] ?? a.escalao}
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setEqDialog(false)}
              disabled={pending}
            >
              Cancelar
            </Button>
            <Button onClick={guardarEquipa} disabled={pending}>
              {pending ? "A guardar..." : "Guardar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ===================== DIALOG PAR ===================== */}
      <Dialog open={parDialog} onOpenChange={setParDialog}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{parEditar ? "Editar par" : "Novo par"}</DialogTitle>
            <DialogDescription>
              Par de sincronizado: um atleta do clube + parceiro (clube ou
              externo).
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="grid gap-2">
              <Label>Atleta</Label>
              <Select
                items={[
                  { value: NENHUM, label: "—" },
                  ...atletas.map((a) => ({ value: a.id, label: a.nome })),
                ]}
                value={parForm.atletaAId || NENHUM}
                onValueChange={(v) =>
                  setParForm({ ...parForm, atletaAId: v === NENHUM ? "" : (v ?? "") })
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Seleciona o atleta" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NENHUM}>—</SelectItem>
                  {atletas.map((a) => (
                    <SelectItem key={a.id} value={a.id}>
                      {a.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-2">
              <Label>Parceiro</Label>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setParForm({ ...parForm, parceiro: "CLUBE" })}
                  className={cn(
                    "flex-1 rounded-lg border px-3 py-2 text-[12px] font-bold transition-colors",
                    parForm.parceiro === "CLUBE"
                      ? "border-neon bg-neon text-[#06120c]"
                      : "border-line bg-card text-muted-foreground hover:border-neon",
                  )}
                >
                  Atleta do clube
                </button>
                <button
                  type="button"
                  onClick={() => setParForm({ ...parForm, parceiro: "EXTERNO" })}
                  className={cn(
                    "flex-1 rounded-lg border px-3 py-2 text-[12px] font-bold transition-colors",
                    parForm.parceiro === "EXTERNO"
                      ? "border-neon bg-neon text-[#06120c]"
                      : "border-line bg-card text-muted-foreground hover:border-neon",
                  )}
                >
                  Externo
                </button>
              </div>
            </div>

            {parForm.parceiro === "CLUBE" ? (
              <div className="grid gap-2">
                <Label>Parceiro (atleta do clube)</Label>
                <Select
                  items={[
                    { value: NENHUM, label: "—" },
                    ...atletas
                      .filter((a) => a.id !== parForm.atletaAId)
                      .map((a) => ({ value: a.id, label: a.nome })),
                  ]}
                  value={parForm.atletaBId || NENHUM}
                  onValueChange={(v) =>
                    setParForm({
                      ...parForm,
                      atletaBId: v === NENHUM ? "" : (v ?? ""),
                    })
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Seleciona o parceiro" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NENHUM}>—</SelectItem>
                    {atletas
                      .filter((a) => a.id !== parForm.atletaAId)
                      .map((a) => (
                        <SelectItem key={a.id} value={a.id}>
                          {a.nome}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="par-ext-nome">Nome do parceiro</Label>
                  <Input
                    id="par-ext-nome"
                    value={parForm.parceiroExterno}
                    onChange={(e) =>
                      setParForm({ ...parForm, parceiroExterno: e.target.value })
                    }
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="par-ext-clube">Clube</Label>
                  <Input
                    id="par-ext-clube"
                    value={parForm.clubeExterno}
                    onChange={(e) =>
                      setParForm({ ...parForm, clubeExterno: e.target.value })
                    }
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-3 gap-4">
              <div className="grid gap-2">
                <Label>Época</Label>
                <Select
                  value={parForm.epoca}
                  onValueChange={(v) =>
                    setParForm({ ...parForm, epoca: v ?? epocaAtual() })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {epocas.map((ep) => (
                      <SelectItem key={ep} value={ep}>
                        {ep}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label>Escalão</Label>
                <Select
                  value={parForm.escalao}
                  onValueChange={(v) =>
                    setParForm({ ...parForm, escalao: v ?? NENHUM })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NENHUM}>—</SelectItem>
                    {ESCALOES.map((s) => (
                      <SelectItem key={s} value={s}>
                        {ESCALAO_LABEL[s]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label>Categoria</Label>
                <Select
                  value={parForm.categoria}
                  onValueChange={(v) =>
                    setParForm({ ...parForm, categoria: v ?? NENHUM })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NENHUM}>—</SelectItem>
                    {CATEGORIAS.filter((c) => !c.startsWith("NIVEL_")).map((c) => (
                      <SelectItem key={c} value={c}>
                        {CATEGORIA_COMP_LABEL[c]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="par-notas">Notas (opcional)</Label>
              <Textarea
                id="par-notas"
                value={parForm.notas}
                onChange={(e) =>
                  setParForm({ ...parForm, notas: e.target.value })
                }
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setParDialog(false)}
              disabled={pending}
            >
              Cancelar
            </Button>
            <Button onClick={guardarPar} disabled={pending}>
              {pending ? "A guardar..." : "Guardar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ===================== SÉRIES DE SINCRO DO PAR ===================== */}
      <SeriesDoPar
        par={seriesPar}
        saltos={saltos}
        onClose={() => setSeriesParId(null)}
        run={run}
        pending={pending}
      />
    </div>
  );
}

// --- Séries de sincro do par (slots F1–F4, construídas no par) -----------
function SeriesDoPar({
  par,
  saltos,
  onClose,
  run,
  pending,
}: {
  par: ParDto | null;
  saltos: SaltoOpt[];
  onClose: () => void;
  run: RunFn;
  pending: boolean;
}) {
  const SLOTS = [1, 2, 3, 4];
  const [construtor, setConstrutor] = useState<number | null>(null);
  const [nome, setNome] = useState("");
  const [selecionados, setSelecionados] = useState<SaltoSlot[]>([]);
  const [query, setQuery] = useState("");

  const ddTotal = useMemo(
    () => Math.round(selecionados.reduce((s, x) => s + x.dd, 0) * 10) / 10,
    [selecionados],
  );
  const disponiveis = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return saltos;
    return saltos.filter((s) =>
      [s.codigoFIG, s.nome].join(" ").toLowerCase().includes(q),
    );
  }, [saltos, query]);

  function serieDoSlot(slot: number): ParSerie | null {
    return par?.series.find((s) => s.slot === slot) ?? null;
  }
  function abrirConstrutor(slot: number) {
    const s = serieDoSlot(slot);
    setConstrutor(slot);
    setNome(s?.nome ?? "");
    setSelecionados(s ? s.saltos.map((x) => ({ ...x })) : []);
    setQuery("");
  }
  function adicionar(s: SaltoOpt) {
    setSelecionados((prev) => [
      ...prev,
      { saltoId: s.id, codigoFIG: s.codigoFIG, nome: s.nome, dd: s.dd },
    ]);
  }
  function remover(i: number) {
    setSelecionados((prev) => prev.filter((_, idx) => idx !== i));
  }
  function mover(i: number, dir: -1 | 1) {
    setSelecionados((prev) => {
      const j = i + dir;
      if (j < 0 || j >= prev.length) return prev;
      const copia = [...prev];
      [copia[i], copia[j]] = [copia[j], copia[i]];
      return copia;
    });
  }
  function guardarConstrutor() {
    if (!par || construtor == null || selecionados.length === 0) return;
    run(
      () =>
        guardarSerieDoPar(par.id, {
          slot: construtor,
          nome: nome.trim() || undefined,
          saltoIds: selecionados.map((s) => s.saltoId),
        }),
      "Série de sincro guardada.",
    );
    setConstrutor(null);
  }

  return (
    <>
      <Dialog open={par != null} onOpenChange={(o) => !o && onClose()}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Séries de sincro</DialogTitle>
            <DialogDescription>
              {par
                ? `${par.atletaANome} / ${par.atletaBNome ?? par.parceiroExterno ?? "—"} · séries construídas no par (F1–F4).`
                : ""}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            {SLOTS.map((slot) => {
              const s = serieDoSlot(slot);
              return (
                <div
                  key={slot}
                  className="rounded-[14px] border border-line bg-card p-4"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-display text-[20px] text-neon">
                      F{slot}
                    </span>
                    {!s && (
                      <span className="font-mono text-[10px] text-muted-foreground">
                        VAZIO
                      </span>
                    )}
                  </div>

                  <div className="mt-2 min-h-[44px]">
                    {!s ? (
                      <p className="text-sm text-muted-foreground">
                        Sem série definida.
                      </p>
                    ) : (
                      <div>
                        <div className="font-medium">{s.nome}</div>
                        <div className="font-mono text-[11px] text-muted-foreground">
                          {s.saltos.length} saltos ·{" "}
                          <span className="font-display text-neon-ink">
                            DD {s.ddTotal.toFixed(1)}
                          </span>
                        </div>
                        {s.saltos.length > 0 && (
                          <div className="mt-1 truncate font-mono text-[10px] text-muted-foreground">
                            {s.saltos.map((x) => x.codigoFIG).join(" · ")}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={pending}
                      onClick={() => abrirConstrutor(slot)}
                    >
                      <Hammer className="size-4" /> Construir
                    </Button>
                    {s && par && (
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={pending}
                        onClick={() =>
                          run(
                            () => eliminarSerieDoPar(par.id, slot),
                            "Série limpa.",
                          )
                        }
                      >
                        <Trash2 className="size-4 text-destructive" /> Limpar
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </DialogContent>
      </Dialog>

      {/* Construtor de série de sincro */}
      <Dialog
        open={construtor != null}
        onOpenChange={(o) => !o && setConstrutor(null)}
      >
        <DialogContent className="sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>
              Construir série {construtor != null ? `F${construtor}` : ""}
            </DialogTitle>
            <DialogDescription>Rotina até 10 saltos.</DialogDescription>
          </DialogHeader>

          <div className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="serie-par-nome">Nome (opcional)</Label>
              <Input
                id="serie-par-nome"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                placeholder={
                  construtor != null ? `F${construtor} sincro` : "Nome da série"
                }
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col rounded-md border border-line">
                <div className="border-b border-line p-2">
                  <div className="relative">
                    <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      placeholder="Procurar salto..."
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      className="pl-8"
                    />
                  </div>
                </div>
                <div className="max-h-64 overflow-y-auto p-1">
                  {disponiveis.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => adicionar(s)}
                      className="flex w-full items-center justify-between gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-accent hover:text-accent-foreground"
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
                  {disponiveis.length === 0 && (
                    <p className="p-3 text-center text-sm text-muted-foreground">
                      Sem resultados.
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-col rounded-md border border-line">
                <div className="flex items-center justify-between border-b border-line p-2 text-sm font-medium">
                  <span
                    className={cn(
                      "tabular-nums",
                      selecionados.length === 10
                        ? "text-neon-ink"
                        : selecionados.length > 10
                          ? "text-[var(--eq-danger)]"
                          : "text-gold",
                    )}
                  >
                    {selecionados.length}/10 saltos
                  </span>
                  <span className="tabular-nums">
                    DD total:{" "}
                    <span className="font-display text-neon-ink">
                      {ddTotal.toFixed(1)}
                    </span>
                  </span>
                </div>
                <div className="max-h-64 overflow-y-auto p-1">
                  {selecionados.length === 0 ? (
                    <p className="p-3 text-center text-sm text-muted-foreground">
                      Clica nos saltos à esquerda para adicionar.
                    </p>
                  ) : (
                    selecionados.map((s, i) => (
                      <div
                        key={`${s.saltoId}-${i}`}
                        className="flex items-center gap-1 rounded px-2 py-1 text-sm"
                      >
                        <span className="w-5 shrink-0 text-xs text-muted-foreground">
                          {i + 1}.
                        </span>
                        <span className="min-w-0 flex-1 truncate">
                          <span className="font-mono text-xs text-muted-foreground">
                            {s.codigoFIG}
                          </span>{" "}
                          {s.nome}
                        </span>
                        <span className="shrink-0 tabular-nums text-muted-foreground">
                          {s.dd.toFixed(1)}
                        </span>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-7"
                          onClick={() => mover(i, -1)}
                          disabled={i === 0}
                          aria-label="Subir"
                        >
                          <ArrowUp className="size-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-7"
                          onClick={() => mover(i, 1)}
                          disabled={i === selecionados.length - 1}
                          aria-label="Descer"
                        >
                          <ArrowDown className="size-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-7"
                          onClick={() => remover(i)}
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
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setConstrutor(null)}
              disabled={pending}
            >
              Cancelar
            </Button>
            <Button
              onClick={guardarConstrutor}
              disabled={pending || selecionados.length === 0}
            >
              {pending ? "A guardar..." : "Guardar série"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
