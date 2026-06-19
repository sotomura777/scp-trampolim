"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, Search } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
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
import { ESCALAO_LABEL, DIVISAO_LABEL } from "@/lib/labels";
import { criarAtleta, atualizarAtleta, eliminarAtleta } from "./actions";

type AtletaDto = {
  id: string;
  nome: string;
  dataNascimento: string; // YYYY-MM-DD
  escalao: string;
  divisao: string;
  ativo: boolean;
  foto: string | null;
  contactoEnc: string | null;
  treinadorPrincipalId: string | null;
};
type Treinador = { id: string; name: string };

const ESCALOES = Object.keys(ESCALAO_LABEL);
const NENHUM = "NENHUM";
const FORM_VAZIO = {
  nome: "",
  dataNascimento: "",
  escalao: "INFANTIL",
  divisao: "BASE",
  treinadorPrincipalId: NENHUM,
  foto: "",
  contactoEnc: "",
  ativo: true,
};

function idade(dataNasc: string): number | null {
  if (!dataNasc) return null;
  const [y, m, day] = dataNasc.split("-").map(Number);
  if (!y || !m || !day) return null;
  const hoje = new Date();
  let a = hoje.getFullYear() - y;
  const mo = hoje.getMonth() + 1 - m;
  if (mo < 0 || (mo === 0 && hoje.getDate() < day)) a--;
  return a;
}

function divisoesPara(escalao: string): [string, string][] {
  const base: [string, string][] = [
    ["BASE", DIVISAO_LABEL.BASE],
    ["PRIMEIRA_DIVISAO", DIVISAO_LABEL.PRIMEIRA_DIVISAO],
  ];
  if (escalao === "JUNIOR" || escalao === "SENIOR")
    base.push(["ELITE", DIVISAO_LABEL.ELITE]);
  return base;
}

export function AtletasClient({
  atletas,
  treinadores,
}: {
  atletas: AtletaDto[];
  treinadores: Treinador[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const treinadorNome = useMemo(
    () => new Map(treinadores.map((t) => [t.id, t.name])),
    [treinadores],
  );

  const [query, setQuery] = useState("");
  const [escalaoFiltro, setEscalaoFiltro] = useState("TODOS");
  const [ocultarInativos, setOcultarInativos] = useState(false);

  const [dialog, setDialog] = useState(false);
  const [aEditar, setAEditar] = useState<AtletaDto | null>(null);
  const [form, setForm] = useState<typeof FORM_VAZIO>(FORM_VAZIO);

  const filtrados = useMemo(() => {
    const q = query.trim().toLowerCase();
    return atletas.filter((a) => {
      if (escalaoFiltro !== "TODOS" && a.escalao !== escalaoFiltro) return false;
      if (ocultarInativos && !a.ativo) return false;
      if (!q) return true;
      return a.nome.toLowerCase().includes(q);
    });
  }, [atletas, query, escalaoFiltro, ocultarInativos]);

  function abrirNovo() {
    setAEditar(null);
    setForm(FORM_VAZIO);
    setDialog(true);
  }
  function abrirEdicao(a: AtletaDto) {
    setAEditar(a);
    setForm({
      nome: a.nome,
      dataNascimento: a.dataNascimento,
      escalao: a.escalao,
      divisao: a.divisao,
      treinadorPrincipalId: a.treinadorPrincipalId ?? NENHUM,
      foto: a.foto ?? "",
      contactoEnc: a.contactoEnc ?? "",
      ativo: a.ativo,
    });
    setDialog(true);
  }

  function mudarEscalao(v: string | null) {
    const escalao = v || "INFANTIL";
    let divisao = form.divisao;
    if (divisao === "ELITE" && escalao !== "JUNIOR" && escalao !== "SENIOR")
      divisao = "BASE";
    setForm({ ...form, escalao, divisao });
  }

  function guardar() {
    const payload = {
      nome: form.nome,
      dataNascimento: form.dataNascimento,
      escalao: form.escalao,
      divisao: form.divisao,
      treinadorPrincipalId:
        form.treinadorPrincipalId === NENHUM ? null : form.treinadorPrincipalId,
      foto: form.foto.trim() || null,
      contactoEnc: form.contactoEnc.trim() || null,
      ativo: form.ativo,
    };
    startTransition(async () => {
      const res = aEditar
        ? await atualizarAtleta(aEditar.id, payload)
        : await criarAtleta(payload);
      if (res.ok) {
        toast.success(aEditar ? "Atleta atualizado." : "Atleta criado.");
        setDialog(false);
        router.refresh();
      } else {
        toast.error(res.error ?? "Erro ao guardar.");
      }
    });
  }
  function eliminar(a: AtletaDto) {
    if (!confirm(`Eliminar o atleta "${a.nome}"?`)) return;
    startTransition(async () => {
      const res = await eliminarAtleta(a.id);
      if (res.ok) {
        toast.success("Atleta eliminado.");
        router.refresh();
      } else toast.error(res.error ?? "Erro ao eliminar.");
    });
  }

  return (
    <div>
      <PageHeader title="Atletas" description="Gestão de atletas do clube">
        <Button onClick={abrirNovo}>
          <Plus className="size-4" />
          Novo atleta
        </Button>
      </PageHeader>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Button
          variant={escalaoFiltro === "TODOS" ? "default" : "outline"}
          size="sm"
          onClick={() => setEscalaoFiltro("TODOS")}
        >
          Todos
        </Button>
        {ESCALOES.map((e) => (
          <Button
            key={e}
            variant={escalaoFiltro === e ? "default" : "outline"}
            size="sm"
            onClick={() => setEscalaoFiltro(e)}
          >
            {ESCALAO_LABEL[e]}
          </Button>
        ))}
        <Button
          variant={ocultarInativos ? "default" : "outline"}
          size="sm"
          onClick={() => setOcultarInativos((v) => !v)}
        >
          Só ativos
        </Button>
      </div>

      <div className="relative mb-4 max-w-sm">
        <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Pesquisar por nome..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="pl-8"
        />
      </div>

      <div className="overflow-x-auto rounded-lg border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nome</TableHead>
              <TableHead className="w-16 text-right">Idade</TableHead>
              <TableHead>Escalão</TableHead>
              <TableHead>Divisão</TableHead>
              <TableHead>Treinador</TableHead>
              <TableHead className="w-20">Estado</TableHead>
              <TableHead className="w-24 text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtrados.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={7}
                  className="py-8 text-center text-sm text-muted-foreground"
                >
                  {atletas.length === 0
                    ? "Ainda não há atletas."
                    : "Nenhum atleta corresponde aos filtros."}
                </TableCell>
              </TableRow>
            ) : (
              filtrados.map((a) => (
                <TableRow key={a.id} className={cn(!a.ativo && "opacity-60")}>
                  <TableCell className="font-medium">
                    <Link
                      href={`/atletas/${a.id}`}
                      className="hover:text-sporting-green hover:underline"
                    >
                      {a.nome}
                    </Link>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {idade(a.dataNascimento) ?? "—"}
                  </TableCell>
                  <TableCell>{ESCALAO_LABEL[a.escalao] ?? a.escalao}</TableCell>
                  <TableCell>
                    <Badge
                      variant={a.divisao === "ELITE" ? "default" : "secondary"}
                    >
                      {DIVISAO_LABEL[a.divisao] ?? a.divisao}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {a.treinadorPrincipalId
                      ? treinadorNome.get(a.treinadorPrincipalId) ?? "—"
                      : "—"}
                  </TableCell>
                  <TableCell>
                    {a.ativo ? (
                      <span className="text-xs text-sporting-green">Ativo</span>
                    ) : (
                      <span className="text-xs text-muted-foreground">
                        Inativo
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => abrirEdicao(a)}
                        aria-label="Editar"
                      >
                        <Pencil className="size-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => eliminar(a)}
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
        {filtrados.length} de {atletas.length} atletas
      </p>

      <Dialog open={dialog} onOpenChange={setDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{aEditar ? "Editar atleta" : "Novo atleta"}</DialogTitle>
            <DialogDescription>
              Elite só está disponível a partir de Júnior.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="at-nome">Nome</Label>
              <Input
                id="at-nome"
                value={form.nome}
                onChange={(e) => setForm({ ...form, nome: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="at-nasc">Data de nascimento</Label>
                <Input
                  id="at-nasc"
                  type="date"
                  value={form.dataNascimento}
                  onChange={(e) =>
                    setForm({ ...form, dataNascimento: e.target.value })
                  }
                />
              </div>
              <div className="grid gap-2">
                <Label>Treinador principal</Label>
                <Select
                  value={form.treinadorPrincipalId}
                  onValueChange={(v) =>
                    setForm({ ...form, treinadorPrincipalId: v ?? NENHUM })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NENHUM}>—</SelectItem>
                    {treinadores.map((t) => (
                      <SelectItem key={t.id} value={t.id}>
                        {t.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label>Escalão</Label>
                <Select value={form.escalao} onValueChange={mudarEscalao}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ESCALOES.map((e) => (
                      <SelectItem key={e} value={e}>
                        {ESCALAO_LABEL[e]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label>Divisão</Label>
                <Select
                  value={form.divisao}
                  onValueChange={(v) =>
                    setForm({ ...form, divisao: v ?? "BASE" })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {divisoesPara(form.escalao).map(([v, l]) => (
                      <SelectItem key={v} value={v}>
                        {l}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="at-contacto">Contacto do encarregado (opcional)</Label>
              <Input
                id="at-contacto"
                value={form.contactoEnc}
                onChange={(e) =>
                  setForm({ ...form, contactoEnc: e.target.value })
                }
              />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={form.ativo}
                onChange={(e) => setForm({ ...form, ativo: e.target.checked })}
                className="size-4 accent-sporting-green"
              />
              Atleta ativo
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
