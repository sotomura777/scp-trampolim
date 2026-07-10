"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Plus,
  Pencil,
  Trash2,
  Search,
  ArrowUp,
  ArrowDown,
  X,
  Check,
  Minus,
} from "lucide-react";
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
import {
  TIPO_SERIE_LABEL,
  ESCALAO_LABEL,
  DIVISAO_LABEL,
  ESCALAO_FIG_LABEL,
  ESCALOES_FIG,
} from "@/lib/labels";
import { validarPrimeiroExercicioFig } from "@/lib/requisitos-fig";
import { validarF1Fgp } from "@/lib/requisitos-fgp";
import { criarSerie, atualizarSerie, eliminarSerie } from "./actions";

type FigCampos = {
  quartosMortal: number;
  meiasPiruetas: number;
  posicaoSaida: string;
  posicaoRececao: string;
  posicaoCorpo: string;
  direcao: string;
};
type SaltoItem = {
  saltoId: string;
  codigoFIG: string;
  nome: string;
  dd: number;
} & FigCampos;
type SaltoOpt = {
  id: string;
  codigoFIG: string;
  nome: string;
  dd: number;
  grupo: string;
} & FigCampos;
type SerieDto = {
  id: string;
  nome: string;
  tipo: string;
  escalaoObrigatorio: string | null;
  divisaoObrigatoria: string | null;
  notas: string | null;
  ddTotal: number;
  saltos: SaltoItem[];
};

const NENHUM = "NENHUM";
const FORM_VAZIO = {
  nome: "",
  tipo: "OBRIGATORIA",
  escalao: NENHUM,
  divisao: NENHUM,
  notas: "",
};

export function SeriesClient({
  series,
  saltos,
  requisitosFgp,
}: {
  series: SerieDto[];
  saltos: SaltoOpt[];
  requisitosFgp: {
    base: Record<string, string[]>;
    primeira: Record<string, string[]>;
  };
}) {
  const router = useRouter();
  const [dialogAberto, setDialogAberto] = useState(false);
  const [aEditar, setAEditar] = useState<SerieDto | null>(null);
  const [form, setForm] = useState<typeof FORM_VAZIO>(FORM_VAZIO);
  const [selecionados, setSelecionados] = useState<SaltoItem[]>([]);
  const [query, setQuery] = useState("");
  const [pending, startTransition] = useTransition();
  const [escalaoFiltro, setEscalaoFiltro] = useState("TODOS");
  const [agFig, setAgFig] = useState<string>(NENHUM);
  const [escalaoFgp, setEscalaoFgp] = useState<string>(NENHUM);
  const [divisaoFgp, setDivisaoFgp] = useState<"BASE" | "PRIMEIRA_DIVISAO">(
    "BASE",
  );
  const reqsFgp =
    escalaoFgp === NENHUM
      ? []
      : (divisaoFgp === "BASE"
          ? requisitosFgp.base
          : requisitosFgp.primeira)[escalaoFgp] ?? [];

  const figRes = useMemo(
    () =>
      validarPrimeiroExercicioFig(
        selecionados,
        agFig === NENHUM ? null : agFig,
      ),
    [selecionados, agFig],
  );
  const fgpRes = useMemo(
    () =>
      validarF1Fgp(
        selecionados,
        escalaoFgp === NENHUM ? null : escalaoFgp,
        divisaoFgp,
      ),
    [selecionados, escalaoFgp, divisaoFgp],
  );
  const distintos = useMemo(
    () => new Set(selecionados.map((s) => s.saltoId)).size,
    [selecionados],
  );

  const seriesFiltradas = useMemo(() => {
    if (escalaoFiltro === "TODOS") return series;
    if (escalaoFiltro === "NENHUM")
      return series.filter((s) => !s.escalaoObrigatorio);
    return series.filter((s) => s.escalaoObrigatorio === escalaoFiltro);
  }, [series, escalaoFiltro]);

  const ddTotal = useMemo(
    () =>
      Math.round(selecionados.reduce((sum, s) => sum + s.dd, 0) * 10) / 10,
    [selecionados],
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
    setForm(FORM_VAZIO);
    setSelecionados([]);
    setQuery("");
    setDialogAberto(true);
  }

  function abrirEdicao(s: SerieDto) {
    setAEditar(s);
    setForm({
      nome: s.nome,
      tipo: s.tipo,
      escalao: s.escalaoObrigatorio ?? NENHUM,
      divisao: s.divisaoObrigatoria ?? NENHUM,
      notas: s.notas ?? "",
    });
    setSelecionados(s.saltos.map((x) => ({ ...x })));
    setQuery("");
    setDialogAberto(true);
  }

  function adicionar(s: SaltoOpt) {
    setSelecionados((prev) => [
      ...prev,
      {
        saltoId: s.id,
        codigoFIG: s.codigoFIG,
        nome: s.nome,
        dd: s.dd,
        quartosMortal: s.quartosMortal,
        meiasPiruetas: s.meiasPiruetas,
        posicaoSaida: s.posicaoSaida,
        posicaoRececao: s.posicaoRececao,
        posicaoCorpo: s.posicaoCorpo,
        direcao: s.direcao,
      },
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

  function guardar() {
    const payload = {
      nome: form.nome,
      tipo: form.tipo,
      escalaoObrigatorio: form.escalao === NENHUM ? null : form.escalao,
      divisaoObrigatoria: form.divisao === NENHUM ? null : form.divisao,
      notas: form.notas.trim() === "" ? null : form.notas,
      saltoIds: selecionados.map((s) => s.saltoId),
    };
    startTransition(async () => {
      const res = aEditar
        ? await atualizarSerie(aEditar.id, payload)
        : await criarSerie(payload);
      if (res.ok) {
        if (selecionados.length !== 10)
          toast.warning(
            `Série guardada com ${selecionados.length} saltos (as de competição têm 10).`,
          );
        toast.success(aEditar ? "Série atualizada." : "Série criada.");
        setDialogAberto(false);
        router.refresh();
      } else {
        toast.error(res.error ?? "Erro ao guardar.");
      }
    });
  }

  function eliminar(s: SerieDto) {
    if (!confirm(`Eliminar a série "${s.nome}"?`)) return;
    startTransition(async () => {
      const res = await eliminarSerie(s.id);
      if (res.ok) {
        toast.success("Série eliminada.");
        router.refresh();
      } else {
        toast.error(res.error ?? "Erro ao eliminar.");
      }
    });
  }

  return (
    <div>
      <PageHeader
        title="Séries"
        description="Construtor de séries com cálculo automático de DD"
      >
        <Button onClick={abrirNovo} disabled={saltos.length === 0}>
          <Plus className="size-4" />
          Nova série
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
        {Object.entries(ESCALAO_LABEL).map(([v, l]) => (
          <Button
            key={v}
            variant={escalaoFiltro === v ? "default" : "outline"}
            size="sm"
            onClick={() => setEscalaoFiltro(v)}
          >
            {l}
          </Button>
        ))}
        <Button
          variant={escalaoFiltro === "NENHUM" ? "default" : "outline"}
          size="sm"
          onClick={() => setEscalaoFiltro("NENHUM")}
        >
          Sem escalão
        </Button>
      </div>

      <div className="overflow-x-auto rounded-lg border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nome</TableHead>
              <TableHead>Tipo</TableHead>
              <TableHead className="text-right">Saltos</TableHead>
              <TableHead className="text-right">DD total</TableHead>
              <TableHead>Sequência</TableHead>
              <TableHead>Escalão / Divisão</TableHead>
              <TableHead className="w-24 text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {seriesFiltradas.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={7}
                  className="py-8 text-center text-sm text-muted-foreground"
                >
                  {series.length === 0
                    ? "Ainda não há séries. Cria a primeira."
                    : "Nenhuma série neste escalão."}
                </TableCell>
              </TableRow>
            ) : (
              seriesFiltradas.map((s) => (
                <TableRow key={s.id}>
                  <TableCell className="font-medium">{s.nome}</TableCell>
                  <TableCell>
                    <Badge variant="secondary">
                      {TIPO_SERIE_LABEL[s.tipo] ?? s.tipo}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {s.saltos.length}
                  </TableCell>
                  <TableCell className="text-right font-semibold tabular-nums">
                    {s.ddTotal.toFixed(1)}
                  </TableCell>
                  <TableCell className="max-w-xs font-mono text-xs text-muted-foreground">
                    {s.saltos.map((x) => x.codigoFIG).join("; ") || "—"}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {[
                      s.escalaoObrigatorio
                        ? ESCALAO_LABEL[s.escalaoObrigatorio]
                        : null,
                      s.divisaoObrigatoria
                        ? DIVISAO_LABEL[s.divisaoObrigatoria]
                        : null,
                    ]
                      .filter(Boolean)
                      .join(" · ") || "—"}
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

      <Dialog open={dialogAberto} onOpenChange={setDialogAberto}>
        <DialogContent className="sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>
              {aEditar ? "Editar série" : "Nova série"}
            </DialogTitle>
            <DialogDescription>
              Escolhe os saltos e a ordem; a DD total é calculada
              automaticamente.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="nome">Nome</Label>
                <Input
                  id="nome"
                  value={form.nome}
                  onChange={(e) => setForm({ ...form, nome: e.target.value })}
                  placeholder="ex.: Série obrigatória Juvenil"
                />
              </div>
              <div className="grid gap-2">
                <Label>Tipo</Label>
                <Select
                  value={form.tipo}
                  onValueChange={(v) =>
                    setForm({ ...form, tipo: v ?? "OBRIGATORIA" })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(TIPO_SERIE_LABEL).map(([v, l]) => (
                      <SelectItem key={v} value={v}>
                        {l}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label>Escalão (opcional)</Label>
                <Select
                  value={form.escalao}
                  onValueChange={(v) =>
                    setForm({ ...form, escalao: v ?? NENHUM })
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
                <Label>Divisão (opcional)</Label>
                <Select
                  value={form.divisao}
                  onValueChange={(v) =>
                    setForm({ ...form, divisao: v ?? NENHUM })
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

            {/* Picker de saltos: disponíveis | selecionados */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex min-h-0 flex-col rounded-md border">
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
                  <span>
                    Série{" "}
                    <span
                      className={
                        selecionados.length === 10
                          ? "text-neon-ink"
                          : "text-gold"
                      }
                      title="As séries de competição têm 10 saltos"
                    >
                      ({selecionados.length}/10)
                    </span>
                  </span>
                  <span className="tabular-nums">
                    DD total:{" "}
                    <span className="font-semibold text-sporting-green">
                      {ddTotal.toFixed(1)}
                    </span>
                  </span>
                </div>
                {selecionados.length !== 10 && (
                  <div className="border-b bg-gold/10 px-2 py-1 text-xs text-gold">
                    {selecionados.length < 10
                      ? `Faltam ${10 - selecionados.length} saltos`
                      : `${selecionados.length - 10} saltos a mais`}{" "}
                    — as séries de competição têm 10. Podes guardar na mesma.
                  </div>
                )}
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
                  <div className="border-t p-2 font-mono text-xs text-muted-foreground">
                    {selecionados.map((s) => s.codigoFIG).join("; ")}
                  </div>
                )}
              </div>
            </div>

            {/* Validador FIG (1º exercício) */}
            <div className="rounded-md border">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b p-2">
                <span className="text-sm font-medium">
                  Requisitos FIG (1º exercício)
                </span>
                <Select
                  value={agFig}
                  onValueChange={(v) => setAgFig(v ?? NENHUM)}
                >
                  <SelectTrigger className="h-8 w-44">
                    <SelectValue placeholder="Escalão FIG..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NENHUM}>— escalão FIG</SelectItem>
                    {ESCALOES_FIG.map((e) => (
                      <SelectItem key={e} value={e}>
                        {ESCALAO_FIG_LABEL[e]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="p-2.5">
                {!figRes.aplicavel ? (
                  <p className="text-xs text-muted-foreground">{figRes.aviso}</p>
                ) : (
                  <>
                    <div
                      className={
                        "mb-2 inline-flex items-center gap-1.5 rounded-md px-2 py-1 font-mono text-[10px] uppercase tracking-wide " +
                        (figRes.cumpre && distintos === selecionados.length &&
                        selecionados.length === 10
                          ? "bg-neon/15 text-neon-ink"
                          : "bg-gold/15 text-gold")
                      }
                    >
                      {figRes.cumpre &&
                      distintos === selecionados.length &&
                      selecionados.length === 10
                        ? "Cumpre os requisitos"
                        : "Ainda não cumpre"}
                    </div>
                    <div className="space-y-1">
                      <ReqLinha
                        ok={selecionados.length === 10}
                        label={`10 elementos (tens ${selecionados.length})`}
                      />
                      <ReqLinha
                        ok={distintos === selecionados.length}
                        label={
                          distintos === selecionados.length
                            ? "Elementos diferentes"
                            : "Há elementos repetidos (penalização −2.0 cada)"
                        }
                      />
                      {figRes.requisitos.map((r, i) => (
                        <ReqLinha key={i} ok={r.ok} label={r.label} />
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Requisitos FGP (referência por escalão/divisão) */}
            <div className="rounded-md border">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b p-2">
                <span className="text-sm font-medium">Requisitos FGP</span>
                <div className="flex items-center gap-2">
                  <Select
                    value={escalaoFgp}
                    onValueChange={(v) => setEscalaoFgp(v ?? NENHUM)}
                  >
                    <SelectTrigger className="h-8 w-36">
                      <SelectValue placeholder="Escalão..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NENHUM}>— escalão</SelectItem>
                      {Object.entries(ESCALAO_LABEL).map(([v, l]) => (
                        <SelectItem key={v} value={v}>
                          {l}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select
                    value={divisaoFgp}
                    onValueChange={(v) =>
                      setDivisaoFgp(
                        (v as "BASE" | "PRIMEIRA_DIVISAO") ?? "BASE",
                      )
                    }
                  >
                    <SelectTrigger className="h-8 w-32">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="BASE">Divisão Base</SelectItem>
                      <SelectItem value="PRIMEIRA_DIVISAO">
                        1ª Divisão
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="p-2.5">
                {escalaoFgp === NENHUM ? (
                  <p className="text-xs text-muted-foreground">
                    Escolhe o escalão para ver os requisitos F1 FGP.
                  </p>
                ) : (
                  <>
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <span className="text-xs text-muted-foreground">
                        {fgpRes.estruturado
                          ? fgpRes.cumpre && distintos === selecionados.length
                            ? "Cumpre os requisitos F1"
                            : "Ainda não cumpre"
                          : "Verificação manual"}
                      </span>
                      {fgpRes.estruturado && (
                        <Badge
                          variant={
                            fgpRes.cumpre && distintos === selecionados.length
                              ? "default"
                              : "outline"
                          }
                        >
                          {fgpRes.cumpre && distintos === selecionados.length
                            ? "OK"
                            : "Incompleto"}
                        </Badge>
                      )}
                    </div>
                    <div className="space-y-1">
                      <ReqLinha
                        ok={selecionados.length === 10}
                        label={`10 elementos (tens ${selecionados.length})`}
                      />
                      <ReqLinha
                        ok={distintos === selecionados.length}
                        label={
                          distintos === selecionados.length
                            ? "Elementos diferentes"
                            : "Há elementos repetidos"
                        }
                      />
                    </div>

                    {fgpRes.estruturado ? (
                      <div className="mt-2 space-y-1 border-t pt-2">
                        {fgpRes.requisitos.map((r, i) => (
                          <ReqLinha key={i} ok={r.ok} label={r.label} />
                        ))}
                      </div>
                    ) : (
                      <>
                        <div className="mt-2 border-t pt-2 font-mono text-[9px] uppercase tracking-wide text-muted-foreground">
                          Requisitos F1 (
                          {divisaoFgp === "BASE" ? "Base" : "1ª Div"}) —
                          confirmar manualmente
                        </div>
                        {fgpRes.aviso && (
                          <p className="mt-1 text-[11px] text-amber-600">
                            {fgpRes.aviso}
                          </p>
                        )}
                        {reqsFgp.length === 0 ? (
                          <p className="mt-1 text-xs text-muted-foreground">
                            Sem requisitos definidos para este escalão/divisão
                            (define em Referência).
                          </p>
                        ) : (
                          <div className="mt-1 space-y-1">
                            {reqsFgp.map((r, i) => (
                              <div
                                key={i}
                                className="flex items-start gap-2 text-[12.5px]"
                              >
                                <span className="mt-0.5 text-neon-ink">•</span>
                                <span>{r}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </>
                    )}
                  </>
                )}
              </div>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="notas">Notas (opcional)</Label>
              <Textarea
                id="notas"
                value={form.notas}
                onChange={(e) => setForm({ ...form, notas: e.target.value })}
                rows={2}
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

function ReqLinha({ ok, label }: { ok: boolean; label: string }) {
  return (
    <div className="flex items-center gap-2 text-[12.5px]">
      <span
        className={
          "flex size-4 shrink-0 items-center justify-center rounded-full " +
          (ok ? "bg-neon text-[#06120c]" : "bg-muted text-muted-foreground")
        }
      >
        {ok ? (
          <Check className="size-3" strokeWidth={3} />
        ) : (
          <Minus className="size-3" />
        )}
      </span>
      <span className={ok ? "" : "text-muted-foreground"}>{label}</span>
    </div>
  );
}
