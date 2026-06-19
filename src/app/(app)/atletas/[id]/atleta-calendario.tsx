"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { ChevronLeft, ChevronRight, Plus, Trash2, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
  MESES,
  DIAS_CURTOS,
  segundaDaSemana,
  adicionarDias,
  toDateStr,
  hojeStr,
} from "@/lib/semana";
import { criarEvento, eliminarEvento } from "./actions";

type Sessao = { data: string; nome: string; hora: string | null };
type Evento = {
  id: string;
  titulo: string;
  tipo: string;
  atletaId: string | null;
  dataInicio: string;
  dataFim: string;
};
type Comp = { nome: string; dataInicio: string; dataFim: string };
type Periodo = { nome: string; cor: string | null; dataInicio: string; dataFim: string };

const TIPO_EVENTO_LABEL: Record<string, string> = {
  ESTAGIO: "Estágio",
  AVALIACAO: "Avaliação",
  OUTRO: "Outro",
};

export function AtletaCalendario({
  atletaId,
  ano,
  sessoes,
  eventos,
  competicoes,
  periodos,
}: {
  atletaId: string;
  ano: number;
  sessoes: Sessao[];
  eventos: Evento[];
  competicoes: Comp[];
  periodos: Periodo[];
}) {
  const [pending, startTransition] = useTransition();
  const hoje = hojeStr();
  const mesAtual = Number(hoje.slice(5, 7));
  const [mes, setMes] = useState(
    Number(hoje.slice(0, 4)) === ano ? mesAtual : 1,
  );

  const [dialog, setDialog] = useState(false);
  const [form, setForm] = useState({
    titulo: "",
    tipo: "ESTAGIO",
    data: "",
    dataFim: "",
    notas: "",
  });

  function abrirAdd(dia: string) {
    setForm({ titulo: "", tipo: "ESTAGIO", data: dia, dataFim: "", notas: "" });
    setDialog(true);
  }
  function guardar() {
    if (!form.titulo.trim() || !form.data) {
      toast.error("Título e data são obrigatórios.");
      return;
    }
    startTransition(async () => {
      const res = await criarEvento(atletaId, {
        titulo: form.titulo,
        tipo: form.tipo,
        data: form.data,
        dataFim: form.dataFim || null,
        notas: form.notas || null,
      });
      if (res.ok) {
        toast.success("Evento criado.");
        setDialog(false);
      } else toast.error(res.error ?? "Erro.");
    });
  }
  function remover(id: string) {
    if (!confirm("Eliminar este evento?")) return;
    startTransition(async () => {
      const res = await eliminarEvento(atletaId, id);
      if (res.ok) toast.success("Evento eliminado.");
      else toast.error(res.error ?? "Erro.");
    });
  }

  const sessoesDia = (d: string) => sessoes.filter((s) => s.data === d);
  const eventosDia = (d: string) =>
    eventos.filter((e) => d >= e.dataInicio && d <= e.dataFim);
  const compsDia = (d: string) =>
    competicoes.filter((c) => d >= c.dataInicio && d <= c.dataFim);
  const corPeriodo = (d: string) => {
    for (const p of periodos)
      if (d >= p.dataInicio && d <= p.dataFim) return p.cor ?? "#006633";
    return null;
  };

  const primeiro = `${ano}-${String(mes).padStart(2, "0")}-01`;
  const gridStart = segundaDaSemana(primeiro);
  let dias = Array.from({ length: 42 }, (_, i) => adicionarDias(gridStart, i));
  if (dias.slice(35).every((d) => Number(d.slice(5, 7)) !== mes))
    dias = dias.slice(0, 35);

  // eventos do mês (do atleta — elimináveis)
  const eventosMes = eventos
    .filter((e) => e.dataInicio.slice(0, 7) === primeiro.slice(0, 7))
    .sort((a, b) => a.dataInicio.localeCompare(b.dataInicio));

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Button
          variant="outline"
          size="icon"
          onClick={() => setMes((m) => Math.max(1, m - 1))}
          disabled={mes === 1}
        >
          <ChevronLeft className="size-4" />
        </Button>
        <span className="min-w-32 text-center font-semibold">
          {MESES[mes - 1]} {ano}
        </span>
        <Button
          variant="outline"
          size="icon"
          onClick={() => setMes((m) => Math.min(12, m + 1))}
          disabled={mes === 12}
        >
          <ChevronRight className="size-4" />
        </Button>
        <Button
          size="sm"
          className="ml-auto"
          onClick={() => abrirAdd(toDateStr(new Date()))}
        >
          <Plus className="size-4" /> Evento
        </Button>
        <Link
          href={`/calendario?atleta=${atletaId}`}
          className="inline-flex items-center gap-1 text-sm text-sporting-green hover:underline"
        >
          <ExternalLink className="size-3.5" /> Calendário geral
        </Link>
      </div>

      <div className="overflow-hidden rounded-lg border">
        <div className="grid grid-cols-7 border-b bg-muted/50 text-center text-xs font-medium">
          {DIAS_CURTOS.map((d) => (
            <div key={d} className="py-1.5">
              {d}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {dias.map((dia) => {
            const inMonth = Number(dia.slice(5, 7)) === mes;
            const cor = corPeriodo(dia);
            return (
              <button
                key={dia}
                onClick={() => abrirAdd(dia)}
                style={cor ? { borderTop: `3px solid ${cor}` } : undefined}
                className={cn(
                  "min-h-20 border-b border-r p-1 text-left align-top hover:bg-accent",
                  !inMonth && "bg-muted/30 text-muted-foreground",
                  dia === hoje && "ring-1 ring-inset ring-sporting-green",
                )}
              >
                <div className="text-xs font-medium">
                  {Number(dia.slice(8, 10))}
                </div>
                <div className="space-y-0.5">
                  {sessoesDia(dia).map((s, i) => (
                    <div
                      key={`s${i}`}
                      className="truncate rounded bg-sporting-green/10 px-1 text-[10px] text-sporting-green-dark"
                    >
                      {s.nome}
                    </div>
                  ))}
                  {compsDia(dia).map((c, i) => (
                    <div
                      key={`c${i}`}
                      className="truncate rounded bg-sporting-gold/25 px-1 text-[10px] text-sporting-green-dark"
                    >
                      {c.nome}
                    </div>
                  ))}
                  {eventosDia(dia).map((e) => (
                    <div
                      key={e.id}
                      className="truncate rounded bg-violet-500/15 px-1 text-[10px] text-violet-700"
                    >
                      {e.titulo}
                    </div>
                  ))}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {eventosMes.length > 0 && (
        <div className="mt-3 space-y-1">
          <p className="text-xs font-medium text-muted-foreground">
            Eventos de {MESES[mes - 1]}
          </p>
          {eventosMes.map((e) => (
            <div
              key={e.id}
              className="flex items-center gap-2 rounded-md border px-3 py-1.5 text-sm"
            >
              <span className="font-medium">{e.titulo}</span>
              <span className="text-xs text-muted-foreground">
                {TIPO_EVENTO_LABEL[e.tipo] ?? e.tipo}
                {e.atletaId === null ? " · equipa" : ""}
              </span>
              {e.atletaId !== null && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="ml-auto size-7"
                  onClick={() => remover(e.id)}
                >
                  <Trash2 className="size-3.5 text-destructive" />
                </Button>
              )}
            </div>
          ))}
        </div>
      )}

      <Dialog open={dialog} onOpenChange={setDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Novo evento</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="ev-tit">Título</Label>
              <Input
                id="ev-tit"
                value={form.titulo}
                onChange={(e) => setForm({ ...form, titulo: e.target.value })}
                placeholder="ex.: Estágio de Verão"
              />
            </div>
            <div className="grid gap-2">
              <Label>Tipo</Label>
              <Select
                value={form.tipo}
                onValueChange={(v) => setForm({ ...form, tipo: v ?? "ESTAGIO" })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(TIPO_EVENTO_LABEL).map(([v, l]) => (
                    <SelectItem key={v} value={v}>
                      {l}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="ev-ini">Início</Label>
                <Input
                  id="ev-ini"
                  type="date"
                  value={form.data}
                  onChange={(e) => setForm({ ...form, data: e.target.value })}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="ev-fim">Fim (opcional)</Label>
                <Input
                  id="ev-fim"
                  type="date"
                  value={form.dataFim}
                  onChange={(e) => setForm({ ...form, dataFim: e.target.value })}
                />
              </div>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="ev-notas">Notas (opcional)</Label>
              <Textarea
                id="ev-notas"
                rows={2}
                value={form.notas}
                onChange={(e) => setForm({ ...form, notas: e.target.value })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDialog(false)}
              disabled={pending}
            >
              Cancelar
            </Button>
            <Button onClick={guardar} disabled={pending}>
              {pending ? "A guardar..." : "Guardar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
