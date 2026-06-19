"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Plus,
  Pencil,
  Trash2,
  Search,
  Star,
  Clock,
  ArrowUp,
  ArrowDown,
  X,
} from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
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
import { TIPO_PLANO_LABEL } from "@/lib/labels";
import {
  criarPlano,
  atualizarPlano,
  eliminarPlano,
  alternarFavoritoPlano,
} from "./actions";

type RefItem = {
  kind: "serie" | "passagem";
  refId: string;
  nome: string;
  vezes: number;
  notas?: string;
};
type TextoItem = { kind: "texto"; texto: string; detalhe?: string };
type Item = RefItem | TextoItem;
type PlanoDto = {
  id: string;
  tipo: string;
  nome: string;
  descricao: string | null;
  duracaoMin: number | null;
  favorito: boolean;
  tags: string | null;
  itens: Item[];
};
type RefOpt = { id: string; nome: string; ddTotal: number };

const TIPOS = Object.keys(TIPO_PLANO_LABEL);
const FORM_VAZIO = {
  tipo: "TRAMPOLIM",
  nome: "",
  descricao: "",
  duracaoMin: "",
  tags: "",
  favorito: false,
};

function splitTags(tags: string | null): string[] {
  return tags ? tags.split(",").map((t) => t.trim()).filter(Boolean) : [];
}

export function PlanosClient({
  planos,
  series,
  passagens,
}: {
  planos: PlanoDto[];
  series: RefOpt[];
  passagens: RefOpt[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const [query, setQuery] = useState("");
  const [tipoFiltro, setTipoFiltro] = useState("TODOS");
  const [soFavoritos, setSoFavoritos] = useState(false);

  const [dialog, setDialog] = useState(false);
  const [aEditar, setAEditar] = useState<PlanoDto | null>(null);
  const [form, setForm] = useState<typeof FORM_VAZIO>(FORM_VAZIO);
  const [itens, setItens] = useState<Item[]>([]);
  const [pickerQuery, setPickerQuery] = useState("");

  const isTramp = form.tipo === "TRAMPOLIM";

  const filtrados = useMemo(() => {
    const q = query.trim().toLowerCase();
    return planos.filter((p) => {
      if (tipoFiltro !== "TODOS" && p.tipo !== tipoFiltro) return false;
      if (soFavoritos && !p.favorito) return false;
      if (!q) return true;
      const textoItens = p.itens
        .map((it) => (it.kind === "texto" ? it.texto : it.nome))
        .join(" ");
      return [p.nome, p.descricao ?? "", p.tags ?? "", textoItens]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [planos, query, tipoFiltro, soFavoritos]);

  const fontePicker = useMemo(() => {
    if (!isTramp) return [];
    const todos = [
      ...series.map((s) => ({ kind: "serie" as const, ...s })),
      ...passagens.map((p) => ({ kind: "passagem" as const, ...p })),
    ];
    const q = pickerQuery.trim().toLowerCase();
    return q ? todos.filter((o) => o.nome.toLowerCase().includes(q)) : todos;
  }, [isTramp, series, passagens, pickerQuery]);

  function abrirNovo() {
    setAEditar(null);
    setForm(FORM_VAZIO);
    setItens([]);
    setPickerQuery("");
    setDialog(true);
  }
  function abrirEdicao(p: PlanoDto) {
    setAEditar(p);
    setForm({
      tipo: p.tipo,
      nome: p.nome,
      descricao: p.descricao ?? "",
      duracaoMin: p.duracaoMin != null ? String(p.duracaoMin) : "",
      tags: splitTags(p.tags).join(", "),
      favorito: p.favorito,
    });
    setItens(p.itens.map((it) => ({ ...it })));
    setPickerQuery("");
    setDialog(true);
  }

  function mudarTipo(v: string) {
    const novo = v || "TRAMPOLIM";
    const cruza = (form.tipo === "TRAMPOLIM") !== (novo === "TRAMPOLIM");
    setForm({ ...form, tipo: novo });
    if (cruza) setItens([]);
  }

  function addRef(o: { kind: "serie" | "passagem"; id: string; nome: string }) {
    setItens((prev) => [
      ...prev,
      { kind: o.kind, refId: o.id, nome: o.nome, vezes: 1 },
    ]);
  }
  function addTexto() {
    setItens((prev) => [...prev, { kind: "texto", texto: "", detalhe: "" }]);
  }
  function remover(i: number) {
    setItens((prev) => prev.filter((_, idx) => idx !== i));
  }
  function mover(i: number, dir: -1 | 1) {
    setItens((prev) => {
      const j = i + dir;
      if (j < 0 || j >= prev.length) return prev;
      const copia = [...prev];
      [copia[i], copia[j]] = [copia[j], copia[i]];
      return copia;
    });
  }
  function setItem(
    i: number,
    patch: Partial<{
      vezes: number;
      texto: string;
      detalhe: string;
      nome: string;
      notas: string;
    }>,
  ) {
    setItens((prev) =>
      prev.map((it, idx) => (idx === i ? ({ ...it, ...patch } as Item) : it)),
    );
  }

  function guardar() {
    const itensLimpos = itens.filter((it) =>
      it.kind === "texto" ? it.texto.trim() !== "" : true,
    );
    const payload = {
      tipo: form.tipo,
      nome: form.nome,
      descricao: form.descricao.trim() || null,
      duracaoMin: form.duracaoMin.trim() === "" ? null : form.duracaoMin,
      tags: form.tags.trim() || null,
      favorito: form.favorito,
      itens: itensLimpos,
    };
    startTransition(async () => {
      const res = aEditar
        ? await atualizarPlano(aEditar.id, payload)
        : await criarPlano(payload);
      if (res.ok) {
        toast.success(aEditar ? "Plano atualizado." : "Plano criado.");
        setDialog(false);
        router.refresh();
      } else {
        toast.error(res.error ?? "Erro ao guardar.");
      }
    });
  }
  function eliminar(p: PlanoDto) {
    if (!confirm(`Eliminar o plano "${p.nome}"?`)) return;
    startTransition(async () => {
      const res = await eliminarPlano(p.id);
      if (res.ok) {
        toast.success("Plano eliminado.");
        router.refresh();
      } else toast.error(res.error ?? "Erro ao eliminar.");
    });
  }
  function toggleFav(p: PlanoDto) {
    startTransition(async () => {
      const res = await alternarFavoritoPlano(p.id, !p.favorito);
      if (res.ok) router.refresh();
      else toast.error(res.error ?? "Erro.");
    });
  }

  return (
    <div>
      <PageHeader
        title="Planos"
        description="Planos de treino — Trampolim usa séries/passagens; restantes, exercícios escritos no momento"
      >
        <Button onClick={abrirNovo}>
          <Plus className="size-4" />
          Novo plano
        </Button>
      </PageHeader>

      {/* Filtros */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Button
          variant={tipoFiltro === "TODOS" ? "default" : "outline"}
          size="sm"
          onClick={() => setTipoFiltro("TODOS")}
        >
          Todos
        </Button>
        {TIPOS.map((t) => (
          <Button
            key={t}
            variant={tipoFiltro === t ? "default" : "outline"}
            size="sm"
            onClick={() => setTipoFiltro(t)}
          >
            {TIPO_PLANO_LABEL[t]}
          </Button>
        ))}
        <Button
          variant={soFavoritos ? "default" : "outline"}
          size="sm"
          onClick={() => setSoFavoritos((v) => !v)}
        >
          <Star className={cn("size-4", soFavoritos && "fill-current")} />
          Favoritos
        </Button>
      </div>

      <div className="relative mb-4 max-w-sm">
        <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Pesquisar planos..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="pl-8"
        />
      </div>

      {filtrados.length === 0 ? (
        <p className="py-12 text-center text-sm text-muted-foreground">
          {planos.length === 0
            ? "Ainda não há planos."
            : "Nenhum plano corresponde aos filtros."}
        </p>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {filtrados.map((p) => (
            <Card key={p.id}>
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="secondary">
                      {TIPO_PLANO_LABEL[p.tipo] ?? p.tipo}
                    </Badge>
                    <span className="font-semibold">{p.nome}</span>
                    {p.duracaoMin != null && (
                      <span className="flex items-center gap-1 text-xs text-muted-foreground">
                        <Clock className="size-3.5" />
                        {p.duracaoMin} min
                      </span>
                    )}
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-7"
                      onClick={() => toggleFav(p)}
                      aria-label="Favorito"
                    >
                      <Star
                        className={cn(
                          "size-4",
                          p.favorito
                            ? "fill-sporting-gold text-sporting-gold"
                            : "text-muted-foreground",
                        )}
                      />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-7"
                      onClick={() => abrirEdicao(p)}
                      aria-label="Editar"
                    >
                      <Pencil className="size-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-7"
                      onClick={() => eliminar(p)}
                      aria-label="Eliminar"
                    >
                      <Trash2 className="size-4 text-destructive" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {p.itens.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    Sem conteúdo.
                  </p>
                ) : (
                  <ol className="space-y-1 text-sm">
                    {p.itens.map((it, i) => (
                      <li key={i} className="flex items-baseline gap-2">
                        <span className="text-xs text-muted-foreground">
                          {i + 1}.
                        </span>
                        {it.kind === "texto" ? (
                          <span>
                            {it.texto}
                            {it.detalhe ? (
                              <span className="text-muted-foreground">
                                {" "}
                                — {it.detalhe}
                              </span>
                            ) : null}
                          </span>
                        ) : (
                          <span>
                            <Badge variant="outline" className="mr-1 text-xs">
                              {it.kind === "serie" ? "Série" : "Passagem"}
                            </Badge>
                            {it.nome}
                            <span className="font-medium text-muted-foreground">
                              {" "}
                              ×{it.vezes}
                            </span>
                          </span>
                        )}
                      </li>
                    ))}
                  </ol>
                )}
                {splitTags(p.tags).length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {splitTags(p.tags).map((t) => (
                      <Badge key={t} variant="outline" className="text-xs">
                        {t}
                      </Badge>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <p className="mt-4 text-xs text-muted-foreground">
        {filtrados.length} de {planos.length} planos
      </p>

      {/* Dialog construtor */}
      <Dialog open={dialog} onOpenChange={setDialog}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>{aEditar ? "Editar plano" : "Novo plano"}</DialogTitle>
            <DialogDescription>
              {isTramp
                ? "Plano de trampolim: vai buscar séries e passagens criadas."
                : "Escreve os exercícios deste plano, linha a linha."}
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="grid gap-2">
                <Label>Tipo</Label>
                <Select value={form.tipo} onValueChange={(v) => mudarTipo(v ?? "")}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {TIPOS.map((t) => (
                      <SelectItem key={t} value={t}>
                        {TIPO_PLANO_LABEL[t]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2 sm:col-span-2">
                <Label htmlFor="plano-nome">Nome</Label>
                <Input
                  id="plano-nome"
                  value={form.nome}
                  onChange={(e) => setForm({ ...form, nome: e.target.value })}
                  placeholder="ex.: Plano trampolim — base"
                />
              </div>
            </div>

            {/* Itens */}
            {isTramp ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex flex-col rounded-md border">
                  <div className="border-b p-2">
                    <div className="relative">
                      <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        placeholder="Procurar série/passagem..."
                        value={pickerQuery}
                        onChange={(e) => setPickerQuery(e.target.value)}
                        className="pl-8"
                      />
                    </div>
                  </div>
                  <div className="max-h-60 overflow-y-auto p-1">
                    {fontePicker.map((o) => (
                      <button
                        key={`${o.kind}-${o.id}`}
                        type="button"
                        onClick={() => addRef(o)}
                        className="flex w-full items-center justify-between gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-accent hover:text-accent-foreground"
                      >
                        <span className="flex min-w-0 items-center gap-1.5">
                          <Badge variant="outline" className="text-[10px]">
                            {o.kind === "serie" ? "Série" : "Passagem"}
                          </Badge>
                          <span className="truncate">{o.nome}</span>
                        </span>
                        <span className="shrink-0 tabular-nums text-muted-foreground">
                          {o.ddTotal.toFixed(1)}
                        </span>
                      </button>
                    ))}
                    {fontePicker.length === 0 && (
                      <p className="p-3 text-center text-sm text-muted-foreground">
                        Sem séries/passagens. Cria-as primeiro.
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-col rounded-md border">
                  <div className="border-b p-2 text-sm font-medium">
                    Conteúdo ({itens.length})
                  </div>
                  <div className="max-h-60 overflow-y-auto p-1">
                    {itens.length === 0 ? (
                      <p className="p-3 text-center text-sm text-muted-foreground">
                        Adiciona séries/passagens à esquerda.
                      </p>
                    ) : (
                      itens.map((it, i) =>
                        it.kind === "texto" ? null : (
                          <div
                            key={i}
                            className="flex items-center gap-1 rounded px-2 py-1 text-sm"
                          >
                            <span className="min-w-0 flex-1 truncate">
                              {it.nome}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              ×
                            </span>
                            <Input
                              type="number"
                              min="1"
                              value={it.vezes}
                              onChange={(e) =>
                                setItem(i, {
                                  vezes: Number(e.target.value) || 1,
                                })
                              }
                              className="h-7 w-14"
                            />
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
                              disabled={i === itens.length - 1}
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
                        ),
                      )
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-md border">
                <div className="flex items-center justify-between border-b p-2 text-sm font-medium">
                  <span>Exercícios ({itens.length})</span>
                  <Button variant="ghost" size="sm" onClick={addTexto}>
                    <Plus className="size-4" />
                    Adicionar
                  </Button>
                </div>
                <div className="max-h-60 space-y-2 overflow-y-auto p-2">
                  {itens.length === 0 ? (
                    <p className="p-3 text-center text-sm text-muted-foreground">
                      Sem exercícios. Usa &quot;Adicionar&quot;.
                    </p>
                  ) : (
                    itens.map((it, i) =>
                      it.kind !== "texto" ? null : (
                        <div key={i} className="flex items-center gap-1">
                          <span className="w-5 shrink-0 text-xs text-muted-foreground">
                            {i + 1}.
                          </span>
                          <Input
                            value={it.texto}
                            onChange={(e) =>
                              setItem(i, { texto: e.target.value })
                            }
                            placeholder="Exercício"
                            className="flex-1"
                          />
                          <Input
                            value={it.detalhe ?? ""}
                            onChange={(e) =>
                              setItem(i, { detalhe: e.target.value })
                            }
                            placeholder="detalhe (ex.: 3x10)"
                            className="w-40"
                          />
                          <Button
                            variant="ghost"
                            size="icon"
                            className="size-8"
                            onClick={() => mover(i, -1)}
                            disabled={i === 0}
                            aria-label="Subir"
                          >
                            <ArrowUp className="size-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="size-8"
                            onClick={() => mover(i, 1)}
                            disabled={i === itens.length - 1}
                            aria-label="Descer"
                          >
                            <ArrowDown className="size-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="size-8"
                            onClick={() => remover(i)}
                            aria-label="Remover"
                          >
                            <X className="size-3.5 text-destructive" />
                          </Button>
                        </div>
                      ),
                    )
                  )}
                </div>
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="plano-dur">Duração (min)</Label>
                <Input
                  id="plano-dur"
                  type="number"
                  min="0"
                  value={form.duracaoMin}
                  onChange={(e) =>
                    setForm({ ...form, duracaoMin: e.target.value })
                  }
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="plano-tags">Tags (vírgulas)</Label>
                <Input
                  id="plano-tags"
                  value={form.tags}
                  onChange={(e) => setForm({ ...form, tags: e.target.value })}
                  placeholder="ex.: base, trampolim"
                />
              </div>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="plano-desc">Descrição (opcional)</Label>
              <Textarea
                id="plano-desc"
                rows={2}
                value={form.descricao}
                onChange={(e) =>
                  setForm({ ...form, descricao: e.target.value })
                }
              />
            </div>

            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={form.favorito}
                onChange={(e) =>
                  setForm({ ...form, favorito: e.target.checked })
                }
                className="size-4 accent-sporting-green"
              />
              Marcar como favorito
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
