"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, Star, Rows3, ListOrdered } from "lucide-react";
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
  ddMinima: number | null;
  numSaltosSerie: number | null;
  saltoNome: string | null;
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

const REQ_VAZIO = {
  tipo: "SALTO",
  obrigatorio: false,
  descricao: "",
  xp: "10",
  saltoId: "",
  ddMinima: "",
  numSaltosSerie: "10",
};

export function NiveisClient({
  niveis,
  saltos,
}: {
  niveis: NivelDto[];
  saltos: SaltoOpt[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [selId, setSelId] = useState<string | null>(null);

  const sel = niveis.find((n) => n.id === selId) ?? null;

  // Dialog: editar nível
  const [nivelDialog, setNivelDialog] = useState(false);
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
  function eliminarNivelHandler() {
    if (!sel) return;
    if (
      !confirm(
        `Eliminar o ${sel.nome}? Os requisitos deste nível também são removidos.`,
      )
    )
      return;
    startTransition(async () => {
      const res = await eliminarNivel(sel.id);
      if (res.ok) {
        toast.success("Nível eliminado.");
        setSelId(null);
        router.refresh();
      } else toast.error(res.error ?? "Erro ao eliminar.");
    });
  }

  function abrirEditarNivel() {
    if (!sel) return;
    setFormNivel({
      nome: sel.nome,
      descricao: sel.descricao ?? "",
      cor: sel.cor ?? "#006633",
    });
    setNivelDialog(true);
  }

  function guardarNivel() {
    if (!sel) return;
    startTransition(async () => {
      const res = await atualizarNivel(sel.id, {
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

  function abrirNovoReq(tipo: "SALTO" | "SERIE_DD") {
    setReqAEditar(null);
    setFormReq({ ...REQ_VAZIO, tipo });
    setReqDialog(true);
  }

  function abrirEditarReq(r: ReqDto) {
    setReqAEditar(r);
    setFormReq({
      tipo: r.tipo === "SERIE_DD" ? "SERIE_DD" : "SALTO",
      obrigatorio: r.obrigatorio,
      descricao: r.descricao,
      xp: String(r.xp),
      saltoId: r.saltoId ?? "",
      ddMinima: r.ddMinima != null ? String(r.ddMinima) : "",
      numSaltosSerie: r.numSaltosSerie != null ? String(r.numSaltosSerie) : "",
    });
    setReqDialog(true);
  }

  function guardarReq() {
    if (!sel) return;
    const payload = {
      tipo: formReq.tipo,
      obrigatorio: formReq.obrigatorio,
      descricao: formReq.descricao,
      xp: formReq.xp,
      saltoId: formReq.tipo === "SALTO" ? formReq.saltoId || null : null,
      ddMinima: formReq.tipo === "SERIE_DD" ? formReq.ddMinima || null : null,
      numSaltosSerie:
        formReq.tipo === "SERIE_DD" ? formReq.numSaltosSerie || null : null,
    };
    startTransition(async () => {
      const res = reqAEditar
        ? await atualizarRequisito(reqAEditar.id, payload)
        : await criarRequisito(sel.id, payload);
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

  const saltosReq = sel?.requisitos.filter((r) => r.tipo === "SALTO") ?? [];
  const seriesReq = sel?.requisitos.filter((r) => r.tipo === "SERIE_DD") ?? [];

  function RequisitoRow({ r }: { r: ReqDto }) {
    return (
      <div className="flex items-center gap-2 rounded-md border bg-card px-3 py-2 text-sm">
        {r.obrigatorio && (
          <Star
            className="size-4 shrink-0 fill-sporting-gold text-sporting-gold"
            aria-label="Obrigatório"
          />
        )}
        <span className="min-w-0 flex-1 truncate">{r.descricao}</span>
        <span className="shrink-0 text-xs font-medium tabular-nums text-muted-foreground">
          {r.xp} XP
        </span>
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
    );
  }

  return (
    <div className="flex min-h-[calc(100svh-3rem)] flex-col">
      <PageHeader
        title="Níveis"
        description="Seleciona um nível para ver e editar os requisitos"
      >
        <Button onClick={abrirNovoNivel}>
          <Plus className="size-4" />
          Novo nível
        </Button>
      </PageHeader>

      {/* Faixa com todos os números dos níveis */}
      <div className="flex flex-wrap gap-2">
        {niveis.map((n) => {
          const ativo = n.id === selId;
          return (
            <button
              key={n.id}
              type="button"
              onClick={() => setSelId(ativo ? null : n.id)}
              aria-pressed={ativo}
              className={cn(
                "flex size-14 flex-col items-center justify-center rounded-lg border-2 font-bold text-white transition-all",
                ativo
                  ? "scale-105 border-sporting-gold ring-2 ring-sporting-gold/40"
                  : "border-transparent opacity-90 hover:opacity-100",
              )}
              style={{ backgroundColor: n.cor ?? "#006633" }}
            >
              <span className="text-xl leading-none">{n.numero}</span>
              <span className="mt-0.5 text-[10px] font-normal opacity-90">
                {n.requisitos.length} req.
              </span>
            </button>
          );
        })}
      </div>

      {/* Detalhe do nível selecionado (ocupa o ecrã) */}
      {!sel ? (
        <div className="mt-6 flex flex-1 items-center justify-center rounded-lg border border-dashed">
          <p className="text-sm text-muted-foreground">
            Carrega num nível acima para abrir os requisitos.
          </p>
        </div>
      ) : (
        <div className="mt-6 flex flex-1 flex-col rounded-lg border bg-muted/30">
          {/* Cabeçalho do nível */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b p-4">
            <div className="flex items-center gap-3">
              <span
                className="flex size-12 items-center justify-center rounded-md text-lg font-bold text-white"
                style={{ backgroundColor: sel.cor ?? "#006633" }}
              >
                {sel.numero}
              </span>
              <div>
                <div className="text-lg font-semibold">{sel.nome}</div>
                <div className="text-xs text-muted-foreground">
                  {sel.requisitos.length} requisitos ·{" "}
                  {sel.requisitos.filter((r) => r.obrigatorio).length}{" "}
                  obrigatórios ·{" "}
                  {sel.requisitos.reduce((s, r) => s + r.xp, 0)} XP
                  {sel.descricao ? ` · ${sel.descricao}` : ""}
                </div>
              </div>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={abrirEditarNivel}>
                <Pencil className="size-4" />
                Editar nível
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={eliminarNivelHandler}
              >
                <Trash2 className="size-4 text-destructive" />
                Eliminar
              </Button>
            </div>
          </div>

          {/* Duas secções: Saltos | Séries */}
          <div className="grid flex-1 gap-4 p-4 lg:grid-cols-2">
            {/* Saltos */}
            <section className="flex flex-col rounded-lg border bg-background">
              <div className="flex items-center justify-between border-b px-4 py-2.5">
                <div className="flex items-center gap-2 font-medium">
                  <Rows3 className="size-4 text-sporting-green" />
                  Saltos
                  <span className="text-xs text-muted-foreground">
                    ({saltosReq.length})
                  </span>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => abrirNovoReq("SALTO")}
                >
                  <Plus className="size-4" />
                  Adicionar
                </Button>
              </div>
              <div className="space-y-1.5 p-3">
                {saltosReq.length === 0 ? (
                  <p className="py-6 text-center text-sm text-muted-foreground">
                    Sem saltos requisito.
                  </p>
                ) : (
                  saltosReq.map((r) => <RequisitoRow key={r.id} r={r} />)
                )}
              </div>
            </section>

            {/* Séries */}
            <section className="flex flex-col rounded-lg border bg-background">
              <div className="flex items-center justify-between border-b px-4 py-2.5">
                <div className="flex items-center gap-2 font-medium">
                  <ListOrdered className="size-4 text-sporting-green" />
                  Séries (DD)
                  <span className="text-xs text-muted-foreground">
                    ({seriesReq.length})
                  </span>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => abrirNovoReq("SERIE_DD")}
                >
                  <Plus className="size-4" />
                  Adicionar
                </Button>
              </div>
              <div className="space-y-1.5 p-3">
                {seriesReq.length === 0 ? (
                  <p className="py-6 text-center text-sm text-muted-foreground">
                    Sem séries requisito.
                  </p>
                ) : (
                  seriesReq.map((r) => <RequisitoRow key={r.id} r={r} />)
                )}
              </div>
            </section>
          </div>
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
            <DialogTitle>Editar {sel?.nome ?? "nível"}</DialogTitle>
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
                ? "Requisito de salto."
                : "Requisito de série com DD mínima."}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label>Tipo</Label>
                <Select
                  value={formReq.tipo}
                  onValueChange={(v) =>
                    setFormReq({ ...formReq, tipo: v ?? "SALTO" })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="SALTO">Salto</SelectItem>
                    <SelectItem value="SERIE_DD">Série (DD)</SelectItem>
                  </SelectContent>
                </Select>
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

            {formReq.tipo === "SALTO" ? (
              <div className="grid gap-2">
                <Label>Salto</Label>
                <Select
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
            ) : (
              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="req-dd">DD mínima</Label>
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
              <Label htmlFor="req-desc">Descrição</Label>
              <Textarea
                id="req-desc"
                rows={2}
                value={formReq.descricao}
                onChange={(e) =>
                  setFormReq({ ...formReq, descricao: e.target.value })
                }
                placeholder="ex.: Executar mortal atrás esticado (40/)"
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
