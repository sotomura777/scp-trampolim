"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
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
import { TIPO_MEDICAO_LABEL } from "@/lib/labels";
import {
  criarCategoria,
  atualizarCategoria,
  eliminarCategoria,
} from "./actions";

type Cat = {
  id: string;
  nome: string;
  tipo: string;
  ordem: number;
  ativo: boolean;
};

const VAZIO = { nome: "", tipo: "TOF", ordem: "0", ativo: true };

export function MedicoesClient({ categorias }: { categorias: Cat[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [dialog, setDialog] = useState(false);
  const [aEditar, setAEditar] = useState<Cat | null>(null);
  const [form, setForm] = useState<typeof VAZIO>(VAZIO);

  function abrirNovo() {
    setAEditar(null);
    setForm({ ...VAZIO, ordem: String(categorias.length) });
    setDialog(true);
  }
  function abrirEdicao(c: Cat) {
    setAEditar(c);
    setForm({ nome: c.nome, tipo: c.tipo, ordem: String(c.ordem), ativo: c.ativo });
    setDialog(true);
  }
  function guardar() {
    startTransition(async () => {
      const res = aEditar
        ? await atualizarCategoria(aEditar.id, form)
        : await criarCategoria(form);
      if (res.ok) {
        toast.success(aEditar ? "Categoria atualizada." : "Categoria criada.");
        setDialog(false);
        router.refresh();
      } else toast.error(res.error ?? "Erro.");
    });
  }
  function eliminar(c: Cat) {
    if (!confirm(`Eliminar "${c.nome}"? Os registos desta medição são removidos.`))
      return;
    startTransition(async () => {
      const res = await eliminarCategoria(c.id);
      if (res.ok) {
        toast.success("Categoria eliminada.");
        router.refresh();
      } else toast.error(res.error ?? "Erro.");
    });
  }

  return (
    <div>
      <PageHeader
        title="Categorias de medição"
        description="Define o que medir (ex.: ToF 10 saltos verticais, ToF série 1, Cronómetro série 1). Preenche-se em cada atleta durante o treino."
      >
        <Button onClick={abrirNovo}>
          <Plus className="size-4" />
          Nova categoria
        </Button>
      </PageHeader>

      {categorias.length === 0 ? (
        <p className="py-12 text-center text-sm text-muted-foreground">
          Ainda não há categorias. Cria a primeira (ex.: &quot;ToF 10 saltos
          verticais&quot;).
        </p>
      ) : (
        <div className="space-y-2">
          {categorias.map((c) => (
            <div
              key={c.id}
              className="flex items-center gap-3 rounded-lg border bg-card p-3"
            >
              <span className="min-w-0 flex-1 font-medium">
                {c.nome}
                {!c.ativo && (
                  <span className="ml-2 text-xs text-muted-foreground">
                    (inativa)
                  </span>
                )}
              </span>
              <Badge variant="secondary">
                {TIPO_MEDICAO_LABEL[c.tipo] ?? c.tipo}
              </Badge>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => abrirEdicao(c)}
                aria-label="Editar"
              >
                <Pencil className="size-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => eliminar(c)}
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
              {aEditar ? "Editar categoria" : "Nova categoria"}
            </DialogTitle>
            <DialogDescription>
              O nome descreve o contexto (ex.: &quot;ToF série 1&quot;).
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="m-nome">Nome</Label>
              <Input
                id="m-nome"
                value={form.nome}
                onChange={(e) => setForm({ ...form, nome: e.target.value })}
                placeholder="ex.: ToF 10 saltos verticais"
              />
            </div>
            <div className="grid grid-cols-[1fr_6rem] gap-4">
              <div className="grid gap-2">
                <Label>Tipo</Label>
                <Select
                  value={form.tipo}
                  onValueChange={(v) => setForm({ ...form, tipo: v ?? "TOF" })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(TIPO_MEDICAO_LABEL).map(([v, l]) => (
                      <SelectItem key={v} value={v}>
                        {l}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="m-ordem">Ordem</Label>
                <Input
                  id="m-ordem"
                  type="number"
                  min="0"
                  value={form.ordem}
                  onChange={(e) => setForm({ ...form, ordem: e.target.value })}
                />
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={form.ativo}
                onChange={(e) => setForm({ ...form, ativo: e.target.checked })}
                className="size-4 accent-sporting-green"
              />
              Ativa (aparece no registo de treino)
            </label>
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
