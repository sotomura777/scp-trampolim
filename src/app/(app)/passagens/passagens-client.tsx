"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, Search, ArrowUp, ArrowDown, X } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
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
import { TIPO_PASSAGEM_LABEL } from "@/lib/labels";
import {
  criarPassagem,
  atualizarPassagem,
  eliminarPassagem,
} from "./actions";

type SaltoItem = { saltoId: string; codigoFIG: string; nome: string; dd: number };
type SaltoOpt = {
  id: string;
  codigoFIG: string;
  nome: string;
  dd: number;
  grupo: string;
};
type PassagemDto = {
  id: string;
  nome: string;
  tipo: string;
  multiplicador: number;
  notas: string | null;
  metricaMedicao: "TOF" | "CRONOMETRO" | null;
  parteSerieSlot: number | null;
  parteSerieInicio: number | null;
  parteSerieFim: number | null;
  ddTotal: number;
  saltos: SaltoItem[];
};

const TIPOS = Object.keys(TIPO_PASSAGEM_LABEL);

export function PassagensClient({
  passagens,
  saltos,
}: {
  passagens: PassagemDto[];
  saltos: SaltoOpt[];
}) {
  const router = useRouter();
  const [dialogAberto, setDialogAberto] = useState(false);
  const [aEditar, setAEditar] = useState<PassagemDto | null>(null);
  const [nome, setNome] = useState("");
  const [tipo, setTipo] = useState("PARTE_SERIE");
  const [notas, setNotas] = useState("");
  const [metricaMedicao, setMetricaMedicao] = useState<"TOF" | "CRONOMETRO">(
    "TOF",
  );
  // Parte de série: modo "intervalo" (slot + 1.º/último salto) vs "saltos concretos"
  const [parteModo, setParteModo] = useState<"INTERVALO" | "SALTOS">("SALTOS");
  const [parteSlot, setParteSlot] = useState(1);
  const [parteInicio, setParteInicio] = useState("");
  const [parteFim, setParteFim] = useState("");
  const [selecionados, setSelecionados] = useState<SaltoItem[]>([]);
  const [query, setQuery] = useState("");
  const [tipoFiltro, setTipoFiltro] = useState("TODOS");
  const [multiplicador, setMultiplicador] = useState(1);
  const [pending, startTransition] = useTransition();

  const passagensFiltradas =
    tipoFiltro === "TODOS"
      ? passagens
      : passagens.filter((p) => p.tipo === tipoFiltro);

  const ddTotal = useMemo(
    () =>
      Math.round(
        selecionados.reduce((s, x) => s + x.dd, 0) *
          Math.max(1, multiplicador) *
          10,
      ) / 10,
    [selecionados, multiplicador],
  );

  const disponiveis = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return saltos;
    return saltos.filter((s) =>
      [s.codigoFIG, s.nome, s.grupo].join(" ").toLowerCase().includes(q),
    );
  }, [saltos, query]);

  function abrirNovo() {
    setAEditar(null);
    setNome("");
    setTipo("PARTE_SERIE");
    setNotas("");
    setMetricaMedicao("TOF");
    setParteModo("SALTOS");
    setParteSlot(1);
    setParteInicio("");
    setParteFim("");
    setSelecionados([]);
    setMultiplicador(1);
    setQuery("");
    setDialogAberto(true);
  }
  function abrirEdicao(p: PassagemDto) {
    setAEditar(p);
    setNome(p.nome);
    setTipo(p.tipo);
    setNotas(p.notas ?? "");
    setMetricaMedicao(p.metricaMedicao ?? "TOF");
    const intervalo = p.parteSerieSlot != null;
    setParteModo(intervalo ? "INTERVALO" : "SALTOS");
    setParteSlot(p.parteSerieSlot ?? 1);
    setParteInicio(p.parteSerieInicio != null ? String(p.parteSerieInicio) : "");
    setParteFim(p.parteSerieFim != null ? String(p.parteSerieFim) : "");
    setSelecionados(p.saltos.map((x) => ({ ...x })));
    setMultiplicador(p.multiplicador ?? 1);
    setQuery("");
    setDialogAberto(true);
  }
  function adicionar(s: SaltoOpt) {
    setSelecionados((prev) => [
      ...prev,
      { saltoId: s.id, codigoFIG: s.codigoFIG, nome: s.nome, dd: s.dd },
    ]);
  }
  function remover(i: number) {
    setSelecionados((prev) => prev.filter((_, idx) => idx !== i));
  }
  function mover(i: number, dir: -1 | 1) {
    setSelecionados((prev) => {
      const j = i + dir;
      if (j < 0 || j >= prev.length) return prev;
      const copia = [...prev];
      [copia[i], copia[j]] = [copia[j], copia[i]];
      return copia;
    });
  }

  const porIntervalo = tipo === "PARTE_SERIE" && parteModo === "INTERVALO";

  function guardar() {
    const payload = {
      nome,
      tipo,
      notas: notas.trim() === "" ? null : notas,
      multiplicador: porIntervalo ? 1 : Math.max(1, multiplicador),
      metricaMedicao: tipo === "MEDICAO" ? metricaMedicao : null,
      parteSerieSlot: porIntervalo ? parteSlot : null,
      parteSerieInicio:
        porIntervalo && parteInicio.trim() !== "" ? Number(parteInicio) : null,
      parteSerieFim:
        porIntervalo && parteFim.trim() !== "" ? Number(parteFim) : null,
      saltoIds: porIntervalo ? [] : selecionados.map((s) => s.saltoId),
    };
    startTransition(async () => {
      const res = aEditar
        ? await atualizarPassagem(aEditar.id, payload)
        : await criarPassagem(payload);
      if (res.ok) {
        toast.success(aEditar ? "Passagem atualizada." : "Passagem criada.");
        setDialogAberto(false);
        router.refresh();
      } else {
        toast.error(res.error ?? "Erro ao guardar.");
      }
    });
  }
  function eliminar(p: PassagemDto) {
    if (!confirm(`Eliminar a passagem "${p.nome}"?`)) return;
    startTransition(async () => {
      const res = await eliminarPassagem(p.id);
      if (res.ok) {
        toast.success("Passagem eliminada.");
        router.refresh();
      } else {
        toast.error(res.error ?? "Erro ao eliminar.");
      }
    });
  }

  return (
    <div>
      <PageHeader
        title="Passagens"
        description="Sequências de saltos (criadas como as séries) para usar nos planos"
      >
        <Button onClick={abrirNovo} disabled={saltos.length === 0}>
          <Plus className="size-4" />
          Nova passagem
        </Button>
      </PageHeader>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Button
          variant={tipoFiltro === "TODOS" ? "default" : "outline"}
          size="sm"
          onClick={() => setTipoFiltro("TODOS")}
        >
          Todas
        </Button>
        {TIPOS.map((t) => (
          <Button
            key={t}
            variant={tipoFiltro === t ? "default" : "outline"}
            size="sm"
            onClick={() => setTipoFiltro(t)}
          >
            {TIPO_PASSAGEM_LABEL[t]}
          </Button>
        ))}
      </div>

      <div className="overflow-x-auto rounded-lg border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nome</TableHead>
              <TableHead>Tipo</TableHead>
              <TableHead className="text-right">Saltos</TableHead>
              <TableHead className="text-right">DD total</TableHead>
              <TableHead>Conteúdo</TableHead>
              <TableHead className="w-24 text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {passagensFiltradas.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={6}
                  className="py-8 text-center text-sm text-muted-foreground"
                >
                  {passagens.length === 0
                    ? "Ainda não há passagens. Cria a primeira."
                    : "Nenhuma passagem deste tipo."}
                </TableCell>
              </TableRow>
            ) : (
              passagensFiltradas.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="font-medium">
                    <span className="flex items-center gap-2">
                      {p.nome}
                      {p.tipo === "MEDICAO" && (
                        <Badge className="bg-sporting-green text-white">
                          {p.metricaMedicao === "CRONOMETRO" ? "Cronó." : "ToF"}
                        </Badge>
                      )}
                    </span>
                  </TableCell>
                  <TableCell>
                    <Badge variant="secondary">
                      {TIPO_PASSAGEM_LABEL[p.tipo] ?? p.tipo}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {p.parteSerieSlot != null ? "—" : p.saltos.length}
                  </TableCell>
                  <TableCell className="text-right font-semibold tabular-nums">
                    {p.parteSerieSlot != null ? "—" : p.ddTotal.toFixed(1)}
                  </TableCell>
                  <TableCell className="max-w-xs truncate text-muted-foreground">
                    {p.parteSerieSlot != null
                      ? `Série F${p.parteSerieSlot} · saltos ${p.parteSerieInicio}–${p.parteSerieFim}`
                      : p.saltos.map((s) => s.codigoFIG).join("; ") +
                        (p.multiplicador > 1 ? ` ×${p.multiplicador}` : "")}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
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
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <Dialog open={dialogAberto} onOpenChange={setDialogAberto}>
        <DialogContent className="sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>
              {aEditar ? "Editar passagem" : "Nova passagem"}
            </DialogTitle>
            <DialogDescription>
              Escolhe os saltos e a ordem; a DD total é calculada
              automaticamente.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4">
            <div className="grid gap-4 sm:grid-cols-[1fr_12rem]">
              <div className="grid gap-2">
                <Label htmlFor="nome">Nome</Label>
                <Input
                  id="nome"
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  placeholder="ex.: Passagem mortais atrás"
                />
              </div>
              <div className="grid gap-2">
                <Label>Tipo</Label>
                <Select
                  value={tipo}
                  onValueChange={(v) => setTipo(v ?? "PARTE_SERIE")}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {TIPOS.map((t) => (
                      <SelectItem key={t} value={t}>
                        {TIPO_PASSAGEM_LABEL[t]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {tipo === "PARTE_SERIE" && (
              <div className="space-y-3 rounded-md border p-3">
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant={parteModo === "SALTOS" ? "default" : "outline"}
                    size="sm"
                    onClick={() => setParteModo("SALTOS")}
                  >
                    Saltos concretos
                  </Button>
                  <Button
                    variant={parteModo === "INTERVALO" ? "default" : "outline"}
                    size="sm"
                    onClick={() => setParteModo("INTERVALO")}
                  >
                    Intervalo da série
                  </Button>
                </div>
                {parteModo === "INTERVALO" && (
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="grid gap-2">
                      <Label>Série (slot)</Label>
                      <Select
                        value={String(parteSlot)}
                        onValueChange={(v) => setParteSlot(Number(v ?? "1"))}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {[1, 2, 3, 4].map((n) => (
                            <SelectItem key={n} value={String(n)}>
                              F{n}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid gap-2">
                      <Label>Do salto</Label>
                      <Input
                        type="number"
                        min={1}
                        inputMode="numeric"
                        value={parteInicio}
                        onChange={(e) => setParteInicio(e.target.value)}
                        placeholder="2"
                      />
                    </div>
                    <div className="grid gap-2">
                      <Label>Ao salto</Label>
                      <Input
                        type="number"
                        min={1}
                        inputMode="numeric"
                        value={parteFim}
                        onChange={(e) => setParteFim(e.target.value)}
                        placeholder="6"
                      />
                    </div>
                    <p className="text-xs text-muted-foreground sm:col-span-3">
                      Quando aplicada a um atleta, usa a série F{parteSlot} dele
                      e os saltos {parteInicio || "?"} ao {parteFim || "?"}.
                    </p>
                  </div>
                )}
              </div>
            )}

            {!porIntervalo && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col rounded-md border">
                <div className="border-b p-2">
                  <div className="relative">
                    <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      placeholder="Procurar salto..."
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      className="pl-8"
                    />
                  </div>
                </div>
                <div className="max-h-64 overflow-y-auto p-1">
                  {disponiveis.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => adicionar(s)}
                      className="flex w-full items-center justify-between gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-accent hover:text-accent-foreground"
                    >
                      <span className="truncate">
                        <span className="font-mono text-xs text-muted-foreground">
                          {s.codigoFIG}
                        </span>{" "}
                        {s.nome}
                      </span>
                      <span className="shrink-0 tabular-nums text-muted-foreground">
                        {s.dd.toFixed(1)}
                      </span>
                    </button>
                  ))}
                  {disponiveis.length === 0 && (
                    <p className="p-3 text-center text-sm text-muted-foreground">
                      Sem resultados.
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-col rounded-md border">
                <div className="flex items-center justify-between border-b p-2 text-sm font-medium">
                  <span>Passagem ({selecionados.length})</span>
                  <span className="tabular-nums">
                    DD total:{" "}
                    <span className="font-semibold text-sporting-green">
                      {ddTotal.toFixed(1)}
                    </span>
                  </span>
                </div>
                <div className="max-h-64 overflow-y-auto p-1">
                  {selecionados.length === 0 ? (
                    <p className="p-3 text-center text-sm text-muted-foreground">
                      Clica nos saltos à esquerda para adicionar.
                    </p>
                  ) : (
                    selecionados.map((s, i) => (
                      <div
                        key={`${s.saltoId}-${i}`}
                        className="flex items-center gap-1 rounded px-2 py-1 text-sm"
                      >
                        <span className="w-5 shrink-0 text-xs text-muted-foreground">
                          {i + 1}.
                        </span>
                        <span className="min-w-0 flex-1 truncate">
                          <span className="font-mono text-xs text-muted-foreground">
                            {s.codigoFIG}
                          </span>{" "}
                          {s.nome}
                        </span>
                        <span className="shrink-0 tabular-nums text-muted-foreground">
                          {s.dd.toFixed(1)}
                        </span>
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
                          disabled={i === selecionados.length - 1}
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
                    ))
                  )}
                </div>
                {selecionados.length > 0 && (
                  <div className="flex items-center gap-1.5 border-t p-2 text-xs">
                    <span className="text-muted-foreground">
                      Repetir a sequência ×
                    </span>
                    <Input
                      type="number"
                      min={1}
                      className="h-7 w-14"
                      value={multiplicador}
                      onChange={(e) =>
                        setMultiplicador(Math.max(1, Number(e.target.value) || 1))
                      }
                    />
                    <span className="ml-auto font-mono text-muted-foreground">
                      {selecionados.map((s) => s.codigoFIG).join("; ")}
                      {multiplicador > 1 ? ` ×${multiplicador}` : ""}
                    </span>
                  </div>
                )}
              </div>
            </div>
            )}

            <div className="grid gap-2">
              <Label htmlFor="notas">Notas (opcional)</Label>
              <Textarea
                id="notas"
                value={notas}
                onChange={(e) => setNotas(e.target.value)}
                rows={2}
              />
            </div>

            {tipo === "MEDICAO" && (
              <div className="rounded-md border p-3">
                <p className="mb-3 text-sm text-muted-foreground">
                  Passagem de medição: o tempo registado fica guardado para as
                  estatísticas e consulta.
                </p>
                <div className="grid max-w-xs gap-2">
                  <Label>Métrica</Label>
                  <Select
                    value={metricaMedicao}
                    onValueChange={(v) =>
                      setMetricaMedicao((v as "TOF" | "CRONOMETRO") ?? "TOF")
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="TOF">Tempo de voo (ToF)</SelectItem>
                      <SelectItem value="CRONOMETRO">Cronómetro</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}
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
