"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, Search } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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
import { CATEGORIAS_SALTO } from "@/lib/labels";
import {
  criarSalto,
  atualizarSalto,
  eliminarSalto,
} from "./actions";

type Salto = {
  id: string;
  codigoFIG: string;
  nome: string;
  grupo: string;
  dd: number;
  categoria: string;
};

const VAZIO = { codigoFIG: "", nome: "", grupo: "", dd: "", categoria: "" };

export function SaltosClient({ saltos }: { saltos: Salto[] }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [catFiltro, setCatFiltro] = useState("TODOS");
  const [dialogAberto, setDialogAberto] = useState(false);
  const [aEditar, setAEditar] = useState<Salto | null>(null);
  const [form, setForm] = useState<typeof VAZIO>(VAZIO);
  const [pending, startTransition] = useTransition();

  const filtrados = useMemo(() => {
    const q = query.trim().toLowerCase();
    return saltos.filter((s) => {
      if (catFiltro !== "TODOS" && s.grupo !== catFiltro) return false;
      if (!q) return true;
      return [s.codigoFIG, s.nome, s.grupo, s.categoria]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [saltos, query, catFiltro]);

  function abrirNovo() {
    setAEditar(null);
    setForm(VAZIO);
    setDialogAberto(true);
  }

  function abrirEdicao(s: Salto) {
    setAEditar(s);
    setForm({
      codigoFIG: s.codigoFIG,
      nome: s.nome,
      grupo: s.grupo,
      dd: String(s.dd),
      categoria: s.categoria,
    });
    setDialogAberto(true);
  }

  function guardar() {
    startTransition(async () => {
      const res = aEditar
        ? await atualizarSalto(aEditar.id, form)
        : await criarSalto(form);
      if (res.ok) {
        toast.success(aEditar ? "Salto atualizado." : "Salto criado.");
        setDialogAberto(false);
        router.refresh();
      } else {
        toast.error(res.error ?? "Erro ao guardar.");
      }
    });
  }

  function eliminar(s: Salto) {
    if (!confirm(`Eliminar o salto "${s.nome}" (${s.codigoFIG})?`)) return;
    startTransition(async () => {
      const res = await eliminarSalto(s.id);
      if (res.ok) {
        toast.success("Salto eliminado.");
        router.refresh();
      } else {
        toast.error(res.error ?? "Erro ao eliminar.");
      }
    });
  }

  return (
    <div>
      <PageHeader
        title="Saltos"
        description="Biblioteca de saltos (código FIG)"
      >
        <Button onClick={abrirNovo}>
          <Plus className="size-4" />
          Novo salto
        </Button>
      </PageHeader>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Button
          variant={catFiltro === "TODOS" ? "default" : "outline"}
          size="sm"
          onClick={() => setCatFiltro("TODOS")}
        >
          Todos
        </Button>
        {CATEGORIAS_SALTO.map((c) => (
          <Button
            key={c}
            variant={catFiltro === c ? "default" : "outline"}
            size="sm"
            onClick={() => setCatFiltro(c)}
          >
            {c}
          </Button>
        ))}
      </div>

      <div className="relative mb-4 max-w-sm">
        <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Pesquisar por nome, código, grupo..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="pl-8"
        />
      </div>

      <div className="overflow-x-auto rounded-lg border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-28">Código</TableHead>
              <TableHead>Nome</TableHead>
              <TableHead>Categoria</TableHead>
              <TableHead className="w-20 text-right">DD</TableHead>
              <TableHead>Posição</TableHead>
              <TableHead className="w-24 text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtrados.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={6}
                  className="py-8 text-center text-sm text-muted-foreground"
                >
                  {saltos.length === 0
                    ? "Ainda não há saltos."
                    : "Nenhum salto corresponde à pesquisa."}
                </TableCell>
              </TableRow>
            ) : (
              filtrados.map((s) => (
                <TableRow key={s.id}>
                  <TableCell className="font-mono text-xs">
                    {s.codigoFIG}
                  </TableCell>
                  <TableCell className="font-medium">{s.nome}</TableCell>
                  <TableCell>
                    <Badge variant="secondary">{s.grupo}</Badge>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {s.dd.toFixed(1)}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {s.categoria}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => abrirEdicao(s)}
                        aria-label="Editar"
                      >
                        <Pencil className="size-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => eliminar(s)}
                        aria-label="Eliminar"
                      >
                        <Trash2 className="size-4 text-destructive" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <p className="mt-3 text-xs text-muted-foreground">
        {filtrados.length} de {saltos.length} saltos
      </p>

      <Dialog open={dialogAberto} onOpenChange={setDialogAberto}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {aEditar ? "Editar salto" : "Novo salto"}
            </DialogTitle>
            <DialogDescription>
              Dados do salto segundo o código FIG.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="codigoFIG">Código FIG</Label>
              <Input
                id="codigoFIG"
                value={form.codigoFIG}
                onChange={(e) =>
                  setForm({ ...form, codigoFIG: e.target.value })
                }
                placeholder="ex.: 40/"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="nome">Nome</Label>
              <Input
                id="nome"
                value={form.nome}
                onChange={(e) => setForm({ ...form, nome: e.target.value })}
                placeholder="ex.: Mortal atrás esticado"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label>Categoria</Label>
                <Select
                  value={form.grupo || undefined}
                  onValueChange={(v) => setForm({ ...form, grupo: v ?? "" })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Escolher..." />
                  </SelectTrigger>
                  <SelectContent>
                    {CATEGORIAS_SALTO.map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="dd">DD</Label>
                <Input
                  id="dd"
                  type="number"
                  step="0.1"
                  min="0"
                  value={form.dd}
                  onChange={(e) => setForm({ ...form, dd: e.target.value })}
                  placeholder="ex.: 0.5"
                />
              </div>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="categoria">Posição / entrada</Label>
              <Input
                id="categoria"
                value={form.categoria}
                onChange={(e) =>
                  setForm({ ...form, categoria: e.target.value })
                }
                placeholder="ex.: Pés / Costas / Ventre"
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDialogAberto(false)}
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
