"use client";

import { useState } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  Check,
  HeartPulse,
  CalendarDays,
  Activity,
  Dumbbell,
  X,
  RotateCcw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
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
  GRAVIDADE_LESAO_LABEL,
  GRAVIDADE_LESAO_COR,
  GRAVIDADES_LESAO,
  ESTADO_FASE_LABEL,
  ESTADOS_FASE,
  RESPONSAVEL_PLANO_LABEL,
} from "@/lib/labels";
import { hojeStr } from "@/lib/semana";
import {
  criarLesao,
  atualizarLesao,
  definirEstadoLesao,
  eliminarLesao,
  definirEstadoFase,
  criarFase,
  atualizarFase,
  eliminarFase,
  criarItemPlano,
  toggleItemPlano,
  eliminarItemPlano,
} from "./actions";

type RunFn = (
  fn: () => Promise<{ ok: boolean; error?: string }>,
  msg?: string,
) => void;
type Fase = {
  id: string;
  ordem: number;
  nome: string;
  descricao: string | null;
  criterios: string | null;
  estado: string;
};
type Item = {
  id: string;
  responsavel: string;
  descricao: string;
  feito: boolean;
  ordem: number;
};
export type Lesao = {
  id: string;
  tipo: string | null;
  zona: string | null;
  descricao: string | null;
  gravidade: string;
  estado: string;
  dataInicio: string;
  semanasPrevistas: number | null;
  dataPrevista: string | null;
  dataRecuperado: string | null;
  notas: string | null;
  fases: Fase[];
  itens: Item[];
};

// dataInicio preenche-se ao abrir o diálogo — uma constante de módulo ficava
// presa ao dia do primeiro load (e em UTC, não no dia civil português).
const VAZIO = {
  tipo: "",
  zona: "",
  descricao: "",
  gravidade: "MODERADA",
  dataInicio: "",
  semanas: "",
  notas: "",
};

function diasEntre(a: string, b: string): number {
  return Math.round(
    (new Date(b).getTime() - new Date(a).getTime()) / 86400000,
  );
}
function dataPt(s: string): string {
  const [y, m, d] = s.split("-");
  return `${d}/${m}/${y}`;
}

export function RecuperacaoPanel({
  atletaId,
  lesoes,
  run,
  pending,
}: {
  atletaId: string;
  lesoes: Lesao[];
  run: RunFn;
  pending: boolean;
}) {
  const [dialog, setDialog] = useState(false);
  const [edit, setEdit] = useState<Lesao | null>(null);
  const [form, setForm] = useState<typeof VAZIO>(VAZIO);
  const [faseEdit, setFaseEdit] = useState<Fase | null>(null);
  const [ff, setFf] = useState({ nome: "", descricao: "", criterios: "" });

  function abrirNova() {
    setEdit(null);
    setForm({ ...VAZIO, dataInicio: hojeStr() });
    setDialog(true);
  }
  function abrirEdit(l: Lesao) {
    setEdit(l);
    setForm({
      tipo: l.tipo ?? l.zona ?? "",
      zona: l.zona ?? "",
      descricao: l.descricao ?? "",
      gravidade: l.gravidade,
      dataInicio: l.dataInicio,
      semanas: l.semanasPrevistas != null ? String(l.semanasPrevistas) : "",
      notas: l.notas ?? "",
    });
    setDialog(true);
  }
  function guardar() {
    const payload = {
      tipo: form.tipo.trim(),
      zona: form.zona.trim() || null,
      descricao: form.descricao.trim() || null,
      gravidade: form.gravidade,
      dataInicio: form.dataInicio,
      semanasPrevistas: form.semanas.trim() === "" ? null : Number(form.semanas),
      notas: form.notas.trim() || null,
    };
    run(
      () =>
        edit
          ? atualizarLesao(atletaId, edit.id, payload)
          : criarLesao(atletaId, payload),
      edit ? "Lesão atualizada." : "Lesão registada.",
    );
    setDialog(false);
  }

  const ativas = lesoes.filter((l) => l.estado === "ATIVA");
  const recuperadas = lesoes.filter((l) => l.estado !== "ATIVA");

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          {ativas.length > 0
            ? `${ativas.length} lesão${ativas.length === 1 ? "" : "/lesões"} em recuperação`
            : "Sem lesões ativas."}
        </p>
        <Button size="sm" onClick={abrirNova}>
          <Plus className="size-4" /> Registar lesão
        </Button>
      </div>

      {lesoes.length === 0 && (
        <div className="rounded-[14px] border border-dashed border-line bg-card p-10 text-center text-sm text-muted-foreground">
          Sem lesões registadas. Carrega em “Registar lesão” quando um atleta se
          lesionar.
        </div>
      )}

      {ativas.map((l) => (
        <CartaoLesao
          key={l.id}
          atletaId={atletaId}
          lesao={l}
          run={run}
          pending={pending}
          onEdit={() => abrirEdit(l)}
          onEditFase={(f) => {
            setFaseEdit(f);
            setFf({
              nome: f.nome,
              descricao: f.descricao ?? "",
              criterios: f.criterios ?? "",
            });
          }}
        />
      ))}

      {recuperadas.length > 0 && (
        <div>
          <div className="mb-2 mt-6 font-mono text-[9px] uppercase tracking-wide text-muted-foreground">
            Histórico
          </div>
          <div className="space-y-3">
            {recuperadas.map((l) => (
              <CartaoLesao
                key={l.id}
                atletaId={atletaId}
                lesao={l}
                run={run}
                pending={pending}
                onEdit={() => abrirEdit(l)}
                onEditFase={(f) => {
                  setFaseEdit(f);
                  setFf({
                    nome: f.nome,
                    descricao: f.descricao ?? "",
                    criterios: f.criterios ?? "",
                  });
                }}
              />
            ))}
          </div>
        </div>
      )}

      {/* Diálogo lesão */}
      <Dialog open={dialog} onOpenChange={setDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{edit ? "Editar lesão" : "Registar lesão"}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="grid gap-2">
              <Label>Qual a lesão</Label>
              <Input
                value={form.tipo}
                onChange={(e) => setForm({ ...form, tipo: e.target.value })}
                placeholder="ex.: Entorse grau 2"
              />
            </div>
            <div className="grid gap-2">
              <Label>Zona / parte do corpo (opcional)</Label>
              <Input
                value={form.zona}
                onChange={(e) => setForm({ ...form, zona: e.target.value })}
                placeholder="ex.: Tornozelo direito"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label>Gravidade</Label>
                <Select
                  items={GRAVIDADES_LESAO.map((g) => ({
                    value: g,
                    label: GRAVIDADE_LESAO_LABEL[g],
                  }))}
                  value={form.gravidade}
                  onValueChange={(v) =>
                    setForm({ ...form, gravidade: v ?? "MODERADA" })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {GRAVIDADES_LESAO.map((g) => (
                      <SelectItem key={g} value={g}>
                        {GRAVIDADE_LESAO_LABEL[g]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label>Data da lesão</Label>
                <Input
                  type="date"
                  value={form.dataInicio}
                  onChange={(e) =>
                    setForm({ ...form, dataInicio: e.target.value })
                  }
                />
              </div>
            </div>
            <div className="grid gap-2">
              <Label>Tempo esperado de recuperação (semanas)</Label>
              <Input
                type="number"
                min={0}
                value={form.semanas}
                onChange={(e) => setForm({ ...form, semanas: e.target.value })}
                placeholder="ex.: 6"
              />
            </div>
            <div className="grid gap-2">
              <Label>Descrição da lesão (opcional)</Label>
              <Textarea
                rows={2}
                value={form.descricao}
                onChange={(e) =>
                  setForm({ ...form, descricao: e.target.value })
                }
                placeholder="Diagnóstico, mecanismo da lesão..."
              />
            </div>
            <div className="grid gap-2">
              <Label>Notas (opcional)</Label>
              <Textarea
                rows={2}
                value={form.notas}
                onChange={(e) => setForm({ ...form, notas: e.target.value })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialog(false)}>
              Cancelar
            </Button>
            <Button onClick={guardar} disabled={pending || !form.tipo.trim()}>
              Guardar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Diálogo fase */}
      <Dialog
        open={!!faseEdit}
        onOpenChange={(v) => {
          if (!v) setFaseEdit(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar fase</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="grid gap-2">
              <Label>Nome</Label>
              <Input
                value={ff.nome}
                onChange={(e) => setFf({ ...ff, nome: e.target.value })}
              />
            </div>
            <div className="grid gap-2">
              <Label>Descrição</Label>
              <Textarea
                rows={2}
                value={ff.descricao}
                onChange={(e) => setFf({ ...ff, descricao: e.target.value })}
              />
            </div>
            <div className="grid gap-2">
              <Label>Critérios para avançar</Label>
              <Textarea
                rows={2}
                value={ff.criterios}
                onChange={(e) => setFf({ ...ff, criterios: e.target.value })}
                placeholder="O que tem de estar cumprido para passar à fase seguinte"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setFaseEdit(null)}>
              Cancelar
            </Button>
            <Button
              disabled={pending || !ff.nome.trim() || !faseEdit}
              onClick={() => {
                if (!faseEdit) return;
                run(
                  () =>
                    atualizarFase(atletaId, faseEdit.id, {
                      nome: ff.nome.trim(),
                      descricao: ff.descricao.trim() || null,
                      criterios: ff.criterios.trim() || null,
                    }),
                  "Fase guardada.",
                );
                setFaseEdit(null);
              }}
            >
              Guardar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function CartaoLesao({
  atletaId,
  lesao,
  run,
  pending,
  onEdit,
  onEditFase,
}: {
  atletaId: string;
  lesao: Lesao;
  run: RunFn;
  pending: boolean;
  onEdit: () => void;
  onEditFase: (f: Fase) => void;
}) {
  const corG = GRAVIDADE_LESAO_COR[lesao.gravidade] ?? "#f59e0b";
  const ativa = lesao.estado === "ATIVA";
  const hoje = hojeStr(); // dia civil em Portugal (não UTC)
  const restantes = lesao.dataPrevista
    ? diasEntre(hoje, lesao.dataPrevista)
    : null;
  const fasesConcl = lesao.fases.filter((f) => f.estado === "CONCLUIDA").length;
  const pct = lesao.fases.length
    ? Math.round((fasesConcl / lesao.fases.length) * 100)
    : 0;
  const [novoFisio, setNovoFisio] = useState("");
  const [novoPrep, setNovoPrep] = useState("");
  const [novaFase, setNovaFase] = useState("");

  return (
    <div
      className={cn(
        "overflow-hidden rounded-[14px] border bg-card",
        ativa ? "border-line" : "border-line opacity-90",
      )}
    >
      {/* Cabeçalho */}
      <div
        className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3"
        style={{
          background: ativa
            ? `color-mix(in srgb, ${corG} 6%, var(--card))`
            : "var(--card)",
        }}
      >
        <span
          className="flex size-9 shrink-0 items-center justify-center rounded-[10px]"
          style={{ background: `color-mix(in srgb, ${corG} 16%, transparent)` }}
        >
          <HeartPulse className="size-5" style={{ color: corG }} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="font-bold leading-tight">
              {lesao.tipo || lesao.zona || "Lesão"}
            </span>
            <span
              className="rounded-md px-1.5 py-0.5 font-mono text-[8px] font-semibold uppercase tracking-wide"
              style={{
                background: `color-mix(in srgb, ${corG} 16%, transparent)`,
                color: corG,
              }}
            >
              {GRAVIDADE_LESAO_LABEL[lesao.gravidade]}
            </span>
            {!ativa && (
              <span className="rounded-md bg-neon/15 px-1.5 py-0.5 font-mono text-[8px] font-semibold uppercase tracking-wide text-neon-ink">
                Recuperado
              </span>
            )}
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 font-mono text-[10px] text-muted-foreground">
            {lesao.tipo && lesao.zona && <span>{lesao.zona}</span>}
            <span className="flex items-center gap-1">
              <CalendarDays className="size-3" /> Início {dataPt(lesao.dataInicio)}
            </span>
            {lesao.semanasPrevistas != null && (
              <span>
                Recup. esperada: {lesao.semanasPrevistas} sem.
                {lesao.dataPrevista && ` (${dataPt(lesao.dataPrevista)})`}
                {ativa && restantes !== null && (
                  <span
                    className={cn(
                      "ml-1 font-semibold",
                      restantes < 0 ? "text-destructive" : "text-gold",
                    )}
                  >
                    {restantes < 0
                      ? ` ${-restantes}d em atraso`
                      : ` faltam ${restantes}d`}
                  </span>
                )}
              </span>
            )}
            {lesao.dataRecuperado && (
              <span>Recuperado {dataPt(lesao.dataRecuperado)}</span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-1">
          {ativa ? (
            <Button
              size="sm"
              variant="outline"
              disabled={pending}
              onClick={() =>
                run(
                  () => definirEstadoLesao(atletaId, lesao.id, true),
                  "Marcado como recuperado.",
                )
              }
            >
              <Check className="size-3.5" /> Recuperado
            </Button>
          ) : (
            <Button
              size="sm"
              variant="outline"
              disabled={pending}
              onClick={() =>
                run(
                  () => definirEstadoLesao(atletaId, lesao.id, false),
                  "Lesão reaberta.",
                )
              }
            >
              <RotateCcw className="size-3.5" /> Reabrir
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon"
            className="size-8"
            onClick={onEdit}
            aria-label="Editar"
          >
            <Pencil className="size-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="size-8"
            onClick={() => {
              if (
                confirm(
                  `Eliminar a lesão "${lesao.tipo || lesao.zona || ""}"?`,
                )
              )
                run(() => eliminarLesao(atletaId, lesao.id), "Lesão eliminada.");
            }}
            aria-label="Eliminar"
          >
            <Trash2 className="size-4 text-destructive" />
          </Button>
        </div>
      </div>

      <div className="space-y-5 p-4">
        {(lesao.descricao || lesao.notas) && (
          <div className="space-y-1 text-[12.5px]">
            {lesao.descricao && <p>{lesao.descricao}</p>}
            {lesao.notas && (
              <p className="text-muted-foreground">{lesao.notas}</p>
            )}
          </div>
        )}

        {/* Fases */}
        <div>
          <div className="mb-2 flex items-center justify-between">
            <div className="font-mono text-[9px] uppercase tracking-wide text-muted-foreground">
              Fases de recuperação
            </div>
            <div className="font-mono text-[10px] text-muted-foreground">
              {fasesConcl}/{lesao.fases.length} · {pct}%
            </div>
          </div>
          <div className="mb-3 h-1.5 overflow-hidden rounded-full bg-line">
            <div
              className="h-full bg-gradient-to-r from-[var(--eq-green)] to-gold"
              style={{ width: `${pct}%` }}
            />
          </div>
          <div className="space-y-1.5">
            {lesao.fases.map((f, i) => (
              <FaseRow
                key={f.id}
                atletaId={atletaId}
                fase={f}
                numero={i + 1}
                run={run}
                pending={pending}
                onEdit={() => onEditFase(f)}
              />
            ))}
          </div>
          <div className="mt-2 flex gap-2">
            <Input
              value={novaFase}
              onChange={(e) => setNovaFase(e.target.value)}
              placeholder="Nova fase..."
              className="h-8 text-[12px]"
              onKeyDown={(e) => {
                if (e.key === "Enter" && novaFase.trim()) {
                  run(
                    () => criarFase(atletaId, lesao.id, novaFase.trim()),
                    "Fase criada.",
                  );
                  setNovaFase("");
                }
              }}
            />
            <Button
              size="sm"
              variant="outline"
              disabled={pending || !novaFase.trim()}
              onClick={() => {
                run(
                  () => criarFase(atletaId, lesao.id, novaFase.trim()),
                  "Fase criada.",
                );
                setNovaFase("");
              }}
            >
              <Plus className="size-4" />
            </Button>
          </div>
        </div>

        {/* Planos */}
        <div className="grid gap-4 md:grid-cols-2">
          <PlanoColuna
            icon={Activity}
            titulo={RESPONSAVEL_PLANO_LABEL.FISIO}
            itens={lesao.itens.filter((it) => it.responsavel === "FISIO")}
            atletaId={atletaId}
            lesaoId={lesao.id}
            responsavel="FISIO"
            run={run}
            pending={pending}
            novo={novoFisio}
            setNovo={setNovoFisio}
          />
          <PlanoColuna
            icon={Dumbbell}
            titulo={RESPONSAVEL_PLANO_LABEL.PREPARADOR}
            itens={lesao.itens.filter((it) => it.responsavel === "PREPARADOR")}
            atletaId={atletaId}
            lesaoId={lesao.id}
            responsavel="PREPARADOR"
            run={run}
            pending={pending}
            novo={novoPrep}
            setNovo={setNovoPrep}
          />
        </div>
      </div>
    </div>
  );
}

function FaseRow({
  atletaId,
  fase,
  numero,
  run,
  pending,
  onEdit,
}: {
  atletaId: string;
  fase: Fase;
  numero: number;
  run: RunFn;
  pending: boolean;
  onEdit: () => void;
}) {
  const concl = fase.estado === "CONCLUIDA";
  const curso = fase.estado === "EM_CURSO";
  return (
    <div
      className={cn(
        "flex items-center gap-2.5 rounded-[10px] border px-2.5 py-2",
        curso ? "border-gold/50 bg-gold/5" : "border-line",
      )}
    >
      <span
        className={cn(
          "font-display flex size-7 shrink-0 items-center justify-center rounded-[8px] border text-[13px]",
          concl
            ? "border-neon bg-neon text-[#06120c]"
            : curso
              ? "border-gold/50 bg-gold/10 text-gold"
              : "border-line bg-muted text-muted-foreground",
        )}
      >
        {concl ? <Check className="size-4" strokeWidth={3} /> : numero}
      </span>
      <div className="min-w-0 flex-1">
        <div className="text-[12.5px] font-semibold leading-tight">
          {fase.nome}
        </div>
        {fase.criterios && (
          <div className="mt-0.5 truncate font-mono text-[9px] text-muted-foreground">
            {fase.criterios}
          </div>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-0.5">
        {ESTADOS_FASE.map((s) => (
          <button
            key={s}
            type="button"
            disabled={pending}
            onClick={() => run(() => definirEstadoFase(atletaId, fase.id, s))}
            className={cn(
              "rounded px-1.5 py-1 font-mono text-[8px] uppercase tracking-wide transition-colors",
              fase.estado === s
                ? s === "CONCLUIDA"
                  ? "bg-neon/15 text-neon-ink"
                  : s === "EM_CURSO"
                    ? "bg-gold/15 text-gold"
                    : "bg-muted text-foreground"
                : "text-muted-foreground hover:bg-accent",
            )}
          >
            {ESTADO_FASE_LABEL[s]}
          </button>
        ))}
        <button
          type="button"
          onClick={onEdit}
          className="ml-1 text-muted-foreground hover:text-foreground"
          aria-label="Editar fase"
        >
          <Pencil className="size-3.5" />
        </button>
        <button
          type="button"
          onClick={() => {
            if (confirm(`Eliminar a fase "${fase.nome}"?`))
              run(() => eliminarFase(atletaId, fase.id), "Fase eliminada.");
          }}
          className="text-muted-foreground hover:text-destructive"
          aria-label="Eliminar fase"
        >
          <X className="size-3.5" />
        </button>
      </div>
    </div>
  );
}

function PlanoColuna({
  icon: Icon,
  titulo,
  itens,
  atletaId,
  lesaoId,
  responsavel,
  run,
  pending,
  novo,
  setNovo,
}: {
  icon: typeof Activity;
  titulo: string;
  itens: Item[];
  atletaId: string;
  lesaoId: string;
  responsavel: "FISIO" | "PREPARADOR";
  run: RunFn;
  pending: boolean;
  novo: string;
  setNovo: (v: string) => void;
}) {
  const feitos = itens.filter((i) => i.feito).length;
  function adicionar() {
    if (!novo.trim()) return;
    run(
      () => criarItemPlano(atletaId, lesaoId, responsavel, novo.trim()),
      "Item adicionado.",
    );
    setNovo("");
  }
  return (
    <div className="rounded-[12px] border border-line bg-muted/20 p-3">
      <div className="mb-2 flex items-center gap-2">
        <Icon className="size-4 text-neon-ink" />
        <span className="font-black-eq text-[12px] tracking-wide">{titulo}</span>
        <span className="ml-auto font-mono text-[10px] text-muted-foreground">
          {feitos}/{itens.length}
        </span>
      </div>
      <div className="space-y-1">
        {itens.length === 0 && (
          <p className="px-1 py-2 text-[11px] text-muted-foreground">
            Sem itens. Adiciona exercícios/tarefas em baixo.
          </p>
        )}
        {itens.map((it) => (
          <div key={it.id} className="flex items-center gap-2">
            <Checkbox
              checked={it.feito}
              onCheckedChange={(v) =>
                run(() => toggleItemPlano(atletaId, it.id, v === true))
              }
            />
            <span
              className={cn(
                "min-w-0 flex-1 text-[12px]",
                it.feito && "text-muted-foreground line-through",
              )}
            >
              {it.descricao}
            </span>
            <button
              type="button"
              onClick={() =>
                run(() => eliminarItemPlano(atletaId, it.id), "Item eliminado.")
              }
              className="shrink-0 text-muted-foreground/50 hover:text-destructive"
              aria-label="Eliminar item"
            >
              <X className="size-3.5" />
            </button>
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-2">
        <Input
          value={novo}
          onChange={(e) => setNovo(e.target.value)}
          placeholder="Adicionar item..."
          className="h-8 text-[12px]"
          onKeyDown={(e) => {
            if (e.key === "Enter") adicionar();
          }}
        />
        <Button
          size="sm"
          variant="outline"
          disabled={pending || !novo.trim()}
          onClick={adicionar}
        >
          <Plus className="size-4" />
        </Button>
      </div>
    </div>
  );
}
