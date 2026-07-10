"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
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
import {
  atualizarNivel,
  criarNivel,
  eliminarNivel,
  criarRequisito,
  atualizarRequisito,
  eliminarRequisito,
} from "./actions";

type ReqDto = {
  id: string;
  tipo: string;
  obrigatorio: boolean;
  descricao: string;
  xp: number;
  saltoId: string | null;
  serieId: string | null;
  ddMinima: number | null;
  numSaltosSerie: number | null;
  saltoCodigoFIG: string | null;
  saltoNome: string | null;
  serieNome: string | null;
  serieDd: number | null;
};
type NivelDto = {
  id: string;
  numero: number;
  nome: string;
  descricao: string | null;
  cor: string | null;
  requisitos: ReqDto[];
};
type SaltoOpt = { id: string; codigoFIG: string; nome: string; dd: number };
type SerieOpt = { id: string; nome: string; ddTotal: number };

const REQ_VAZIO = {
  tipo: "SALTO",
  obrigatorio: false,
  descricao: "",
  xp: "10",
  saltoId: "",
  serieId: "",
  ddMinima: "",
  numSaltosSerie: "10",
};

function tipoLabel(tipo: string) {
  if (tipo === "SALTO") return "SALTO";
  if (tipo === "SERIE_DD") return "DD EM PROVA";
  if (tipo === "SERIE_DEFINIDA") return "SÉRIE DE TREINO";
  return tipo.toUpperCase();
}

function reqDescricao(r: ReqDto) {
  if (r.tipo === "SALTO") return r.saltoNome ?? r.descricao ?? "Salto";
  if (r.tipo === "SERIE_DEFINIDA")
    return r.serieNome ?? r.descricao ?? "Série de treino";
  if (r.tipo === "SERIE_DD") {
    const partes: string[] = [];
    if (r.ddMinima != null) partes.push(`DD ≥ ${r.ddMinima.toFixed(1)}`);
    if (r.numSaltosSerie != null) partes.push(`${r.numSaltosSerie} saltos`);
    const base = partes.length ? partes.join(" · ") : "Dificuldade em prova";
    return r.descricao && r.descricao.trim() ? `${base} · ${r.descricao}` : base;
  }
  return r.descricao || "—";
}

export function NiveisClient({
  niveis,
  saltos,
  series,
}: {
  niveis: NivelDto[];
  saltos: SaltoOpt[];
  series: SerieOpt[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  // Nível selecionado na faixa do topo
  const [selecionadoId, setSelecionadoId] = useState<string | null>(
    niveis[0]?.id ?? null,
  );
  const selecionado =
    niveis.find((n) => n.id === selecionadoId) ?? niveis[0] ?? null;

  // Dialog: editar nível
  const [nivelDialog, setNivelDialog] = useState(false);
  const [nivelAEditar, setNivelAEditar] = useState<NivelDto | null>(null);
  const [formNivel, setFormNivel] = useState({
    nome: "",
    descricao: "",
    cor: "#006633",
  });

  // Dialog: novo nível
  const proximoNumero =
    niveis.reduce((max, n) => Math.max(max, n.numero), -1) + 1;
  const [novoDialog, setNovoDialog] = useState(false);
  const [formNovo, setFormNovo] = useState({
    numero: String(proximoNumero),
    nome: `Nível ${proximoNumero}`,
    cor: "#006633",
  });

  // Dialog: requisito
  const [reqDialog, setReqDialog] = useState(false);
  const [reqNivelId, setReqNivelId] = useState<string | null>(null);
  const [reqAEditar, setReqAEditar] = useState<ReqDto | null>(null);
  const [formReq, setFormReq] = useState<typeof REQ_VAZIO>(REQ_VAZIO);

  function abrirNovoNivel() {
    setFormNovo({
      numero: String(proximoNumero),
      nome: `Nível ${proximoNumero}`,
      cor: "#006633",
    });
    setNovoDialog(true);
  }
  function guardarNovoNivel() {
    startTransition(async () => {
      const res = await criarNivel(formNovo);
      if (res.ok) {
        toast.success("Nível criado.");
        setNovoDialog(false);
        router.refresh();
      } else toast.error(res.error ?? "Erro ao criar.");
    });
  }
  function eliminarNivelHandler(n: NivelDto) {
    if (
      !confirm(
        `Eliminar o ${n.nome}? Os requisitos deste nível também são removidos.`,
      )
    )
      return;
    startTransition(async () => {
      const res = await eliminarNivel(n.id);
      if (res.ok) {
        toast.success("Nível eliminado.");
        router.refresh();
      } else toast.error(res.error ?? "Erro ao eliminar.");
    });
  }

  function abrirEditarNivel(n: NivelDto) {
    setNivelAEditar(n);
    setFormNivel({
      nome: n.nome,
      descricao: n.descricao ?? "",
      cor: n.cor ?? "#006633",
    });
    setNivelDialog(true);
  }

  function guardarNivel() {
    if (!nivelAEditar) return;
    startTransition(async () => {
      const res = await atualizarNivel(nivelAEditar.id, {
        nome: formNivel.nome,
        descricao: formNivel.descricao.trim() || null,
        cor: formNivel.cor,
      });
      if (res.ok) {
        toast.success("Nível atualizado.");
        setNivelDialog(false);
        router.refresh();
      } else {
        toast.error(res.error ?? "Erro ao guardar.");
      }
    });
  }

  // tipo: "SALTO" abre o requisito de salto; "SERIE" abre o de série
  // (com escolha DD em prova / série de treino dentro do diálogo).
  function abrirNovoReq(nivelId: string, grupo: "SALTO" | "SERIE") {
    setReqNivelId(nivelId);
    setReqAEditar(null);
    setFormReq({
      ...REQ_VAZIO,
      tipo: grupo === "SALTO" ? "SALTO" : "SERIE_DD",
    });
    setReqDialog(true);
  }

  function abrirEditarReq(r: ReqDto) {
    setReqAEditar(r);
    setReqNivelId(null);
    setFormReq({
      tipo: r.tipo,
      obrigatorio: r.obrigatorio,
      descricao: r.descricao,
      xp: String(r.xp),
      saltoId: r.saltoId ?? "",
      serieId: r.serieId ?? "",
      ddMinima: r.ddMinima != null ? String(r.ddMinima) : "",
      numSaltosSerie: r.numSaltosSerie != null ? String(r.numSaltosSerie) : "",
    });
    setReqDialog(true);
  }

  function guardarReq() {
    const payload = {
      tipo: formReq.tipo,
      obrigatorio: formReq.obrigatorio,
      descricao: formReq.descricao,
      xp: formReq.xp,
      saltoId: formReq.tipo === "SALTO" ? formReq.saltoId || null : null,
      serieId:
        formReq.tipo === "SERIE_DEFINIDA" ? formReq.serieId || null : null,
      ddMinima: formReq.tipo === "SERIE_DD" ? formReq.ddMinima || null : null,
      numSaltosSerie:
        formReq.tipo === "SERIE_DD" ? formReq.numSaltosSerie || null : null,
    };
    startTransition(async () => {
      let res;
      if (reqAEditar) {
        res = await atualizarRequisito(reqAEditar.id, payload);
      } else if (reqNivelId) {
        res = await criarRequisito(reqNivelId, payload);
      } else {
        return;
      }
      if (res.ok) {
        toast.success(reqAEditar ? "Requisito atualizado." : "Requisito criado.");
        setReqDialog(false);
        router.refresh();
      } else {
        toast.error(res.error ?? "Erro ao guardar.");
      }
    });
  }

  function eliminarReq(r: ReqDto) {
    if (!confirm("Eliminar este requisito?")) return;
    startTransition(async () => {
      const res = await eliminarRequisito(r.id);
      if (res.ok) {
        toast.success("Requisito eliminado.");
        router.refresh();
      } else {
        toast.error(res.error ?? "Erro ao eliminar.");
      }
    });
  }

  return (
    <div className="flex min-h-[calc(100svh-3rem)] flex-col gap-6">
      <PageHeader
        title="Níveis"
        description="Catálogo de todos os níveis e respetivos requisitos"
      >
        <Button onClick={abrirNovoNivel}>
          <Plus className="size-4" />
          Novo nível
        </Button>
      </PageHeader>

      {niveis.length === 0 || !selecionado ? (
        <div className="flex flex-1 items-center justify-center rounded-[14px] border border-dashed border-line">
          <p className="text-sm text-muted-foreground">
            Ainda não existem níveis. Cria o primeiro com “Novo nível”.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          {/* Faixa de níveis (topo) — badges coloridos pela cor do nível */}
          <div className="flex flex-wrap items-start gap-3">
            {niveis.map((n) => {
              const ativo = n.id === selecionado.id;
              return (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => setSelecionadoId(n.id)}
                  title={`Nível ${n.numero} · ${n.nome}`}
                  className="flex w-16 flex-col items-center gap-1"
                >
                  <span
                    className={cn(
                      "font-display flex size-14 items-center justify-center rounded-[14px] bg-gradient-to-br from-neon to-[var(--eq-green)] text-[26px] text-[#06120c] transition-transform",
                      ativo
                        ? "scale-110 ring-2 ring-gold ring-offset-2 ring-offset-background shadow-[0_0_16px_var(--eq-glow)]"
                        : "opacity-80 hover:opacity-100",
                    )}
                  >
                    {n.numero}
                  </span>
                  <span
                    className={cn(
                      "w-full truncate text-center text-[10px] leading-tight",
                      ativo ? "font-semibold text-foreground" : "text-muted-foreground",
                    )}
                  >
                    {n.nome}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Detalhe do nível selecionado */}
          {(() => {
            const n = selecionado;
            const saltosReq = n.requisitos.filter((r) => r.tipo === "SALTO");
            const seriesReq = n.requisitos.filter((r) => r.tipo !== "SALTO");
            const total = n.requisitos.length;
            const obrig = n.requisitos.filter((r) => r.obrigatorio).length;
            const xpTotal = n.requisitos.reduce((s, r) => s + r.xp, 0);

            const renderReq = (r: ReqDto) => (
              <div
                key={r.id}
                className="flex items-start justify-between gap-3 rounded-md border border-line bg-background/40 px-3 py-2"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{reqDescricao(r)}</span>
                    <span
                      className={cn(
                        "rounded px-1.5 py-0.5 text-[10px] font-semibold tracking-wide",
                        r.obrigatorio
                          ? "border border-gold/40 text-gold"
                          : "border border-line text-muted-foreground",
                      )}
                    >
                      {r.obrigatorio ? "OBRIG" : "OPC"}
                    </span>
                    <span className="font-mono text-[11px] text-muted-foreground">
                      {r.xp} XP
                    </span>
                  </div>
                  {r.tipo === "SALTO" ? (
                    (r.saltoCodigoFIG || r.saltoNome) && (
                      <div className="mt-0.5 font-mono text-xs text-muted-foreground">
                        {[r.saltoCodigoFIG, r.saltoNome]
                          .filter(Boolean)
                          .join(" · ")}
                      </div>
                    )
                  ) : r.tipo === "SERIE_DD" ? (
                    <div className="mt-0.5 font-mono text-xs text-muted-foreground">
                      {[
                        r.ddMinima != null
                          ? `DD ≥ ${r.ddMinima.toFixed(1)}`
                          : null,
                        r.numSaltosSerie != null
                          ? `${r.numSaltosSerie} saltos`
                          : null,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </div>
                  ) : (
                    <div className="mt-0.5 font-mono text-xs text-muted-foreground">
                      {tipoLabel(r.tipo)}
                    </div>
                  )}
                </div>
                <div className="flex shrink-0 gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-7"
                    onClick={() => abrirEditarReq(r)}
                    aria-label="Editar requisito"
                  >
                    <Pencil className="size-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-7"
                    onClick={() => eliminarReq(r)}
                    aria-label="Eliminar requisito"
                  >
                    <Trash2 className="size-3.5 text-destructive" />
                  </Button>
                </div>
              </div>
            );

            return (
              <section className="overflow-hidden rounded-[14px] border border-line bg-card">
                {/* Cabeçalho do nível selecionado */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
                  <div className="flex items-center gap-3">
                    <span
                      className="flex size-11 items-center justify-center rounded-md font-display text-lg font-bold text-white"
                      style={{ backgroundColor: n.cor ?? "#006633" }}
                    >
                      {n.numero}
                    </span>
                    <div>
                      <div className="font-display text-base font-semibold">
                        Nível {n.numero} · {n.nome}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        <span className="font-mono">{total}</span> requisitos ·{" "}
                        <span className="font-mono">{obrig}</span> obrigatórios ·{" "}
                        <span className="font-mono">{xpTotal}</span> XP
                        {n.descricao ? ` · ${n.descricao}` : ""}
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => abrirEditarNivel(n)}
                    >
                      <Pencil className="size-4" />
                      Editar nível
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => eliminarNivelHandler(n)}
                    >
                      <Trash2 className="size-4 text-destructive" />
                      Eliminar
                    </Button>
                  </div>
                </div>

                {/* Duas colunas: saltos | séries */}
                <div className="grid gap-4 p-4 lg:grid-cols-2">
                  {/* Coluna esquerda: saltos */}
                  <div className="flex flex-col gap-3">
                    <div className="flex items-center justify-between">
                      <h3 className="font-display text-sm font-semibold">
                        Requisitos de saltos
                      </h3>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => abrirNovoReq(n.id, "SALTO")}
                      >
                        <Plus className="size-4" />
                        Adicionar salto
                      </Button>
                    </div>
                    {saltosReq.length === 0 ? (
                      <p className="rounded-md border border-dashed border-line px-3 py-6 text-center text-sm text-muted-foreground">
                        Sem requisitos de saltos.
                      </p>
                    ) : (
                      <div className="flex flex-col gap-2">
                        {saltosReq.map(renderReq)}
                      </div>
                    )}
                  </div>

                  {/* Coluna direita: séries */}
                  <div className="flex flex-col gap-3">
                    <div className="flex items-center justify-between">
                      <h3 className="font-display text-sm font-semibold">
                        Requisitos de séries
                      </h3>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => abrirNovoReq(n.id, "SERIE")}
                      >
                        <Plus className="size-4" />
                        Adicionar série
                      </Button>
                    </div>
                    {seriesReq.length === 0 ? (
                      <p className="rounded-md border border-dashed border-line px-3 py-6 text-center text-sm text-muted-foreground">
                        Sem requisitos de séries.
                      </p>
                    ) : (
                      <div className="flex flex-col gap-2">
                        {seriesReq.map(renderReq)}
                      </div>
                    )}
                  </div>
                </div>
              </section>
            );
          })()}
        </div>
      )}

      {/* Dialog: novo nível */}
      <Dialog open={novoDialog} onOpenChange={setNovoDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Novo nível</DialogTitle>
            <DialogDescription>
              Cria um nível adicional (ex.: nível 11).
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="grid grid-cols-[6rem_1fr] gap-4">
              <div className="grid gap-2">
                <Label htmlFor="novo-num">Número</Label>
                <Input
                  id="novo-num"
                  type="number"
                  min="0"
                  value={formNovo.numero}
                  onChange={(e) =>
                    setFormNovo({ ...formNovo, numero: e.target.value })
                  }
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="novo-nome">Nome</Label>
                <Input
                  id="novo-nome"
                  value={formNovo.nome}
                  onChange={(e) =>
                    setFormNovo({ ...formNovo, nome: e.target.value })
                  }
                />
              </div>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="novo-cor">Cor do badge</Label>
              <div className="flex items-center gap-2">
                <input
                  id="novo-cor"
                  type="color"
                  value={formNovo.cor}
                  onChange={(e) =>
                    setFormNovo({ ...formNovo, cor: e.target.value })
                  }
                  className="h-9 w-12 cursor-pointer rounded border bg-transparent"
                />
                <Input
                  value={formNovo.cor}
                  onChange={(e) =>
                    setFormNovo({ ...formNovo, cor: e.target.value })
                  }
                  className="w-32 font-mono"
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setNovoDialog(false)}
              disabled={pending}
            >
              Cancelar
            </Button>
            <Button onClick={guardarNovoNivel} disabled={pending}>
              {pending ? "A criar..." : "Criar nível"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog: editar nível */}
      <Dialog open={nivelDialog} onOpenChange={setNivelDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar {nivelAEditar?.nome ?? "nível"}</DialogTitle>
            <DialogDescription>
              O número do nível é fixo (0–10).
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="nivel-nome">Nome</Label>
              <Input
                id="nivel-nome"
                value={formNivel.nome}
                onChange={(e) =>
                  setFormNivel({ ...formNivel, nome: e.target.value })
                }
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="nivel-desc">Descrição</Label>
              <Textarea
                id="nivel-desc"
                rows={2}
                value={formNivel.descricao}
                onChange={(e) =>
                  setFormNivel({ ...formNivel, descricao: e.target.value })
                }
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="nivel-cor">Cor do badge</Label>
              <div className="flex items-center gap-2">
                <input
                  id="nivel-cor"
                  type="color"
                  value={formNivel.cor}
                  onChange={(e) =>
                    setFormNivel({ ...formNivel, cor: e.target.value })
                  }
                  className="h-9 w-12 cursor-pointer rounded border bg-transparent"
                />
                <Input
                  value={formNivel.cor}
                  onChange={(e) =>
                    setFormNivel({ ...formNivel, cor: e.target.value })
                  }
                  className="w-32 font-mono"
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setNivelDialog(false)}
              disabled={pending}
            >
              Cancelar
            </Button>
            <Button onClick={guardarNivel} disabled={pending}>
              {pending ? "A guardar..." : "Guardar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog: requisito */}
      <Dialog open={reqDialog} onOpenChange={setReqDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {reqAEditar ? "Editar requisito" : "Novo requisito"}
            </DialogTitle>
            <DialogDescription>
              {formReq.tipo === "SALTO"
                ? "Escolhe o salto do catálogo."
                : "Série: dificuldade em prova OU uma série definida em treino."}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label>Tipo</Label>
                {formReq.tipo === "SALTO" ? (
                  <div className="flex h-9 items-center rounded-md border border-line bg-secondary px-3 text-sm">
                    Salto
                  </div>
                ) : (
                  <Select
                    value={formReq.tipo}
                    onValueChange={(v) =>
                      setFormReq({ ...formReq, tipo: v ?? "SERIE_DD" })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="SERIE_DD">
                        Dificuldade em prova
                      </SelectItem>
                      <SelectItem value="SERIE_DEFINIDA">
                        Série de treino
                      </SelectItem>
                    </SelectContent>
                  </Select>
                )}
              </div>
              <div className="grid gap-2">
                <Label htmlFor="req-xp">XP</Label>
                <Input
                  id="req-xp"
                  type="number"
                  min="0"
                  value={formReq.xp}
                  onChange={(e) =>
                    setFormReq({ ...formReq, xp: e.target.value })
                  }
                />
              </div>
            </div>

            {formReq.tipo === "SALTO" && (
              <div className="grid gap-2">
                <Label>Salto</Label>
                <Select
                  items={saltos.map((s) => ({
                    value: s.id,
                    label: `${s.codigoFIG} · ${s.nome}`,
                  }))}
                  value={formReq.saltoId}
                  onValueChange={(v) =>
                    setFormReq({ ...formReq, saltoId: v ?? "" })
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Escolher salto..." />
                  </SelectTrigger>
                  <SelectContent>
                    {saltos.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.codigoFIG} · {s.nome} ({s.dd.toFixed(1)})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {formReq.tipo === "SERIE_DEFINIDA" && (
              <div className="grid gap-2">
                <Label>Série (definida em treino)</Label>
                <Select
                  items={series.map((s) => ({ value: s.id, label: s.nome }))}
                  value={formReq.serieId}
                  onValueChange={(v) =>
                    setFormReq({ ...formReq, serieId: v ?? "" })
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Escolher série..." />
                  </SelectTrigger>
                  <SelectContent>
                    {series.length === 0 && (
                      <div className="px-2 py-1.5 text-sm text-muted-foreground">
                        Sem séries gerais. Cria em /Séries.
                      </div>
                    )}
                    {series.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.nome} ({s.ddTotal.toFixed(1)})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {formReq.tipo === "SERIE_DD" && (
              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="req-dd">DD mínima (em prova)</Label>
                  <Input
                    id="req-dd"
                    type="number"
                    step="0.1"
                    min="0"
                    value={formReq.ddMinima}
                    onChange={(e) =>
                      setFormReq({ ...formReq, ddMinima: e.target.value })
                    }
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="req-num">Nº de saltos</Label>
                  <Input
                    id="req-num"
                    type="number"
                    min="1"
                    value={formReq.numSaltosSerie}
                    onChange={(e) =>
                      setFormReq({
                        ...formReq,
                        numSaltosSerie: e.target.value,
                      })
                    }
                  />
                </div>
              </div>
            )}

            <div className="grid gap-2">
              <Label htmlFor="req-desc">Descrição (opcional)</Label>
              <Textarea
                id="req-desc"
                rows={2}
                value={formReq.descricao}
                onChange={(e) =>
                  setFormReq({ ...formReq, descricao: e.target.value })
                }
                placeholder="Opcional — por defeito usa o nome do salto/série"
              />
            </div>

            <label className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={formReq.obrigatorio}
                onCheckedChange={(c) =>
                  setFormReq({ ...formReq, obrigatorio: c === true })
                }
              />
              Obrigatório para subir de nível
            </label>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setReqDialog(false)}
              disabled={pending}
            >
              Cancelar
            </Button>
            <Button onClick={guardarReq} disabled={pending}>
              {pending ? "A guardar..." : "Guardar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
