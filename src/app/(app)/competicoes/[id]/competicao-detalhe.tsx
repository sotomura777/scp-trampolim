"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import * as XLSX from "xlsx";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import {
  ArrowLeft,
  Plus,
  Trash2,
  Download,
  Save,
  Flame,
  Trophy,
  Bell,
  Radio,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
  guardarHorarioFase,
  removerHorarioFase,
  definirCompeticaoEmDireto,
} from "../actions";

type Fase = "QUALIFICACAO" | "SEMIFINAL" | "FINAL";
type ExDto = {
  fase: Fase;
  exercicio: string;
  ordem: number;
  dd: number | null;
  exec: number | null;
  tof: number | null;
  hd: number | null;
  total: number | null;
};
type HorarioDto = {
  fase: Fase;
  grupo: string | null;
  dia: string | null;
  horaAquecimento: string | null;
  horaProva: string | null;
};
type Insc = {
  id: string;
  atletaNome: string;
  escalao: string;
  divisao: string;
  dataNascimento: string;
  numeroFiliado: string | null;
  escalaoSenior: boolean;
  exercicios: ExDto[];
  resultadoTotal: number | null;
  classificacao: number | null;
  notas: string | null;
  horarios: HorarioDto[];
  minimo: number | null;
  minimoSuspeito: boolean;
  minimoElite: number | null;
};
type Cand = { id: string; nome: string };
type Row = {
  id: string;
  atletaNome: string;
  escalao: string;
  divisao: string;
  classif: string;
  notas: string;
};
type HCell = { grupo: string; dia: string; aquec: string; prova: string };
const FASES: Fase[] = ["QUALIFICACAO", "SEMIFINAL", "FINAL"];
const FASE_LABEL: Record<Fase, string> = {
  QUALIFICACAO: "Preliminares",
  SEMIFINAL: "Semifinais",
  FINAL: "Finais",
};

const ns = (n: number | null) => (n == null ? "" : String(n));

// Modelo de exercícios por inscrito: qualificação (F1+F2, ou 2 tentativas nos
// seniores) + semifinal + final (opcionais).
type ExTemplate = { fase: Fase; exercicio: string; ordem: number };
function template(isSenior: boolean): ExTemplate[] {
  return [
    { fase: "QUALIFICACAO", exercicio: isSenior ? "Tentativa 1" : "F1", ordem: 0 },
    { fase: "QUALIFICACAO", exercicio: isSenior ? "Tentativa 2" : "F2", ordem: 1 },
    { fase: "SEMIFINAL", exercicio: "Série", ordem: 0 },
    { fase: "FINAL", exercicio: "Série", ordem: 0 },
  ];
}
const exKey = (iid: string, fase: Fase, ordem: number) =>
  `${iid}|${fase}|${ordem}`;
type ExCell = { dd: string; exec: string; tof: string; hd: string };
const cellVazia: ExCell = { dd: "", exec: "", tof: "", hd: "" };
function cellTotal(c: ExCell): number | null {
  if (!c.dd && !c.exec && !c.tof && !c.hd) return null;
  return (
    (parseFloat(c.dd) || 0) +
    (parseFloat(c.exec) || 0) +
    (parseFloat(c.tof) || 0) +
    (parseFloat(c.hd) || 0) // HD é uma componente da nota (soma)
  );
}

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
  especialidade,
  emCurso: emCursoInicial,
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
  especialidade: string;
  emCurso: boolean;
  inscricoes: Insc[];
  candidatos: Cand[];
}) {
  const router = useRouter();
  const [emCurso, setEmCurso] = useState(emCursoInicial);
  // Em direto -> "modo prova" focado; este toggle abre a edição de resultados.
  const [verEdicao, setVerEdicao] = useState(false);
  const inscMap = new Map(inscricoes.map((i) => [i.id, i]));
  const [pending, startTransition] = useTransition();

  function alternarDireto() {
    const novo = !emCurso;
    setEmCurso(novo);
    startTransition(async () => {
      const res = await definirCompeticaoEmDireto(id, novo);
      if (res.ok) {
        toast.success(novo ? "Competição em direto." : "Saiu de direto.");
        router.refresh();
      } else {
        setEmCurso(!novo);
        toast.error(res.error ?? "Erro ao atualizar.");
      }
    });
  }

  const [rows, setRows] = useState<Row[]>(
    inscricoes.map((i) => ({
      id: i.id,
      atletaNome: i.atletaNome,
      escalao: i.escalao,
      divisao: i.divisao,
      classif: ns(i.classificacao),
      notas: i.notas ?? "",
    })),
  );
  // Horários por fase: inscricaoId|fase -> {grupo,dia,aquec,prova}.
  // A presença da chave = a fase existe para esse atleta.
  const hKey = (iid: string, fase: Fase) => `${iid}|${fase}`;
  const [horarios, setHorarios] = useState<Record<string, HCell>>(() => {
    const m: Record<string, HCell> = {};
    for (const i of inscricoes)
      for (const h of i.horarios)
        m[hKey(i.id, h.fase)] = {
          grupo: h.grupo ?? "",
          dia: h.dia ?? "",
          aquec: h.horaAquecimento ?? "",
          prova: h.horaProva ?? "",
        };
    return m;
  });
  const fasesDe = (iid: string): Fase[] =>
    FASES.filter((f) => horarios[hKey(iid, f)] !== undefined);
  function setHorario(iid: string, fase: Fase, patch: Partial<HCell>) {
    setHorarios((p) => {
      const k = hKey(iid, fase);
      return { ...p, [k]: { ...(p[k] ?? { grupo: "", dia: "", aquec: "", prova: "" }), ...patch } };
    });
  }
  // Notas por exercício: chave inscricaoId|fase|ordem
  const [exVals, setExVals] = useState<Record<string, ExCell>>(() => {
    const m: Record<string, ExCell> = {};
    for (const i of inscricoes)
      for (const e of i.exercicios)
        m[exKey(i.id, e.fase, e.ordem)] = {
          dd: ns(e.dd),
          exec: ns(e.exec),
          tof: ns(e.tof),
          hd: ns(e.hd),
        };
    return m;
  });
  const getCell = (iid: string, fase: Fase, ordem: number): ExCell =>
    exVals[exKey(iid, fase, ordem)] ?? cellVazia;
  const setCell = (
    iid: string,
    fase: Fase,
    ordem: number,
    patch: Partial<ExCell>,
  ) =>
    setExVals((p) => {
      const k = exKey(iid, fase, ordem);
      return { ...p, [k]: { ...(p[k] ?? cellVazia), ...patch } };
    });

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
  // Eventos ao vivo = cada (atleta × fase) com horário, achatado.
  type Evento = {
    iid: string;
    atletaNome: string;
    fase: Fase;
    grupo: string;
    dia: string;
    aquec: string;
    prova: string;
  };
  const eventos: Evento[] = [];
  for (const r of rows)
    for (const f of fasesDe(r.id)) {
      const h = horarios[hKey(r.id, f)];
      eventos.push({
        iid: r.id,
        atletaNome: r.atletaNome,
        fase: f,
        grupo: h.grupo,
        dia: h.dia,
        aquec: h.aquec,
        prova: h.prova,
      });
    }
  const comStatus = eventos.map((e) => ({ e, ...statusDe(e, nowMin, hoje) }));
  const emBreve = comStatus.filter((x) => x.s === "em_breve");
  const aAquecer = comStatus.filter((x) => x.s === "a_aquecer");
  const aCompetir = comStatus.filter((x) => x.s === "a_competir");
  // Próximos a entrar (em breve + agendados de hoje), ordenados por hora.
  const proximos = comStatus
    .filter(
      (x) =>
        (x.s === "em_breve" || x.s === "agendado") &&
        x.e.aquec &&
        x.e.dia === hoje,
    )
    .map((x) => ({ ...x, faltam: hmMin(x.e.aquec) - nowMin }))
    .sort((a, b) => a.faltam - b.faltam)
    .slice(0, 6);
  const houveProva = comStatus.some((x) => x.s !== "none");

  const PRIO: Status[] = [
    "a_competir",
    "a_aquecer",
    "em_breve",
    "agendado",
    "terminado",
    "none",
  ];
  function statusInscrito(iid: string): Status {
    let melhor: Status = "none";
    for (const f of fasesDe(iid)) {
      const { s } = statusDe(horarios[hKey(iid, f)], nowMin, hoje);
      if (PRIO.indexOf(s) < PRIO.indexOf(melhor)) melhor = s;
    }
    return melhor;
  }
  function nomeCell(iid: string, atletaNome: string) {
    const s = statusInscrito(iid);
    return (
      <span className="flex items-center gap-1.5">
        {DOT_CLS[s] && (
          <span className={cn("size-2 shrink-0 rounded-full", DOT_CLS[s])} />
        )}
        <span className={NOME_CLS[s]}>{atletaNome}</span>
      </span>
    );
  }

  // Aviso (toast) único quando entra na janela dos 30 min
  const avisados = useRef<Set<string>>(new Set());
  useEffect(() => {
    for (const x of emBreve) {
      const chave = `${x.e.iid}|${x.e.fase}`;
      if (!avisados.current.has(chave)) {
        avisados.current.add(chave);
        toast.warning(
          `Faltam ${x.faltam} min para o aquecimento — ${x.e.atletaNome} · ${FASE_LABEL[x.e.fase]}${
            x.e.grupo ? ` (Grupo ${x.e.grupo})` : ""
          }`,
        );
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agora]);

  // Total de qualificação: sénior = melhor das 2 tentativas; resto = F1 + F2.
  function totalQualif(iid: string, isSenior: boolean): number | null {
    const t0 = cellTotal(getCell(iid, "QUALIFICACAO", 0));
    const t1 = cellTotal(getCell(iid, "QUALIFICACAO", 1));
    if (t0 == null && t1 == null) return null;
    if (isSenior) return Math.max(t0 ?? -Infinity, t1 ?? -Infinity);
    return (t0 ?? 0) + (t1 ?? 0);
  }
  function totalFase(iid: string, fase: Fase): number | null {
    return cellTotal(getCell(iid, fase, 0));
  }

  function setRow(rid: string, patch: Partial<Row>) {
    setRows((p) => p.map((r) => (r.id === rid ? { ...r, ...patch } : r)));
  }
  function salvarHorario(iid: string, fase: Fase) {
    const h = horarios[hKey(iid, fase)];
    if (!h) return;
    startTransition(async () => {
      const res = await guardarHorarioFase(id, iid, {
        fase,
        grupo: h.grupo || null,
        dia: h.dia || null,
        horaAquecimento: h.aquec || null,
        horaProva: h.prova || null,
      });
      if (!res.ok) toast.error(res.error ?? "Erro.");
    });
  }
  function adicionarFase(iid: string, fase: Fase) {
    setHorario(iid, fase, {});
    startTransition(async () => {
      const res = await guardarHorarioFase(id, iid, { fase });
      if (!res.ok) toast.error(res.error ?? "Erro.");
    });
  }
  function removerFase(iid: string, fase: Fase) {
    setHorarios((p) => {
      const m = { ...p };
      delete m[hKey(iid, fase)];
      return m;
    });
    startTransition(async () => {
      const res = await removerHorarioFase(id, iid, fase);
      if (!res.ok) toast.error(res.error ?? "Erro.");
    });
  }
  function guardarAtleta(rid: string) {
    const r = rows.find((x) => x.id === rid);
    const insc = inscMap.get(rid);
    if (!r || !insc) return;
    const tmpl = template(insc.escalaoSenior);
    const exercicios = tmpl.map((t) => {
      const c = getCell(rid, t.fase, t.ordem);
      return {
        fase: t.fase,
        exercicio: t.exercicio,
        ordem: t.ordem,
        dd: c.dd === "" ? null : c.dd,
        exec: c.exec === "" ? null : c.exec,
        tof: c.tof === "" ? null : c.tof,
        hd: c.hd === "" ? null : c.hd,
      };
    });
    startTransition(async () => {
      const res = await guardarResultado(id, rid, {
        exercicios,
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
      "Qualif. 1",
      "Qualif. 2",
      "Total qualif.",
      "Semifinal",
      "Final",
      "Classificação",
      "Notas",
    ];
    const fmt = (n: number | null) => (n == null ? "" : n.toFixed(2));
    const linhas = rows.map((r) => {
      const insc = inscMap.get(r.id);
      const isSenior = insc?.escalaoSenior ?? false;
      return [
        r.atletaNome,
        ESCALAO_LABEL[r.escalao] ?? r.escalao,
        DIVISAO_LABEL[r.divisao] ?? r.divisao,
        fmt(cellTotal(getCell(r.id, "QUALIFICACAO", 0))),
        fmt(cellTotal(getCell(r.id, "QUALIFICACAO", 1))),
        fmt(totalQualif(r.id, isSenior)),
        fmt(totalFase(r.id, "SEMIFINAL")),
        fmt(totalFase(r.id, "FINAL")),
        r.classif,
        (r.notas ?? "").replace(/"/g, '""'),
      ]
        .map((c) => `"${c}"`)
        .join(",");
    });
    const csv = [head.join(","), ...linhas].join("\n");
    const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${nome.replace(/[^a-z0-9]+/gi, "_")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  // Excel com os dados dos atletas para a inscrição na FGP.
  function exportarInscricaoFGP() {
    const fmtData = (iso: string) => {
      const [y, m, d] = iso.split("-");
      return `${d}/${m}/${y}`;
    };
    const dados = rows.map((r) => {
      const insc = inscMap.get(r.id);
      return {
        Nome: r.atletaNome,
        "Data de nascimento": insc ? fmtData(insc.dataNascimento) : "",
        Escalão: ESCALAO_LABEL[r.escalao] ?? r.escalao,
        "Nº filiado FGP": insc?.numeroFiliado ?? "",
      };
    });
    const ws = XLSX.utils.json_to_sheet(dados);
    ws["!cols"] = [{ wch: 28 }, { wch: 18 }, { wch: 16 }, { wch: 16 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Inscrição");
    XLSX.writeFile(wb, `Inscricao_${nome.replace(/[^a-z0-9]+/gi, "_")}.xlsx`);
  }

  return (
    <div className="flex max-w-[1240px] flex-col gap-4">
      <Link
        href="/competicoes"
        className="inline-flex items-center gap-1 font-mono text-[11px] uppercase tracking-wide text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Competições
      </Link>

      {/* ===== HERO ===== */}
      <div className="relative overflow-hidden rounded-[14px] bg-gradient-to-br from-[var(--eq-green)] to-[var(--eq-green-dark)] shadow-[0_0_26px_var(--eq-glow)]">
        <div className="h-2 bg-[repeating-linear-gradient(90deg,rgba(255,255,255,.9)_0_16px,transparent_16px_24px)] opacity-50" />
        <div className="flex flex-wrap items-center gap-5 px-6 py-[22px]">
          <div className="min-w-0 flex-1">
            <div className="font-mono text-[10.5px] uppercase tracking-[2px] text-white/70">
              PROVA · {formatarData(dataInicio)}
              {dataFim ? ` – ${formatarData(dataFim)}` : ""} · {local}
            </div>
            <div className="font-display mt-2 text-[30px] uppercase leading-none text-white">
              {nome}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <span className="rounded-md border border-white/30 px-2 py-1 font-mono text-[9px] uppercase tracking-wide text-white/85">
                {especialidade}
              </span>
              {escalaoAlvo && (
                <span className="rounded-md border border-white/30 px-2 py-1 font-mono text-[9px] uppercase tracking-wide text-white/85">
                  {ESCALAO_LABEL[escalaoAlvo]}
                </span>
              )}
              {divisaoAlvo && (
                <span className="rounded-md border border-white/30 px-2 py-1 font-mono text-[9px] uppercase tracking-wide text-white/85">
                  {DIVISAO_LABEL[divisaoAlvo]}
                </span>
              )}
            </div>
          </div>
          <div className="shrink-0 text-right">
            <div className="font-mono text-[9px] tracking-[2px] text-white/70">
              INSCRITOS
            </div>
            <div className="font-display text-[38px] leading-none text-white">
              {rows.length}
            </div>
          </div>
        </div>
      </div>

      {/* ===== AÇÕES ===== */}
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant={emCurso ? "secondary" : "default"}
          onClick={alternarDireto}
        >
          <Radio className={cn("size-4", emCurso && "animate-pulse")} />
          {emCurso ? "Sair de direto" : "Pôr em direto"}
        </Button>
        {emCurso && (
          <Button variant="outline" onClick={() => setVerEdicao((v) => !v)}>
            {verEdicao ? (
              <>
                <Radio className="size-4" /> Modo prova
              </>
            ) : (
              <>
                <Save className="size-4" /> Editar resultados
              </>
            )}
          </Button>
        )}
        <div className="ml-auto flex flex-wrap justify-end gap-2">
          <Button
            variant="outline"
            onClick={exportarInscricaoFGP}
            disabled={rows.length === 0}
          >
            <Download className="size-4" /> Excel inscrição FGP
          </Button>
          <Button
            variant="outline"
            onClick={exportarCSV}
            disabled={rows.length === 0}
          >
            <Download className="size-4" /> Resultados CSV
          </Button>
          <Button onClick={() => setDialog(true)}>
            <Plus className="size-4" /> Inscrever
          </Button>
        </div>
      </div>

      {/* ===== MODO PROVA (em direto) ===== */}
      {emCurso && !verEdicao && (
        <div className="overflow-hidden rounded-[16px] border border-neon/40 bg-raise shadow-[0_0_28px_var(--eq-glow)]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3">
            <h2 className="font-black-eq flex items-center gap-2 text-[14px] tracking-wide">
              <span className="size-2.5 animate-eq-pulse rounded-full bg-neon shadow-[0_0_10px_var(--eq-neon)]" />
              EM DIRETO
            </h2>
            <span className="font-display text-[34px] leading-none tabular-nums text-neon">
              {String(nowD.getHours()).padStart(2, "0")}:
              {String(nowD.getMinutes()).padStart(2, "0")}
            </span>
          </div>

          {!houveProva ? (
            <p className="px-5 py-8 text-center text-sm text-muted-foreground">
              Ainda sem horários para hoje. Define os horários por fase no
              separador “Editar resultados”.
            </p>
          ) : (
            <div className="space-y-5 p-5">
              {/* A competir agora */}
              <div>
                <div className="font-black-eq mb-2 flex items-center gap-2 text-[12px] tracking-wide text-neon-ink">
                  <Trophy className="size-4" /> A COMPETIR AGORA
                </div>
                {aCompetir.length === 0 ? (
                  <p className="font-mono text-[11px] text-muted-foreground">
                    Ninguém a competir de momento.
                  </p>
                ) : (
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {aCompetir.map((x) => (
                      <div
                        key={`${x.e.iid}|${x.e.fase}`}
                        className="rounded-[12px] border border-neon/50 bg-neon/10 px-4 py-3"
                      >
                        <div className="text-[18px] font-bold leading-tight">
                          {x.e.atletaNome}
                        </div>
                        <div className="font-mono text-[10px] uppercase tracking-wide text-muted-foreground">
                          {FASE_LABEL[x.e.fase]}
                          {x.e.grupo ? ` · Grupo ${x.e.grupo}` : ""}
                          {x.e.prova ? ` · ${x.e.prova}` : ""}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* A aquecer */}
              {aAquecer.length > 0 && (
                <div>
                  <div className="font-black-eq mb-2 flex items-center gap-2 text-[12px] tracking-wide text-gold">
                    <Flame className="size-4" /> A AQUECER
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {aAquecer.map((x) => (
                      <span
                        key={`${x.e.iid}|${x.e.fase}`}
                        className="rounded-lg bg-gold px-3 py-1.5 text-[13px] font-bold text-[#06120c]"
                      >
                        {x.e.atletaNome}
                        <span className="ml-1 font-mono text-[10px] font-normal">
                          {FASE_LABEL[x.e.fase]}
                          {x.e.grupo ? ` · ${x.e.grupo}` : ""}
                        </span>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* A seguir */}
              <div>
                <div className="font-black-eq mb-2 flex items-center gap-2 text-[12px] tracking-wide text-muted-foreground">
                  <Bell className="size-4" /> A SEGUIR
                </div>
                {proximos.length === 0 ? (
                  <p className="font-mono text-[11px] text-muted-foreground">
                    Sem ninguém agendado a seguir.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {proximos.map((x) => (
                      <div
                        key={`${x.e.iid}|${x.e.fase}`}
                        className={cn(
                          "flex items-center justify-between gap-3 rounded-[10px] border px-4 py-2",
                          x.s === "em_breve"
                            ? "border-gold/60 bg-amber-100/40"
                            : "border-line bg-card",
                        )}
                      >
                        <span className="min-w-0 truncate">
                          <span className="font-semibold">{x.e.atletaNome}</span>
                          <span className="ml-2 font-mono text-[10px] uppercase tracking-wide text-muted-foreground">
                            {FASE_LABEL[x.e.fase]}
                            {x.e.grupo ? ` · ${x.e.grupo}` : ""}
                          </span>
                        </span>
                        <span className="flex shrink-0 items-center gap-3">
                          <span className="font-mono text-[12px] tabular-nums text-muted-foreground">
                            {x.e.aquec}
                          </span>
                          <span
                            className={cn(
                              "rounded-md px-2 py-0.5 text-[12px] font-bold tabular-nums",
                              x.s === "em_breve"
                                ? "bg-gold text-[#06120c]"
                                : "bg-muted text-foreground",
                            )}
                          >
                            faltam {x.faltam} min
                          </span>
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Painel ao vivo (dia de prova) — escondido no modo prova */}
      {(!emCurso || verEdicao) && houveProva && (
        <div className="rounded-[14px] border border-line bg-raise p-4 shadow-[0_0_18px_var(--eq-glow)]">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-black-eq flex items-center gap-2 text-[13px] tracking-wide">
              <span className="size-2 animate-eq-pulse rounded-full bg-neon shadow-[0_0_8px_var(--eq-neon)]" />
              DIA DE PROVA · AO VIVO
            </h2>
            <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
              {String(nowD.getHours()).padStart(2, "0")}:
              {String(nowD.getMinutes()).padStart(2, "0")}
            </span>
          </div>

          {emBreve.length > 0 && (
            <div className="mb-3 space-y-1">
              {emBreve.map((x) => (
                <div
                  key={`${x.e.iid}|${x.e.fase}`}
                  className="flex items-center gap-2 rounded-[10px] border border-line bg-card px-3 py-2 text-[13px]"
                  style={{ borderLeft: "3px solid var(--eq-gold)" }}
                >
                  <Bell className="size-4 shrink-0 text-gold" />
                  <span>
                    <strong>Faltam {x.faltam} min</strong> para o aquecimento de{" "}
                    <strong>{x.e.atletaNome}</strong> ·{" "}
                    <span className="text-muted-foreground">
                      {FASE_LABEL[x.e.fase]}
                    </span>
                    {x.e.grupo ? ` (Grupo ${x.e.grupo})` : ""} —{" "}
                    <span className="font-mono">{x.e.aquec}</span>
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-[10px] border border-line bg-card p-3">
              <div className="font-black-eq mb-2 flex items-center gap-2 text-[11px] tracking-wide text-gold">
                <Flame className="size-4" /> A AQUECER NO TRAMPOLIM ·{" "}
                {aAquecer.length}
              </div>
              {aAquecer.length === 0 ? (
                <p className="font-mono text-[10px] text-muted-foreground">
                  Ninguém de momento.
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {aAquecer.map((x) => (
                    <span
                      key={`${x.e.iid}|${x.e.fase}`}
                      className="rounded-lg bg-gold px-2 py-1 text-[11px] font-bold text-[#06120c]"
                    >
                      {x.e.atletaNome} · {FASE_LABEL[x.e.fase]}
                      {x.e.grupo ? ` · ${x.e.grupo}` : ""}
                    </span>
                  ))}
                </div>
              )}
            </div>
            <div className="rounded-[10px] border border-line bg-card p-3">
              <div className="font-black-eq mb-2 flex items-center gap-2 text-[11px] tracking-wide text-neon-ink">
                <Trophy className="size-4" /> A COMPETIR · {aCompetir.length}
              </div>
              {aCompetir.length === 0 ? (
                <p className="font-mono text-[10px] text-muted-foreground">
                  Ninguém de momento.
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {aCompetir.map((x) => (
                    <span
                      key={`${x.e.iid}|${x.e.fase}`}
                      className="rounded-lg bg-neon px-2 py-1 text-[11px] font-bold text-[#06120c]"
                    >
                      {x.e.atletaNome} · {FASE_LABEL[x.e.fase]}
                      {x.e.grupo ? ` · ${x.e.grupo}` : ""}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="mt-3 flex flex-wrap gap-3 font-mono text-[9.5px] uppercase tracking-wide text-muted-foreground">
            <span className="flex items-center gap-1">
              <span className="size-3 rounded-sm bg-amber-200" /> Em breve · 30 min
            </span>
            <span className="flex items-center gap-1">
              <span className="size-3 rounded-sm bg-gold/40" /> A aquecer
            </span>
            <span className="flex items-center gap-1">
              <span className="size-3 rounded-sm bg-neon/30" /> A competir
            </span>
          </div>
        </div>
      )}

      {(!emCurso || verEdicao) &&
        (rows.length === 0 ? (
        <div className="rounded-[14px] border border-line bg-card py-8 text-center text-sm text-muted-foreground">
          Sem atletas inscritos.
        </div>
      ) : (
        <Tabs defaultValue="horarios">
          <TabsList>
            <TabsTrigger value="horarios">Horários e grupos</TabsTrigger>
            <TabsTrigger value="resultados">Resultados</TabsTrigger>
          </TabsList>

          <TabsContent value="horarios" className="mt-3">
            <div className="flex flex-col gap-3">
              {rows.map((r) => {
                const fases = fasesDe(r.id);
                const semFase = FASES.filter((f) => !fases.includes(f));
                return (
                  <div
                    key={r.id}
                    className="rounded-[14px] border border-line bg-card p-3"
                  >
                    <div className="mb-2 flex flex-wrap items-center gap-2">
                      <span className="font-medium">
                        {nomeCell(r.id, r.atletaNome)}
                      </span>
                      <span className="font-mono text-[9px] uppercase tracking-wide text-muted-foreground">
                        {ESCALAO_LABEL[r.escalao] ?? r.escalao} ·{" "}
                        {DIVISAO_LABEL[r.divisao] ?? r.divisao}
                      </span>
                      {semFase.length > 0 && (
                        <div className="ml-auto flex gap-1">
                          {semFase.map((f) => (
                            <Button
                              key={f}
                              variant="outline"
                              size="sm"
                              onClick={() => adicionarFase(r.id, f)}
                            >
                              <Plus className="size-3.5" /> {FASE_LABEL[f]}
                            </Button>
                          ))}
                        </div>
                      )}
                    </div>

                    {fases.length === 0 ? (
                      <p className="text-sm text-muted-foreground">
                        Sem fases. Acrescenta uma acima (ex.: Preliminares).
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {fases.map((f) => {
                          const h = horarios[hKey(r.id, f)];
                          const st = statusDe(
                            { dia: h.dia, aquec: h.aquec, prova: h.prova },
                            nowMin,
                            hoje,
                          ).s;
                          return (
                            <div
                              key={f}
                              className={cn(
                                "flex flex-wrap items-center gap-2 rounded-[10px] border border-line px-2 py-1.5",
                                ROW_CLS[st],
                              )}
                            >
                              <span className="w-24 font-black-eq text-[11px] tracking-wide text-neon-ink">
                                {FASE_LABEL[f]}
                              </span>
                              <span className="flex items-center gap-1 font-mono text-[9px] text-muted-foreground">
                                grupo
                                <Input
                                  className="h-8 w-20"
                                  value={h.grupo}
                                  onChange={(e) =>
                                    setHorario(r.id, f, { grupo: e.target.value })
                                  }
                                  onBlur={() => salvarHorario(r.id, f)}
                                  placeholder="A"
                                />
                              </span>
                              <Input
                                type="date"
                                min={dataInicio}
                                max={dataFim ?? undefined}
                                className="h-8 w-40"
                                value={h.dia}
                                onChange={(e) =>
                                  setHorario(r.id, f, { dia: e.target.value })
                                }
                                onBlur={() => salvarHorario(r.id, f)}
                              />
                              <span className="flex items-center gap-1 font-mono text-[9px] text-muted-foreground">
                                aquec
                                <Input
                                  type="time"
                                  className="h-8 w-24"
                                  value={h.aquec}
                                  onChange={(e) =>
                                    setHorario(r.id, f, { aquec: e.target.value })
                                  }
                                  onBlur={() => salvarHorario(r.id, f)}
                                />
                              </span>
                              <span className="flex items-center gap-1 font-mono text-[9px] text-muted-foreground">
                                prova
                                <Input
                                  type="time"
                                  className="h-8 w-24"
                                  value={h.prova}
                                  onChange={(e) =>
                                    setHorario(r.id, f, { prova: e.target.value })
                                  }
                                  onBlur={() => salvarHorario(r.id, f)}
                                />
                              </span>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="ml-auto size-8"
                                onClick={() => removerFase(r.id, f)}
                                aria-label="Remover fase"
                              >
                                <Trash2 className="size-4 text-destructive" />
                              </Button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </TabsContent>

          <TabsContent value="resultados" className="mt-3">
            <div className="flex flex-col gap-3">
              {rows.map((r) => {
                const insc = inscMap.get(r.id);
                if (!insc) return null;
                const isSenior = insc.escalaoSenior;
                const tQ = totalQualif(r.id, isSenior);
                const tS = totalFase(r.id, "SEMIFINAL");
                const tF = totalFase(r.id, "FINAL");
                const pos = parseInt(r.classif, 10);
                const posCor =
                  pos === 1
                    ? "text-gold"
                    : pos === 2 || pos === 3
                      ? "text-neon"
                      : "text-muted-foreground";
                return (
                  <div
                    key={r.id}
                    className="rounded-[14px] border border-line bg-card p-4"
                  >
                    {/* Cabeçalho do atleta */}
                    <div className="mb-3 flex flex-wrap items-center gap-3">
                      <div className="flex items-center gap-1.5">
                        {r.classif && (
                          <span
                            className={cn(
                              "font-display text-[22px] leading-none",
                              posCor,
                            )}
                          >
                            {r.classif}
                          </span>
                        )}
                        <Input
                          type="number"
                          className="h-8 w-12"
                          value={r.classif}
                          onChange={(e) =>
                            setRow(r.id, { classif: e.target.value })
                          }
                          aria-label="Classificação"
                          placeholder="Pos"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="font-medium">
                          {nomeCell(r.id, r.atletaNome)}
                        </div>
                        <div className="font-mono text-[9px] uppercase tracking-wide text-muted-foreground">
                          {ESCALAO_LABEL[r.escalao] ?? r.escalao} ·{" "}
                          {DIVISAO_LABEL[r.divisao] ?? r.divisao}
                          {isSenior ? " · sénior (conta a melhor)" : ""}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-mono text-[8.5px] uppercase tracking-wide text-muted-foreground">
                          Total qualif.
                        </div>
                        <div className="font-display text-[22px] leading-none text-neon">
                          {tQ == null ? "—" : tQ.toFixed(2)}
                        </div>
                        {(() => {
                          if (tQ == null) return null;
                          return (
                            <div className="mt-0.5 space-y-0.5">
                              {insc.minimo != null && (
                                <div
                                  className={cn(
                                    "font-mono text-[9px]",
                                    tQ >= insc.minimo
                                      ? "text-neon-ink"
                                      : "text-[var(--eq-danger)]",
                                  )}
                                  title={
                                    insc.minimoSuspeito
                                      ? "Mínimo possivelmente errado no manual (confirmar com DTN)"
                                      : `Mínimo de apuramento: ${insc.minimo.toFixed(2)}`
                                  }
                                >
                                  {tQ >= insc.minimo ? "✓" : "✗"} apur.{" "}
                                  {insc.minimo.toFixed(2)}
                                  {insc.minimoSuspeito ? " ⚠" : ""}
                                </div>
                              )}
                              {insc.minimoElite != null && (
                                <div
                                  className={cn(
                                    "font-mono text-[9px]",
                                    tQ >= insc.minimoElite
                                      ? "text-gold"
                                      : "text-muted-foreground",
                                  )}
                                  title={`Mínimo de Elite: ${insc.minimoElite.toFixed(2)}`}
                                >
                                  {tQ >= insc.minimoElite ? "✓" : "·"} elite{" "}
                                  {insc.minimoElite.toFixed(2)}
                                </div>
                              )}
                            </div>
                          );
                        })()}
                      </div>
                    </div>

                    {/* Exercícios por fase */}
                    <div className="overflow-x-auto rounded-[10px] border border-line">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead className="font-mono text-[9px] uppercase tracking-wide text-muted-foreground">
                              Exercício
                            </TableHead>
                            <TableHead className="w-20 font-mono text-[9px] uppercase tracking-wide text-muted-foreground">
                              DD
                            </TableHead>
                            <TableHead className="w-20 font-mono text-[9px] uppercase tracking-wide text-muted-foreground">
                              Exec
                            </TableHead>
                            <TableHead className="w-20 font-mono text-[9px] uppercase tracking-wide text-muted-foreground">
                              ToF
                            </TableHead>
                            <TableHead className="w-20 font-mono text-[9px] uppercase tracking-wide text-muted-foreground">
                              HD
                            </TableHead>
                            <TableHead className="w-24 text-right font-mono text-[9px] uppercase tracking-wide text-muted-foreground">
                              Total
                            </TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {template(isSenior).map((t) => {
                            const c = getCell(r.id, t.fase, t.ordem);
                            const ct = cellTotal(c);
                            const faseLabel =
                              t.fase === "QUALIFICACAO"
                                ? "Qualif."
                                : t.fase === "SEMIFINAL"
                                  ? "Semifinal"
                                  : "Final";
                            return (
                              <TableRow key={`${t.fase}-${t.ordem}`}>
                                <TableCell className="font-medium">
                                  <span>{t.exercicio}</span>
                                  <span className="ml-1.5 font-mono text-[9px] uppercase tracking-wide text-muted-foreground">
                                    {faseLabel}
                                  </span>
                                </TableCell>
                                {(["dd", "exec", "tof", "hd"] as const).map(
                                  (k) => (
                                    <TableCell key={k}>
                                      <Input
                                        type="number"
                                        step="0.1"
                                        className="h-8 w-16 font-mono"
                                        value={c[k]}
                                        onChange={(e) =>
                                          setCell(r.id, t.fase, t.ordem, {
                                            [k]: e.target.value,
                                          })
                                        }
                                      />
                                    </TableCell>
                                  ),
                                )}
                                <TableCell className="text-right">
                                  <span className="font-mono text-[13px] text-foreground">
                                    {ct == null ? "—" : ct.toFixed(2)}
                                  </span>
                                </TableCell>
                              </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
                    </div>

                    {/* Totais semifinal/final + notas + ações */}
                    <div className="mt-3 flex flex-wrap items-end gap-3">
                      {tS != null && (
                        <div className="rounded-[8px] border border-line px-3 py-1.5">
                          <div className="font-mono text-[8.5px] uppercase tracking-wide text-muted-foreground">
                            Semifinal
                          </div>
                          <div className="font-display text-[16px] leading-none">
                            {tS.toFixed(2)}
                          </div>
                        </div>
                      )}
                      {tF != null && (
                        <div className="rounded-[8px] border border-line px-3 py-1.5">
                          <div className="font-mono text-[8.5px] uppercase tracking-wide text-gold">
                            Final
                          </div>
                          <div className="font-display text-[16px] leading-none text-gold">
                            {tF.toFixed(2)}
                          </div>
                        </div>
                      )}
                      <div className="min-w-[180px] flex-1">
                        <label className="font-mono text-[8.5px] uppercase tracking-wide text-muted-foreground">
                          Notas
                        </label>
                        <Input
                          className="h-8"
                          value={r.notas}
                          onChange={(e) => setRow(r.id, { notas: e.target.value })}
                        />
                      </div>
                      <div className="flex gap-1">
                        <Button
                          onClick={() => guardarAtleta(r.id)}
                          disabled={pending}
                        >
                          <Save className="size-4" /> Guardar
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-9"
                          onClick={() => remover(r.id)}
                          aria-label="Remover"
                        >
                          <Trash2 className="size-4 text-destructive" />
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </TabsContent>
        </Tabs>
        ))}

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
