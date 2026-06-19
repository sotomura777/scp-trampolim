"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import {
  ArrowLeft,
  MapPin,
  Plus,
  Trash2,
  Download,
  Save,
  Flame,
  Trophy,
  Bell,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { ESCALAO_LABEL, DIVISAO_LABEL } from "@/lib/labels";
import { formatarData } from "@/lib/semana";
import {
  inscreverAtletas,
  removerInscricao,
  guardarResultado,
  guardarLogistica,
} from "../actions";

type Insc = {
  id: string;
  atletaNome: string;
  escalao: string;
  divisao: string;
  resultadoDD: number | null;
  resultadoExec: number | null;
  resultadoTOF: number | null;
  resultadoTotal: number | null;
  classificacao: number | null;
  notas: string | null;
  grupo: string | null;
  diaProva: string | null;
  horaAquecimento: string | null;
  horaProva: string | null;
};
type Cand = { id: string; nome: string };
type Row = {
  id: string;
  atletaNome: string;
  escalao: string;
  divisao: string;
  dd: string;
  exec: string;
  tof: string;
  classif: string;
  notas: string;
  grupo: string;
  dia: string;
  aquec: string;
  prova: string;
};

const ns = (n: number | null) => (n == null ? "" : String(n));

type Status =
  | "none"
  | "agendado"
  | "em_breve"
  | "a_aquecer"
  | "a_competir"
  | "terminado";

function hmMin(s: string): number {
  const [h, m] = s.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}
function todayLocal(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate(),
  ).padStart(2, "0")}`;
}
function statusDe(
  r: { dia: string; aquec: string; prova: string },
  nowMin: number,
  today: string,
): { s: Status; faltam?: number } {
  if (!r.dia || r.dia !== today || !r.aquec) return { s: "none" };
  const a = hmMin(r.aquec);
  const p = r.prova ? hmMin(r.prova) : null;
  if (p != null && nowMin >= p && nowMin < p + 120) return { s: "a_competir" };
  if (nowMin >= a && (p == null || nowMin < p)) return { s: "a_aquecer" };
  const diff = a - nowMin;
  if (diff > 0 && diff <= 30) return { s: "em_breve", faltam: diff };
  if (diff > 30) return { s: "agendado" };
  return { s: "terminado" };
}
const ROW_CLS: Record<Status, string> = {
  none: "",
  agendado: "",
  em_breve: "bg-amber-100/70",
  a_aquecer: "bg-sporting-gold/20",
  a_competir: "bg-sporting-green/15",
  terminado: "opacity-50",
};
const DOT_CLS: Record<Status, string> = {
  none: "",
  agendado: "",
  em_breve: "bg-amber-500",
  a_aquecer: "bg-sporting-gold",
  a_competir: "bg-sporting-green",
  terminado: "",
};
const NOME_CLS: Record<Status, string> = {
  none: "",
  agendado: "",
  em_breve: "text-amber-700",
  a_aquecer: "font-semibold text-sporting-green-dark",
  a_competir: "font-semibold text-sporting-green",
  terminado: "text-muted-foreground",
};

export function CompeticaoDetalhe({
  id,
  nome,
  local,
  dataInicio,
  dataFim,
  escalaoAlvo,
  divisaoAlvo,
  inscricoes,
  candidatos,
}: {
  id: string;
  nome: string;
  local: string;
  dataInicio: string;
  dataFim: string | null;
  escalaoAlvo: string | null;
  divisaoAlvo: string | null;
  inscricoes: Insc[];
  candidatos: Cand[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [rows, setRows] = useState<Row[]>(
    inscricoes.map((i) => ({
      id: i.id,
      atletaNome: i.atletaNome,
      escalao: i.escalao,
      divisao: i.divisao,
      dd: ns(i.resultadoDD),
      exec: ns(i.resultadoExec),
      tof: ns(i.resultadoTOF),
      classif: ns(i.classificacao),
      notas: i.notas ?? "",
      grupo: i.grupo ?? "",
      dia: i.diaProva ?? "",
      aquec: i.horaAquecimento ?? "",
      prova: i.horaProva ?? "",
    })),
  );
  const [dialog, setDialog] = useState(false);
  const [sel, setSel] = useState<string[]>([]);

  // Painel ao vivo: tick a cada 30s
  const [agora, setAgora] = useState(() => Date.now());
  useEffect(() => {
    const i = setInterval(() => setAgora(Date.now()), 30000);
    return () => clearInterval(i);
  }, []);
  const hoje = todayLocal();
  const nowD = new Date(agora);
  const nowMin = nowD.getHours() * 60 + nowD.getMinutes();
  const comStatus = rows.map((r) => ({ r, ...statusDe(r, nowMin, hoje) }));
  const emBreve = comStatus.filter((x) => x.s === "em_breve");
  const aAquecer = comStatus.filter((x) => x.s === "a_aquecer");
  const aCompetir = comStatus.filter((x) => x.s === "a_competir");

  function nomeCell(r: Row) {
    const { s } = statusDe(r, nowMin, hoje);
    return (
      <span className="flex items-center gap-1.5">
        {DOT_CLS[s] && (
          <span className={cn("size-2 shrink-0 rounded-full", DOT_CLS[s])} />
        )}
        <span className={NOME_CLS[s]}>{r.atletaNome}</span>
      </span>
    );
  }

  // Aviso (toast) único quando entra na janela dos 30 min
  const avisados = useRef<Set<string>>(new Set());
  useEffect(() => {
    for (const x of emBreve) {
      if (!avisados.current.has(x.r.id)) {
        avisados.current.add(x.r.id);
        toast.warning(
          `Faltam ${x.faltam} min para o aquecimento — ${x.r.atletaNome}${
            x.r.grupo ? ` (Grupo ${x.r.grupo})` : ""
          }`,
        );
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agora]);

  function total(r: Row): number {
    return (
      (parseFloat(r.dd) || 0) +
      (parseFloat(r.exec) || 0) +
      (parseFloat(r.tof) || 0)
    );
  }
  function setRow(id: string, patch: Partial<Row>) {
    setRows((p) => p.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  }
  function salvarLinha(rid: string) {
    const r = rows.find((x) => x.id === rid);
    if (r) guardar(r);
  }
  function setRowL(id: string, patch: Partial<Row>) {
    setRows((p) => p.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  }
  function salvarLogistica(rid: string) {
    const r = rows.find((x) => x.id === rid);
    if (!r) return;
    startTransition(async () => {
      const res = await guardarLogistica(id, r.id, {
        grupo: r.grupo || null,
        diaProva: r.dia || null,
        horaAquecimento: r.aquec || null,
        horaProva: r.prova || null,
      });
      if (res.ok) toast.success("Horários guardados.");
      else toast.error(res.error ?? "Erro.");
    });
  }
  function guardar(r: Row) {
    startTransition(async () => {
      const res = await guardarResultado(id, r.id, {
        resultadoDD: r.dd === "" ? null : r.dd,
        resultadoExec: r.exec === "" ? null : r.exec,
        resultadoTOF: r.tof === "" ? null : r.tof,
        classificacao: r.classif === "" ? null : r.classif,
        notas: r.notas || null,
      });
      if (res.ok) {
        toast.success("Resultado guardado.");
        router.refresh();
      } else toast.error(res.error ?? "Erro.");
    });
  }
  function remover(rid: string) {
    if (!confirm("Remover inscrição?")) return;
    startTransition(async () => {
      const res = await removerInscricao(id, rid);
      if (res.ok) {
        toast.success("Inscrição removida.");
        router.refresh();
      } else toast.error(res.error ?? "Erro.");
    });
  }
  function inscrever() {
    if (sel.length === 0) return;
    startTransition(async () => {
      const res = await inscreverAtletas(id, sel);
      if (res.ok) {
        toast.success("Atletas inscritos.");
        setDialog(false);
        setSel([]);
        router.refresh();
      } else toast.error(res.error ?? "Erro.");
    });
  }

  function exportarCSV() {
    const head = [
      "Atleta",
      "Escalão",
      "Divisão",
      "DD",
      "Exec",
      "TOF",
      "Total",
      "Classificação",
      "Notas",
    ];
    const linhas = rows.map((r) =>
      [
        r.atletaNome,
        ESCALAO_LABEL[r.escalao] ?? r.escalao,
        DIVISAO_LABEL[r.divisao] ?? r.divisao,
        r.dd,
        r.exec,
        r.tof,
        total(r).toFixed(2),
        r.classif,
        (r.notas ?? "").replace(/"/g, '""'),
      ]
        .map((c) => `"${c}"`)
        .join(","),
    );
    const csv = [head.join(","), ...linhas].join("\n");
    const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${nome.replace(/[^a-z0-9]+/gi, "_")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div>
      <Link
        href="/competicoes"
        className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Competições
      </Link>

      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">{nome}</h1>
          <div className="flex flex-wrap items-center gap-x-3 text-sm text-muted-foreground">
            <span className="flex items-center gap-1">
              <MapPin className="size-3.5" /> {local}
            </span>
            <span>
              {formatarData(dataInicio)}
              {dataFim ? ` – ${formatarData(dataFim)}` : ""}
            </span>
            {escalaoAlvo && (
              <Badge variant="secondary">{ESCALAO_LABEL[escalaoAlvo]}</Badge>
            )}
            {divisaoAlvo && (
              <Badge variant="outline">{DIVISAO_LABEL[divisaoAlvo]}</Badge>
            )}
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={exportarCSV} disabled={rows.length === 0}>
            <Download className="size-4" /> Exportar CSV
          </Button>
          <Button onClick={() => setDialog(true)}>
            <Plus className="size-4" /> Inscrever
          </Button>
        </div>
      </div>

      {/* Painel ao vivo (dia de prova) */}
      {comStatus.some((x) => x.s !== "none") && (
        <div className="mb-5 rounded-lg border-2 border-sporting-green/40 bg-sporting-cream/60 p-4 dark:bg-card">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-semibold">
              <Bell className="size-4 text-sporting-green" /> Dia de prova — ao
              vivo
            </h2>
            <span className="text-sm tabular-nums text-muted-foreground">
              {String(nowD.getHours()).padStart(2, "0")}:
              {String(nowD.getMinutes()).padStart(2, "0")}
            </span>
          </div>

          {emBreve.length > 0 && (
            <div className="mb-3 space-y-1">
              {emBreve.map((x) => (
                <div
                  key={x.r.id}
                  className="flex items-center gap-2 rounded-md bg-amber-100 px-3 py-2 text-sm text-amber-900"
                >
                  <Bell className="size-4 shrink-0" />
                  <span>
                    <strong>Faltam {x.faltam} min</strong> para o aquecimento de{" "}
                    <strong>{x.r.atletaNome}</strong>
                    {x.r.grupo ? ` (Grupo ${x.r.grupo})` : ""} —{" "}
                    {x.r.aquec}
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-md border bg-background p-3">
              <div className="mb-2 flex items-center gap-2 text-sm font-medium text-sporting-gold">
                <Flame className="size-4" /> A aquecer no trampolim (
                {aAquecer.length})
              </div>
              {aAquecer.length === 0 ? (
                <p className="text-xs text-muted-foreground">Ninguém de momento.</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {aAquecer.map((x) => (
                    <Badge
                      key={x.r.id}
                      className="bg-sporting-gold text-sporting-green-dark hover:bg-sporting-gold"
                    >
                      {x.r.atletaNome}
                      {x.r.grupo ? ` · ${x.r.grupo}` : ""}
                    </Badge>
                  ))}
                </div>
              )}
            </div>
            <div className="rounded-md border bg-background p-3">
              <div className="mb-2 flex items-center gap-2 text-sm font-medium text-sporting-green">
                <Trophy className="size-4" /> A competir ({aCompetir.length})
              </div>
              {aCompetir.length === 0 ? (
                <p className="text-xs text-muted-foreground">Ninguém de momento.</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {aCompetir.map((x) => (
                    <Badge key={x.r.id} className="bg-sporting-green text-white">
                      {x.r.atletaNome}
                      {x.r.grupo ? ` · ${x.r.grupo}` : ""}
                    </Badge>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="mt-3 flex flex-wrap gap-3 text-xs text-muted-foreground">
            <span className="flex items-center gap-1">
              <span className="size-3 rounded-sm bg-amber-200" /> Em breve (30
              min)
            </span>
            <span className="flex items-center gap-1">
              <span className="size-3 rounded-sm bg-sporting-gold/40" /> A aquecer
            </span>
            <span className="flex items-center gap-1">
              <span className="size-3 rounded-sm bg-sporting-green/30" /> A
              competir
            </span>
          </div>
        </div>
      )}

      {rows.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">
          Sem atletas inscritos.
        </p>
      ) : (
        <Tabs defaultValue="horarios">
          <TabsList>
            <TabsTrigger value="horarios">Horários e grupos</TabsTrigger>
            <TabsTrigger value="resultados">Resultados</TabsTrigger>
          </TabsList>

          <TabsContent value="horarios" className="mt-3">
            <div className="overflow-x-auto rounded-lg border bg-card">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Atleta</TableHead>
                    <TableHead className="w-28">Grupo</TableHead>
                    <TableHead className="w-44">Dia</TableHead>
                    <TableHead className="w-28">Aquecimento</TableHead>
                    <TableHead className="w-28">Prova</TableHead>
                    <TableHead className="w-14 text-right">Guardar</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((r) => (
                    <TableRow
                      key={r.id}
                      className={cn(ROW_CLS[statusDe(r, nowMin, hoje).s])}
                    >
                      <TableCell className="font-medium">
                        {nomeCell(r)}
                      </TableCell>
                      <TableCell>
                        <Input
                          className="h-8 w-24"
                          value={r.grupo}
                          onChange={(e) => setRowL(r.id, { grupo: e.target.value })}
                          onBlur={() => salvarLogistica(r.id)}
                          placeholder="ex.: A"
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          type="date"
                          min={dataInicio}
                          max={dataFim ?? undefined}
                          className="h-8"
                          value={r.dia}
                          onChange={(e) => setRowL(r.id, { dia: e.target.value })}
                          onBlur={() => salvarLogistica(r.id)}
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          type="time"
                          className="h-8 w-24"
                          value={r.aquec}
                          onChange={(e) => setRowL(r.id, { aquec: e.target.value })}
                          onBlur={() => salvarLogistica(r.id)}
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          type="time"
                          className="h-8 w-24"
                          value={r.prova}
                          onChange={(e) => setRowL(r.id, { prova: e.target.value })}
                          onBlur={() => salvarLogistica(r.id)}
                        />
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-8"
                          onClick={() => salvarLogistica(r.id)}
                          disabled={pending}
                          aria-label="Guardar"
                        >
                          <Save className="size-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </TabsContent>

          <TabsContent value="resultados" className="mt-3">
            <div className="overflow-x-auto rounded-lg border bg-card">
              <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Atleta</TableHead>
                <TableHead className="w-20">DD</TableHead>
                <TableHead className="w-20">Exec</TableHead>
                <TableHead className="w-20">TOF</TableHead>
                <TableHead className="w-20 text-right">Total</TableHead>
                <TableHead className="w-20">Class.</TableHead>
                <TableHead>Notas</TableHead>
                <TableHead className="w-24 text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="font-medium">{nomeCell(r)}</TableCell>
                  <TableCell>
                    <Input
                      type="number"
                      step="0.1"
                      className="h-8 w-16"
                      value={r.dd}
                      onChange={(e) => setRow(r.id, { dd: e.target.value })}
                      onBlur={() => salvarLinha(r.id)}
                    />
                  </TableCell>
                  <TableCell>
                    <Input
                      type="number"
                      step="0.1"
                      className="h-8 w-16"
                      value={r.exec}
                      onChange={(e) => setRow(r.id, { exec: e.target.value })}
                      onBlur={() => salvarLinha(r.id)}
                    />
                  </TableCell>
                  <TableCell>
                    <Input
                      type="number"
                      step="0.1"
                      className="h-8 w-16"
                      value={r.tof}
                      onChange={(e) => setRow(r.id, { tof: e.target.value })}
                      onBlur={() => salvarLinha(r.id)}
                    />
                  </TableCell>
                  <TableCell className="text-right font-semibold tabular-nums">
                    {total(r).toFixed(2)}
                  </TableCell>
                  <TableCell>
                    <Input
                      type="number"
                      className="h-8 w-14"
                      value={r.classif}
                      onChange={(e) => setRow(r.id, { classif: e.target.value })}
                      onBlur={() => salvarLinha(r.id)}
                    />
                  </TableCell>
                  <TableCell>
                    <Input
                      className="h-8"
                      value={r.notas}
                      onChange={(e) => setRow(r.id, { notas: e.target.value })}
                      onBlur={() => salvarLinha(r.id)}
                    />
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-8"
                        onClick={() => guardar(r)}
                        disabled={pending}
                        aria-label="Guardar"
                      >
                        <Save className="size-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-8"
                        onClick={() => remover(r.id)}
                        aria-label="Remover"
                      >
                        <Trash2 className="size-4 text-destructive" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
            </div>
          </TabsContent>
        </Tabs>
      )}

      <Dialog open={dialog} onOpenChange={setDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Inscrever atletas</DialogTitle>
          </DialogHeader>
          {candidatos.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Não há atletas elegíveis por inscrever.
            </p>
          ) : (
            <div className="max-h-72 overflow-y-auto rounded-md border p-1">
              {candidatos.map((c) => (
                <label
                  key={c.id}
                  className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-accent"
                >
                  <input
                    type="checkbox"
                    className="size-4 accent-sporting-green"
                    checked={sel.includes(c.id)}
                    onChange={() =>
                      setSel((p) =>
                        p.includes(c.id)
                          ? p.filter((x) => x !== c.id)
                          : [...p, c.id],
                      )
                    }
                  />
                  {c.nome}
                </label>
              ))}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialog(false)}>
              Cancelar
            </Button>
            <Button onClick={inscrever} disabled={pending || sel.length === 0}>
              Inscrever ({sel.length})
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
