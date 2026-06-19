"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, MapPin, Users } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { formatarData } from "@/lib/semana";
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
import { ESCALAO_LABEL, DIVISAO_LABEL } from "@/lib/labels";
import {
  criarCompeticao,
  atualizarCompeticao,
  eliminarCompeticao,
} from "./actions";

type Comp = {
  id: string;
  nome: string;
  local: string;
  dataInicio: string;
  dataFim: string | null;
  escalaoAlvo: string | null;
  divisaoAlvo: string | null;
  inscritos: number;
};

const NENHUM = "NENHUM";
const VAZIO = {
  nome: "",
  local: "",
  dataInicio: "",
  dataFim: "",
  escalaoAlvo: NENHUM,
  divisaoAlvo: NENHUM,
};

export function CompeticoesClient({ competicoes }: { competicoes: Comp[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [dialog, setDialog] = useState(false);
  const [aEditar, setAEditar] = useState<Comp | null>(null);
  const [form, setForm] = useState<typeof VAZIO>(VAZIO);

  function abrirNovo() {
    setAEditar(null);
    setForm(VAZIO);
    setDialog(true);
  }
  function abrirEdicao(c: Comp) {
    setAEditar(c);
    setForm({
      nome: c.nome,
      local: c.local,
      dataInicio: c.dataInicio,
      dataFim: c.dataFim ?? "",
      escalaoAlvo: c.escalaoAlvo ?? NENHUM,
      divisaoAlvo: c.divisaoAlvo ?? NENHUM,
    });
    setDialog(true);
  }
  function guardar() {
    const payload = {
      nome: form.nome,
      local: form.local,
      dataInicio: form.dataInicio,
      dataFim: form.dataFim || null,
      escalaoAlvo: form.escalaoAlvo === NENHUM ? null : form.escalaoAlvo,
      divisaoAlvo: form.divisaoAlvo === NENHUM ? null : form.divisaoAlvo,
    };
    startTransition(async () => {
      const res = aEditar
        ? await atualizarCompeticao(aEditar.id, payload)
        : await criarCompeticao(payload);
      if (res.ok) {
        toast.success(aEditar ? "Competição atualizada." : "Competição criada.");
        setDialog(false);
        router.refresh();
      } else toast.error(res.error ?? "Erro.");
    });
  }
  function eliminar(c: Comp) {
    if (!confirm(`Eliminar "${c.nome}" e as suas inscrições?`)) return;
    startTransition(async () => {
      const res = await eliminarCompeticao(c.id);
      if (res.ok) {
        toast.success("Competição eliminada.");
        router.refresh();
      } else toast.error(res.error ?? "Erro.");
    });
  }

  return (
    <div>
      <PageHeader title="Competições" description="Calendário e resultados">
        <Button onClick={abrirNovo}>
          <Plus className="size-4" />
          Nova competição
        </Button>
      </PageHeader>

      {competicoes.length === 0 ? (
        <p className="py-12 text-center text-sm text-muted-foreground">
          Ainda não há competições.
        </p>
      ) : (
        <div className="space-y-2">
          {competicoes.map((c) => (
            <div
              key={c.id}
              className="flex flex-wrap items-center gap-3 rounded-lg border bg-card p-3"
            >
              <Link href={`/competicoes/${c.id}`} className="min-w-0 flex-1">
                <div className="font-semibold hover:text-sporting-green">
                  {c.nome}
                </div>
                <div className="flex flex-wrap items-center gap-x-3 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <MapPin className="size-3" /> {c.local}
                  </span>
                  <span>
                    {formatarData(c.dataInicio)}
                    {c.dataFim ? ` – ${formatarData(c.dataFim)}` : ""}
                  </span>
                  <span className="flex items-center gap-1">
                    <Users className="size-3" /> {c.inscritos} inscritos
                  </span>
                </div>
              </Link>
              {c.escalaoAlvo && (
                <Badge variant="secondary">{ESCALAO_LABEL[c.escalaoAlvo]}</Badge>
              )}
              {c.divisaoAlvo && (
                <Badge variant="outline">{DIVISAO_LABEL[c.divisaoAlvo]}</Badge>
              )}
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
              {aEditar ? "Editar competição" : "Nova competição"}
            </DialogTitle>
            <DialogDescription>Dados da prova.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="c-nome">Nome</Label>
              <Input
                id="c-nome"
                value={form.nome}
                onChange={(e) => setForm({ ...form, nome: e.target.value })}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="c-local">Local</Label>
              <Input
                id="c-local"
                value={form.local}
                onChange={(e) => setForm({ ...form, local: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="c-ini">Início</Label>
                <Input
                  id="c-ini"
                  type="date"
                  value={form.dataInicio}
                  onChange={(e) =>
                    setForm({ ...form, dataInicio: e.target.value })
                  }
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="c-fim">Fim (opcional)</Label>
                <Input
                  id="c-fim"
                  type="date"
                  value={form.dataFim}
                  onChange={(e) => setForm({ ...form, dataFim: e.target.value })}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label>Escalão alvo</Label>
                <Select
                  value={form.escalaoAlvo}
                  onValueChange={(v) =>
                    setForm({ ...form, escalaoAlvo: v ?? NENHUM })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NENHUM}>—</SelectItem>
                    {Object.entries(ESCALAO_LABEL).map(([v, l]) => (
                      <SelectItem key={v} value={v}>
                        {l}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label>Divisão alvo</Label>
                <Select
                  value={form.divisaoAlvo}
                  onValueChange={(v) =>
                    setForm({ ...form, divisaoAlvo: v ?? NENHUM })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NENHUM}>—</SelectItem>
                    {Object.entries(DIVISAO_LABEL).map(([v, l]) => (
                      <SelectItem key={v} value={v}>
                        {l}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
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
