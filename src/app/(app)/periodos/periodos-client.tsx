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
import { formatarData } from "@/lib/semana";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { criarPeriodo, atualizarPeriodo, eliminarPeriodo } from "./actions";

type PeriodoDto = {
  id: string;
  nome: string;
  dataInicio: string;
  dataFim: string;
  objetivo: string | null;
  cor: string | null;
};

const FORM_VAZIO = {
  nome: "",
  dataInicio: "",
  dataFim: "",
  objetivo: "",
  cor: "#006633",
};

export function PeriodosClient({ periodos }: { periodos: PeriodoDto[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [dialog, setDialog] = useState(false);
  const [aEditar, setAEditar] = useState<PeriodoDto | null>(null);
  const [form, setForm] = useState<typeof FORM_VAZIO>(FORM_VAZIO);

  function abrirNovo() {
    setAEditar(null);
    setForm(FORM_VAZIO);
    setDialog(true);
  }
  function abrirEdicao(p: PeriodoDto) {
    setAEditar(p);
    setForm({
      nome: p.nome,
      dataInicio: p.dataInicio,
      dataFim: p.dataFim,
      objetivo: p.objetivo ?? "",
      cor: p.cor ?? "#006633",
    });
    setDialog(true);
  }
  function guardar() {
    const payload = {
      nome: form.nome,
      dataInicio: form.dataInicio,
      dataFim: form.dataFim,
      objetivo: form.objetivo.trim() || null,
      cor: form.cor,
    };
    startTransition(async () => {
      const res = aEditar
        ? await atualizarPeriodo(aEditar.id, payload)
        : await criarPeriodo(payload);
      if (res.ok) {
        toast.success(aEditar ? "Período atualizado." : "Período criado.");
        setDialog(false);
        router.refresh();
      } else toast.error(res.error ?? "Erro ao guardar.");
    });
  }
  function eliminar(p: PeriodoDto) {
    if (!confirm(`Eliminar o período "${p.nome}"?`)) return;
    startTransition(async () => {
      const res = await eliminarPeriodo(p.id);
      if (res.ok) {
        toast.success("Período eliminado.");
        router.refresh();
      } else toast.error(res.error ?? "Erro.");
    });
  }

  return (
    <div>
      <PageHeader
        title="Períodos"
        description="Periodização — blocos de treino com datas e cor (aparecem no calendário)"
      >
        <Button onClick={abrirNovo}>
          <Plus className="size-4" />
          Novo período
        </Button>
      </PageHeader>

      {periodos.length === 0 ? (
        <p className="py-12 text-center text-sm text-muted-foreground">
          Ainda não há períodos. Cria o primeiro (ex.: Preparatório, Competitivo).
        </p>
      ) : (
        <div className="space-y-2">
          {periodos.map((p) => (
            <div
              key={p.id}
              className="flex items-center gap-3 rounded-lg border bg-card p-3"
            >
              <span
                className="h-10 w-1.5 shrink-0 rounded-full"
                style={{ backgroundColor: p.cor ?? "#006633" }}
              />
              <div className="min-w-0 flex-1">
                <div className="font-semibold">{p.nome}</div>
                <div className="text-xs text-muted-foreground">
                  {formatarData(p.dataInicio)} — {formatarData(p.dataFim)}
                  {p.objetivo ? ` · ${p.objetivo}` : ""}
                </div>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => abrirEdicao(p)}
                aria-label="Editar"
              >
                <Pencil className="size-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => eliminar(p)}
                aria-label="Eliminar"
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
            <DialogTitle>
              {aEditar ? "Editar período" : "Novo período"}
            </DialogTitle>
            <DialogDescription>
              Ex.: Preparatório, Competitivo, Taper.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="p-nome">Nome</Label>
              <Input
                id="p-nome"
                value={form.nome}
                onChange={(e) => setForm({ ...form, nome: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="p-ini">Início</Label>
                <Input
                  id="p-ini"
                  type="date"
                  value={form.dataInicio}
                  onChange={(e) =>
                    setForm({ ...form, dataInicio: e.target.value })
                  }
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="p-fim">Fim</Label>
                <Input
                  id="p-fim"
                  type="date"
                  value={form.dataFim}
                  onChange={(e) => setForm({ ...form, dataFim: e.target.value })}
                />
              </div>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="p-obj">Objetivo (opcional)</Label>
              <Textarea
                id="p-obj"
                rows={2}
                value={form.objetivo}
                onChange={(e) => setForm({ ...form, objetivo: e.target.value })}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="p-cor">Cor</Label>
              <div className="flex items-center gap-2">
                <input
                  id="p-cor"
                  type="color"
                  value={form.cor}
                  onChange={(e) => setForm({ ...form, cor: e.target.value })}
                  className="h-9 w-12 cursor-pointer rounded border bg-transparent"
                />
                <Input
                  value={form.cor}
                  onChange={(e) => setForm({ ...form, cor: e.target.value })}
                  className="w-32 font-mono"
                />
              </div>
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
