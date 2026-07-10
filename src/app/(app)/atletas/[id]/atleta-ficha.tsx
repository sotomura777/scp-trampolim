"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import {
  ArrowLeft,
  Camera,
  HeartPulse,
  Star,
  Plus,
  Trash2,
  Pencil,
  Check,
  Search,
  ArrowUp,
  ArrowDown,
  ChevronDown,
  X,
  Hammer,
  ListChecks,
} from "lucide-react";
import dynamic from "next/dynamic";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ArvoreAtleta } from "./arvore-atleta";
import { RecuperacaoPanel, type Lesao } from "./recuperacao-panel";
import type { StatsTreino } from "@/lib/estatisticas-treino";
import {
  TreinoPorPeriodo,
  MedicoesRecordes,
} from "../../estatisticas/treino-painel";

type ArvoreNo = {
  id: string;
  codigoFIG: string;
  nome: string;
  familia: string;
  mortais: number;
  tier: number;
  dd: number;
  preRequisitos: string[];
  st: "done" | "avail" | "locked";
};
import {
  Dialog,
  DialogContent,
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import {
  ESCALAO_LABEL,
  DIVISAO_LABEL,
  TIPO_SERIE_LABEL,
  ESTADO_SALTO_LABEL,
  CATEGORIA_BLOCO_LABEL,
  CATEGORIA_BLOCO_COR,
  CATEGORIAS_BLOCO,
  PRIORIDADE_LABEL,
} from "@/lib/labels";
import {
  marcarRequisito,
  desmarcarRequisito,
  criarAprendizagem,
  atualizarAprendizagem,
  eliminarAprendizagem,
  definirProgressoBloco,
  criarObjetivo,
  toggleObjetivo,
  eliminarObjetivo,
  criarProblema,
  toggleProblema,
  eliminarProblema,
  criarNota,
  eliminarNota,
  definirSlotSerie,
  guardarSerieDoAtleta,
  definirCategoria,
  eliminarCategoria,
} from "./actions";
import { AtletaCalendario } from "./atleta-calendario";
import { atualizarAtleta, definirFotoAtleta } from "../actions";
import {
  epocaAtual,
  epocasOpcoes,
  escalaoPorData,
  escalaoFigSugerido,
} from "@/lib/semana";
import {
  CATEGORIA_COMP_LABEL,
  GENERO_LABEL,
  ESCALAO_FIG_LABEL,
  ESCALOES_FIG,
} from "@/lib/labels";
import { REQUISITO_F1_COMUM } from "@/lib/fgp";
import type { FgpRequisitosF1, FgpElite } from "@/lib/fgp-config";

type CalendarioDados = {
  ano: number;
  sessoes: { data: string; nome: string; hora: string | null }[];
  eventos: {
    id: string;
    titulo: string;
    tipo: string;
    atletaId: string | null;
    dataInicio: string;
    dataFim: string;
  }[];
  competicoes: { nome: string; dataInicio: string; dataFim: string }[];
  periodos: {
    nome: string;
    cor: string | null;
    dataInicio: string;
    dataFim: string;
  }[];
};

// recharts só carrega quando a tab Estatísticas é aberta
const GraficoNiveis = dynamic(
  () => import("./grafico-niveis").then((m) => m.GraficoNiveis),
  {
    ssr: false,
    loading: () => (
      <div className="h-64 w-full animate-pulse rounded-md bg-muted" />
    ),
  },
);
const GraficoProgressao = dynamic(
  () => import("./grafico-progressao").then((m) => m.GraficoProgressao),
  {
    ssr: false,
    loading: () => (
      <div className="h-72 w-full animate-pulse rounded-md bg-muted" />
    ),
  },
);

type PontoMedicao = {
  data: string;
  valor: number;
  categoria: string;
  tipo: string;
};
type SaltoSlot = {
  saltoId: string;
  codigoFIG: string;
  nome: string;
  dd: number;
};
type SlotSerie = {
  slot: number;
  serieId: string | null;
  serieNome: string | null;
  propria: boolean;
  saltos: SaltoSlot[];
};
type SerieOpt = {
  id: string;
  nome: string;
  escalaoObrigatorio?: string | null;
  saltos?: { codigoFIG: string; nome: string; dd: number }[];
};
type SaltoComDd = {
  id: string;
  codigoFIG: string;
  nome: string;
  dd: number;
  grupo: string;
};
type TreinoStats = {
  treinos: number;
  feitasTotal: number;
  acertadasPct: number | null;
  ddAcumulada: number;
  mediaPassagens: number;
  presente: number;
  faltas: number;
  feitasPorTreino: { label: string; valor: number }[];
  ddPorTreino: { label: string; valor: number }[];
};

const GraficoBarras = dynamic(
  () => import("@/components/grafico-barras").then((m) => m.GraficoBarras),
  {
    ssr: false,
    loading: () => (
      <div className="h-56 w-full animate-pulse rounded-md bg-muted" />
    ),
  },
);

type Req = {
  id: string;
  tipo: string;
  obrigatorio: boolean;
  descricao: string;
  xp: number;
  saltoNome: string | null;
  serieId: string | null;
  serieNome: string | null;
  ddMinima: number | null;
  numSaltosSerie: number | null;
  marcado: boolean;
  cumpridoEm: string | null;
  por: string | null;
};

// Rótulo robusto do requisito: nunca mostra id nem vazio.
function rotuloReq(r: Req): string {
  if (r.descricao && r.descricao.trim()) return r.descricao;
  if (r.tipo === "SALTO" && r.saltoNome) return r.saltoNome;
  if (r.tipo === "SERIE_DEFINIDA" && r.serieNome) return r.serieNome;
  if (r.tipo === "SERIE_DD") {
    const dd = r.ddMinima != null ? `DD ≥ ${r.ddMinima.toFixed(1)}` : "DD";
    const n = r.numSaltosSerie != null ? ` · ${r.numSaltosSerie} saltos` : "";
    return `${dd}${n}`;
  }
  return r.saltoNome ?? r.serieNome ?? "—";
}
type Nivel = {
  id: string;
  numero: number;
  nome: string;
  cor: string | null;
  requisitos: Req[];
  obrigTotal: number;
  obrigDone: number;
  completo: boolean;
};
type SerieLite = {
  id: string;
  nome: string;
  tipo: string;
  ddTotal: number;
  pessoal: boolean;
};
type BlocoProg = {
  id: string;
  ordem: number;
  categoria: string;
  nome: string;
  descricao: string | null;
  criterio: string | null;
  obrigatorio: boolean;
  concluido: boolean;
};
type EtapaProg = {
  id: string;
  secao: number;
  ramo: number;
  ordem: number;
  titulo: string;
  obrigatorio: boolean;
  blocos: BlocoProg[];
};
type Aprend = {
  id: string;
  saltoId: string;
  saltoNome: string;
  estado: string;
  notas: string | null;
  notasAprendizagem: string | null;
  etapas: EtapaProg[];
};
type Objetivo = {
  id: string;
  epoca: string;
  descricao: string;
  prazo: string | null;
  cumprido: boolean;
};
type Problema = {
  id: string;
  descricao: string;
  prioridade: number;
  resolvido: boolean;
};
type Nota = { id: string; texto: string; autor: string; criadaEm: string };
type CategoriaItem = {
  id: string;
  epoca: string;
  categoria: string;
};
type SaltoOpt = { id: string; codigoFIG: string; nome: string };
type Atleta = {
  id: string;
  nome: string;
  numeroFiliado: string | null;
  email: string | null;
  dataNascimento: string;
  genero: string | null;
  escalao: string;
  escalaoFig: string | null;
  divisao: string;
  ativo: boolean;
  foto: string | null;
  contacto: string | null;
  treinadorPrincipalId: string | null;
  treinadorNome: string | null;
};

function idade(d: string): number {
  const [y, m, day] = d.split("-").map(Number);
  const h = new Date();
  let a = h.getFullYear() - y;
  const mo = h.getMonth() + 1 - m;
  if (mo < 0 || (mo === 0 && h.getDate() < day)) a--;
  return a;
}

function iniciais(nome: string): string {
  const p = nome.trim().split(/\s+/);
  return ((p[0]?.[0] ?? "") + (p[p.length - 1]?.[0] ?? "")).toUpperCase();
}

function HeaderMetric({
  label,
  valor,
  cor,
}: {
  label: string;
  valor: string;
  cor?: string;
}) {
  return (
    <div>
      <div className="font-mono text-[8.5px] text-muted-foreground">{label}</div>
      <div className={cn("font-display text-[20px] leading-tight", cor)}>
        {valor}
      </div>
    </div>
  );
}

export function AtletaFicha({
  atleta,
  tabInicial,
  statsTreino,
  lesoes,
  arvoreNodes,
  dominadosTotal,
  niveis,
  nivelAtual,
  xpTotal,
  series,
  aprendizagens,
  objetivos,
  problemas,
  notas,
  saltos,
  calendario,
  categorias,
  melhorTotal,
  reqF1,
  eliteCfg,
  treinadores,
  medicoes,
  temposSerie,
  slots,
  todasSeries,
  saltosComDd,
  treino,
}: {
  atleta: Atleta;
  tabInicial: string;
  statsTreino: StatsTreino;
  lesoes: Lesao[];
  arvoreNodes: ArvoreNo[];
  dominadosTotal: number;
  niveis: Nivel[];
  nivelAtual: number;
  xpTotal: number;
  categorias: CategoriaItem[];
  melhorTotal: number | null;
  reqF1: FgpRequisitosF1;
  eliteCfg: FgpElite;
  treinadores: { id: string; name: string }[];
  series: SerieLite[];
  aprendizagens: Aprend[];
  objetivos: Objetivo[];
  problemas: Problema[];
  notas: Nota[];
  saltos: SaltoOpt[];
  calendario: CalendarioDados;
  medicoes: PontoMedicao[];
  temposSerie: PontoMedicao[];
  slots: SlotSerie[];
  todasSeries: SerieOpt[];
  saltosComDd: SaltoComDd[];
  treino: TreinoStats;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, msg?: string) =>
    startTransition(async () => {
      const r = await fn();
      if (r.ok) {
        if (msg) toast.success(msg);
        router.refresh();
      } else toast.error(r.error ?? "Erro.");
    });

  // Categoria de competição por época
  const [catEpoca, setCatEpoca] = useState(epocaAtual());
  const [catValor, setCatValor] = useState("BASE");
  const catOpcoes: [string, string][] = [
    ["BASE", CATEGORIA_COMP_LABEL.BASE],
    ["PRIMEIRA_DIVISAO", CATEGORIA_COMP_LABEL.PRIMEIRA_DIVISAO],
    ["ELITE", CATEGORIA_COMP_LABEL.ELITE],
  ];
  // Escalão da época selecionada (idade no ano civil — 2º ano da época).
  const escalaoDaEpoca = (epoca: string) =>
    escalaoPorData(
      atleta.dataNascimento,
      new Date(Date.UTC(parseInt(epoca.slice(0, 4), 10) + 1, 11, 31)),
    );
  const escalaoCat = escalaoDaEpoca(catEpoca);

  // Requisitos F1 + Elite com base na categoria da época atual
  const categoriaAtual =
    categorias.find((c) => c.epoca === epocaAtual())?.categoria ??
    atleta.divisao;
  const reqsBase = reqF1[atleta.escalao] ?? [];
  const elite = atleta.genero
    ? eliteCfg[`${atleta.escalao}:${atleta.genero}`] ?? null
    : null;

  // Edição dos dados do atleta (escalão é automático pela data de nascimento)
  const NENHUM = "NENHUM";
  const [editOpen, setEditOpen] = useState(false);
  // O formulário é sempre construído a partir dos dados actuais ao ABRIR o
  // diálogo — inicializar só no mount guardava valores velhos (a foto/divisão
  // mudadas entretanto revertiam ao guardar).
  const formInicial = () => ({
    nome: atleta.nome,
    numeroFiliado: atleta.numeroFiliado ?? "",
    email: atleta.email ?? "",
    dataNascimento: atleta.dataNascimento,
    genero: atleta.genero ?? NENHUM,
    divisao: atleta.divisao,
    escalaoFig:
      atleta.escalaoFig ??
      escalaoFigSugerido(atleta.dataNascimento) ??
      NENHUM,
    treinadorPrincipalId: atleta.treinadorPrincipalId ?? NENHUM,
    contacto: atleta.contacto ?? "",
    ativo: atleta.ativo,
    foto: atleta.foto ?? "",
  });
  const [edit, setEdit] = useState(formInicial);
  function abrirEdicao() {
    setEdit(formInicial());
    setEditOpen(true);
  }

  // Lê uma imagem do dispositivo e reduz para um data URL pequeno (256px).
  function processarFoto(file: File): Promise<string> {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new window.Image();
        img.onload = () => {
          const max = 256;
          const escala = Math.min(1, max / Math.max(img.width, img.height));
          const w = Math.round(img.width * escala);
          const h = Math.round(img.height * escala);
          const canvas = document.createElement("canvas");
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext("2d");
          if (!ctx) return;
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL("image/jpeg", 0.8));
        };
        img.src = reader.result as string;
      };
      reader.readAsDataURL(file);
    });
  }
  function carregarFoto(file: File) {
    processarFoto(file).then((url) => setEdit((p) => ({ ...p, foto: url })));
  }
  // Upload direto ao clicar no avatar (guarda logo).
  function uploadFotoDireto(file: File) {
    processarFoto(file).then((url) =>
      run(() => definirFotoAtleta(atleta.id, url), "Foto atualizada."),
    );
  }
  const escalaoEdit = edit.dataNascimento
    ? escalaoPorData(edit.dataNascimento)
    : null;
  const divisoesEdit: [string, string][] = [
    ["BASE", DIVISAO_LABEL.BASE],
    ["PRIMEIRA_DIVISAO", DIVISAO_LABEL.PRIMEIRA_DIVISAO],
    ...(escalaoEdit === "JUNIOR" || escalaoEdit === "SENIOR"
      ? ([["ELITE", DIVISAO_LABEL.ELITE]] as [string, string][])
      : []),
  ];
  function guardarEdicao() {
    run(
      () =>
        atualizarAtleta(atleta.id, {
          nome: edit.nome,
          numeroFiliado: edit.numeroFiliado.trim() || null,
          email: edit.email.trim() || null,
          dataNascimento: edit.dataNascimento,
          genero: edit.genero === NENHUM ? null : edit.genero,
          divisao: edit.divisao,
          escalaoFig: edit.escalaoFig === NENHUM ? null : edit.escalaoFig,
          treinadorPrincipalId:
            edit.treinadorPrincipalId === NENHUM
              ? null
              : edit.treinadorPrincipalId,
          contacto: edit.contacto.trim() || null,
          ativo: edit.ativo,
          foto: edit.foto || null,
        }),
      "Atleta atualizado.",
    );
    setEditOpen(false);
  }

  const proximo = niveis.find((n) => !n.completo);

  // Métricas do cabeçalho
  const tofs = medicoes.filter((m) => m.tipo === "TOF");
  const tofMed = tofs.length
    ? (tofs.reduce((s, m) => s + m.valor, 0) / tofs.length).toFixed(2) + "s"
    : "—";
  const comp = series.filter((s) => s.tipo === "COMPETICAO");
  const ddComp = (comp.length ? comp : series).reduce(
    (max, s) => Math.max(max, s.ddTotal),
    0,
  );
  const presTotal = treino.presente + treino.faltas;
  const presPct = presTotal ? Math.round((treino.presente / presTotal) * 100) + "%" : "—";

  return (
    <div className="flex max-w-[1240px] flex-col gap-4">
      <div className="flex items-center justify-between">
        <Link
          href="/atletas"
          className="inline-flex items-center gap-1 font-mono text-[11px] text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" /> ATLETAS
        </Link>
        <Button variant="outline" size="sm" onClick={abrirEdicao}>
          <Pencil className="size-4" /> Editar dados
        </Button>
      </div>

      {/* ===== Cabeçalho ===== */}
      <div className="relative overflow-hidden rounded-[14px] border border-line bg-card">
        <div className="h-2 bg-[repeating-linear-gradient(90deg,var(--eq-green)_0_16px,var(--card)_16px_24px)]" />
        <div className="flex flex-wrap items-center gap-[18px] px-[22px] py-5">
          <label
            className="group relative size-20 shrink-0 cursor-pointer"
            title="Carregar foto"
          >
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) uploadFotoDireto(f);
                e.target.value = "";
              }}
            />
            {atleta.foto ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={atleta.foto}
                alt={atleta.nome}
                className="size-20 rounded-[16px] border border-line object-cover"
              />
            ) : (
              <div className="font-display flex size-20 items-center justify-center rounded-[16px] border border-line bg-[repeating-linear-gradient(180deg,var(--eq-green)_0_9px,var(--eq-green-dark)_9px_18px)] text-[32px] text-white">
                {iniciais(atleta.nome)}
              </div>
            )}
            {/* indicação de upload */}
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-0.5 rounded-[16px] bg-black/55 text-white opacity-0 transition-opacity group-hover:opacity-100">
              <Camera className="size-5" />
              <span className="font-mono text-[8px] uppercase tracking-wide">
                {atleta.foto ? "Mudar" : "Carregar"}
              </span>
            </div>
            <span className="absolute -bottom-1 -right-1 flex size-6 items-center justify-center rounded-full border-2 border-card bg-neon text-[#06120c] shadow">
              <Camera className="size-3" />
            </span>
          </label>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="font-display text-[30px] uppercase leading-none">
                {atleta.nome}
              </div>
              <span className="rounded-[5px] bg-neon px-2 py-1 font-mono text-[9px] tracking-wide text-[#06120c]">
                {(ESCALAO_LABEL[atleta.escalao] ?? atleta.escalao).toUpperCase()}{" "}
                · {(DIVISAO_LABEL[atleta.divisao] ?? atleta.divisao).toUpperCase()}{" "}
                · {idade(atleta.dataNascimento)} ANOS
              </span>
              {atleta.escalaoFig && (
                <span className="rounded-[5px] border border-line px-2 py-1 font-mono text-[9px] tracking-wide text-muted-foreground">
                  FIG: {ESCALAO_FIG_LABEL[atleta.escalaoFig] ?? atleta.escalaoFig}
                </span>
              )}
              {!atleta.ativo && (
                <span className="rounded-[5px] border border-line px-2 py-1 font-mono text-[9px] text-muted-foreground">
                  INATIVO
                </span>
              )}
              {lesoes.some((l) => l.estado === "ATIVA") && (
                <span className="flex items-center gap-1 rounded-[5px] bg-[#dc2626] px-2 py-1 font-mono text-[9px] tracking-wide text-white">
                  <HeartPulse className="size-3" /> EM RECUPERAÇÃO
                </span>
              )}
            </div>
            <div className="mt-3.5 flex flex-wrap gap-6">
              <HeaderMetric label="XP TOTAL" valor={String(xpTotal)} cor="text-neon-ink" />
              <HeaderMetric label="ToF MÉD" valor={tofMed} />
              <HeaderMetric label="DD COMP" valor={ddComp ? ddComp.toFixed(1) : "—"} />
              <HeaderMetric label="PRESENÇAS" valor={presPct} cor="text-gold" />
            </div>
          </div>
          <div className="border-l border-line pl-5 text-center">
            <div className="font-mono text-[8.5px] tracking-wide text-muted-foreground">
              NÍVEL
            </div>
            <div className="font-display text-[56px] leading-[.95] text-neon [text-shadow:0_0_20px_var(--eq-glow)]">
              {nivelAtual >= 0 ? nivelAtual : "—"}
            </div>
            <div className="font-mono text-[9px] text-gold">
              {proximo
                ? `${proximo.obrigDone}/${proximo.obrigTotal} → ${proximo.numero}`
                : "MÁXIMO"}
            </div>
          </div>
        </div>
      </div>

      {/* ===== Pista de níveis ===== */}
      <div className="rounded-[13px] border border-line bg-card px-[18px] py-4">
        <div className="mb-3.5 flex items-center justify-between">
          <div className="font-black-eq text-[12px] tracking-wide">
            PROGRESSÃO DE NÍVEIS
          </div>
          <div className="font-mono text-[9.5px] text-muted-foreground">
            {niveis.filter((n) => n.completo).length}/{niveis.length} CONQUISTADOS
          </div>
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto">
          {niveis.map((n) => {
            const atual = proximo?.numero === n.numero;
            const done = n.completo;
            return (
              <div
                key={n.id}
                className={cn(
                  "font-display flex size-[38px] shrink-0 items-center justify-center rounded-[10px] text-[16px]",
                  done &&
                    "bg-gradient-to-br from-neon to-[var(--eq-green)] text-[#06120c] shadow-[0_0_12px_var(--eq-glow)]",
                  atual &&
                    "border-2 border-gold bg-background text-gold shadow-[0_0_16px_var(--eq-glow)]",
                  !done && !atual &&
                    "border border-line bg-secondary text-faint",
                )}
              >
                {n.numero}
              </div>
            );
          })}
        </div>
      </div>

      <Tabs defaultValue={tabInicial}>
        <TabsList className="flex h-auto flex-wrap justify-start">
          <TabsTrigger value="resumo">Resumo</TabsTrigger>
          <TabsTrigger value="categorias">Categorias</TabsTrigger>
          <TabsTrigger value="calendario">Calendário</TabsTrigger>
          <TabsTrigger value="niveis">Níveis</TabsTrigger>
          <TabsTrigger value="series">Séries</TabsTrigger>
          <TabsTrigger value="aprendizagem">Aprendizagem</TabsTrigger>
          <TabsTrigger value="arvore">Árvore</TabsTrigger>
          <TabsTrigger value="acompanhamento">Acompanhamento</TabsTrigger>
          <TabsTrigger value="recuperacao">Recuperação</TabsTrigger>
          <TabsTrigger value="stats">Estatísticas</TabsTrigger>
        </TabsList>

        {/* RESUMO */}
        <TabsContent value="resumo" className="mt-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Dados</CardTitle>
              </CardHeader>
              <CardContent className="space-y-1 text-sm">
                <div>Nome: {atleta.nome}</div>
                <div>Nº de filiado: {atleta.numeroFiliado ?? "—"}</div>
                <div>Email: {atleta.email ?? "—"}</div>
                <div>
                  Género:{" "}
                  {atleta.genero
                    ? GENERO_LABEL[atleta.genero] ?? atleta.genero
                    : "—"}
                </div>
                <div>
                  Data de nascimento: {atleta.dataNascimento} (
                  {idade(atleta.dataNascimento)} anos)
                </div>
                <div>Escalão: {ESCALAO_LABEL[atleta.escalao] ?? atleta.escalao}</div>
                <div>
                  Categoria atual:{" "}
                  {CATEGORIA_COMP_LABEL[categoriaAtual] ?? categoriaAtual}
                </div>
                <div>
                  Contacto do enc. de educação: {atleta.contacto ?? "—"}
                </div>
                <div>Treinador: {atleta.treinadorNome ?? "—"}</div>
                <div>Estado: {atleta.ativo ? "Ativo" : "Inativo"}</div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Progresso</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div>
                  Nível atual:{" "}
                  <span className="font-semibold">
                    {nivelAtual >= 0 ? nivelAtual : "ainda nenhum"}
                  </span>
                </div>
                <div>XP total: {xpTotal}</div>
                {proximo && (
                  <div>
                    <div className="mb-1 text-xs text-muted-foreground">
                      Próximo: {proximo.nome} ({proximo.obrigDone}/
                      {proximo.obrigTotal} obrigatórios)
                    </div>
                    <Progress
                      value={
                        proximo.obrigTotal
                          ? (proximo.obrigDone / proximo.obrigTotal) * 100
                          : 0
                      }
                    />
                  </div>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Badges conquistados</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                {niveis.filter((n) => n.completo).length === 0 ? (
                  <span className="text-sm text-muted-foreground">
                    Ainda nenhum.
                  </span>
                ) : (
                  niveis
                    .filter((n) => n.completo)
                    .map((n) => (
                      <span
                        key={n.id}
                        className="flex size-9 items-center justify-center rounded-md text-sm font-bold text-white"
                        style={{ backgroundColor: n.cor ?? "#006633" }}
                        title={n.nome}
                      >
                        {n.numero}
                      </span>
                    ))
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* CATEGORIAS DE COMPETIÇÃO (por época) */}
        <TabsContent value="categorias" className="mt-4">
          <div className="grid gap-4 lg:grid-cols-[1fr_1.4fr]">
            {/* Definir categoria */}
            <div className="rounded-[14px] border border-line bg-card p-4">
              <div className="font-black-eq mb-3 text-[12px] tracking-wide">
                DEFINIR CATEGORIA
              </div>
              <div className="grid gap-3">
                <div className="grid gap-1.5">
                  <Label>Época</Label>
                  <Select
                    value={catEpoca}
                    onValueChange={(v) => setCatEpoca(v ?? epocaAtual())}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {epocasOpcoes().map((e) => (
                        <SelectItem key={e} value={e}>
                          {e}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex items-center justify-between rounded-[10px] border border-line bg-secondary/40 px-3 py-2">
                  <span className="font-mono text-[10px] uppercase tracking-wide text-muted-foreground">
                    Escalão nesta época
                  </span>
                  <span className="font-semibold text-neon-ink">
                    {ESCALAO_LABEL[escalaoCat] ?? escalaoCat}
                  </span>
                </div>
                <div className="grid gap-1.5">
                  <Label>Categoria</Label>
                  <Select
                    value={catValor}
                    onValueChange={(v) => setCatValor(v ?? "BASE")}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {catOpcoes.map(([v, l]) => (
                        <SelectItem key={v} value={v}>
                          {l}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <Button
                  disabled={pending}
                  onClick={() =>
                    run(
                      () =>
                        definirCategoria(atleta.id, {
                          epoca: catEpoca,
                          categoria: catValor,
                        }),
                      "Categoria guardada.",
                    )
                  }
                >
                  <Plus className="size-4" /> Guardar categoria
                </Button>
                <p className="font-mono text-[10px] text-muted-foreground">
                  Uma categoria por época. Definir de novo a mesma época
                  substitui.
                </p>
              </div>
            </div>

            {/* Histórico */}
            <div className="rounded-[14px] border border-line bg-card p-4">
              <div className="font-black-eq mb-3 text-[12px] tracking-wide">
                HISTÓRICO DE CATEGORIAS
              </div>
              {categorias.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Ainda sem categorias definidas.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {categorias.map((c) => (
                    <div
                      key={c.id}
                      className="flex items-center gap-3 rounded-[10px] border border-line px-3 py-2"
                    >
                      <span className="font-mono text-[11px] text-muted-foreground">
                        {c.epoca}
                      </span>
                      <span className="rounded-md bg-secondary px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wide text-muted-foreground">
                        {ESCALAO_LABEL[escalaoDaEpoca(c.epoca)] ??
                          escalaoDaEpoca(c.epoca)}
                      </span>
                      <span className="flex-1 font-semibold">
                        {CATEGORIA_COMP_LABEL[c.categoria] ?? c.categoria}
                      </span>
                      <button
                        onClick={() =>
                          run(
                            () => eliminarCategoria(atleta.id, c.id),
                            "Categoria removida.",
                          )
                        }
                        aria-label="Remover"
                        className="text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Requisitos F1 + Ingresso em Elite */}
          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <div className="rounded-[14px] border border-line bg-card p-4">
              <div className="font-black-eq mb-1 text-[12px] tracking-wide">
                REQUISITOS DA F1
              </div>
              <div className="mb-3 font-mono text-[10px] text-muted-foreground">
                {ESCALAO_LABEL[atleta.escalao]} ·{" "}
                {CATEGORIA_COMP_LABEL[categoriaAtual] ?? categoriaAtual} ·{" "}
                {epocaAtual()}
              </div>
              {categoriaAtual === "PRIMEIRA_DIVISAO" ||
              categoriaAtual === "ELITE" ? (
                <p className="text-sm text-muted-foreground">
                  Requisitos FIG (CMGI / {CATEGORIA_COMP_LABEL[categoriaAtual]})
                  — consultar regulamento FIG.
                </p>
              ) : (
                <ul className="space-y-1.5 text-sm">
                  <li className="flex items-start gap-2">
                    <Check className="mt-0.5 size-4 shrink-0 text-neon" />
                    <span className="font-medium">{REQUISITO_F1_COMUM}</span>
                  </li>
                  {reqsBase.map((r, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <Check className="mt-0.5 size-4 shrink-0 text-neon" />
                      <span>{r}</span>
                    </li>
                  ))}
                </ul>
              )}
              <p className="mt-3 font-mono text-[10px] text-muted-foreground">
                Guia da Divisão Base (secção 14 FGP). Define a categoria da
                época acima para ajustar.
              </p>
            </div>

            <div className="rounded-[14px] border border-line bg-card p-4">
              <div className="font-black-eq mb-1 text-[12px] tracking-wide">
                INGRESSO EM ELITE
              </div>
              {!atleta.genero ? (
                <p className="text-sm text-muted-foreground">
                  Define o género do atleta para ver os requisitos de Elite.
                </p>
              ) : !elite ? (
                <p className="text-sm text-muted-foreground">
                  O ingresso em Elite aplica-se a Juniores e Seniores.
                </p>
              ) : (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <div className="font-mono text-[9px] text-muted-foreground">
                        DD MÍN F2
                      </div>
                      <div className="font-display text-[22px]">
                        {elite.ddMinF2.toFixed(2)}
                      </div>
                    </div>
                    <div>
                      <div className="font-mono text-[9px] text-muted-foreground">
                        TOTAL NECESSÁRIO
                      </div>
                      <div className="font-display text-[22px]">
                        {elite.total.toFixed(2)}
                      </div>
                    </div>
                  </div>
                  <div className="rounded-[10px] border border-line bg-secondary px-3 py-2 text-sm">
                    Melhor nota registada:{" "}
                    <span className="font-display text-neon-ink">
                      {melhorTotal != null ? melhorTotal.toFixed(2) : "—"}
                    </span>
                    {melhorTotal != null && (
                      <span
                        className={cn(
                          "ml-2 font-mono text-[11px]",
                          melhorTotal >= elite.total
                            ? "text-neon-ink"
                            : "text-[var(--eq-danger)]",
                        )}
                      >
                        {melhorTotal >= elite.total
                          ? "✓ total atingido"
                          : `faltam ${(elite.total - melhorTotal).toFixed(2)}`}
                      </span>
                    )}
                  </div>
                  <p className="font-mono text-[10px] text-muted-foreground">
                    {elite.nota}. A DD mín da F2 verifica-se no exercício
                    (secção 9 FGP). Só TRI.
                  </p>
                </div>
              )}
            </div>
          </div>
        </TabsContent>

        {/* CALENDÁRIO */}
        <TabsContent value="calendario" className="mt-4">
          <AtletaCalendario
            atletaId={atleta.id}
            ano={calendario.ano}
            sessoes={calendario.sessoes}
            eventos={calendario.eventos}
            competicoes={calendario.competicoes}
            periodos={calendario.periodos}
          />
        </TabsContent>

        {/* NÍVEIS */}
        <TabsContent value="niveis" className="mt-4 space-y-4">
          {niveis.map((n) => (
            <div
              key={n.id}
              className="overflow-hidden rounded-[13px] border border-line bg-card"
            >
              <div className="flex items-center gap-3 border-b border-line px-4 py-3">
                <span
                  className="flex size-8 shrink-0 items-center justify-center rounded-md text-sm font-bold text-white"
                  style={{ backgroundColor: n.cor ?? "#006633" }}
                >
                  {n.numero}
                </span>
                <div className="font-black-eq text-[12px] tracking-wide">
                  NÍVEL {n.numero} · {n.nome.toUpperCase()}
                </div>
                {n.completo && (
                  <Star className="size-4 fill-sporting-gold text-sporting-gold" />
                )}
                <span className="ml-auto font-mono text-[10px] text-muted-foreground">
                  {n.obrigDone}/{n.obrigTotal} OBRIG
                </span>
              </div>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[80px] text-center font-mono text-[10px]">
                      CUMPRIDO
                    </TableHead>
                    <TableHead className="font-mono text-[10px]">
                      REQUISITO
                    </TableHead>
                    <TableHead className="font-mono text-[10px]">
                      CÓDIGO FIG
                    </TableHead>
                    <TableHead className="w-[90px] text-center font-mono text-[10px]">
                      OBRIG.
                    </TableHead>
                    <TableHead className="w-[60px] text-right font-mono text-[10px]">
                      XP
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {n.requisitos.map((r) => (
                    <TableRow
                      key={r.id}
                      className={cn(r.marcado && "bg-neon/5")}
                    >
                      <TableCell className="py-1.5 text-center">
                        <Checkbox
                          checked={r.marcado}
                          disabled={pending}
                          onCheckedChange={(c) =>
                            run(
                              () =>
                                c === true
                                  ? marcarRequisito(atleta.id, r.id)
                                  : desmarcarRequisito(atleta.id, r.id),
                              c === true ? "Requisito cumprido!" : undefined,
                            )
                          }
                        />
                      </TableCell>
                      <TableCell
                        className={cn(
                          "py-1.5 text-sm",
                          r.marcado && "text-neon-ink",
                        )}
                      >
                        {rotuloReq(r)}
                        {r.marcado && r.cumpridoEm && (
                          <span className="ml-1 text-xs text-muted-foreground">
                            ({r.por}, {r.cumpridoEm})
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="py-1.5 font-mono text-xs text-muted-foreground">
                        {r.saltoNome ?? r.serieNome ?? "—"}
                      </TableCell>
                      <TableCell className="py-1.5 text-center">
                        <Badge
                          variant={r.obrigatorio ? "default" : "outline"}
                          className="font-mono text-[9px]"
                        >
                          {r.obrigatorio ? "OBRIG" : "OPC"}
                        </Badge>
                      </TableCell>
                      <TableCell className="py-1.5 text-right font-mono text-xs">
                        {r.xp}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ))}
        </TabsContent>

        {/* SÉRIES */}
        <TabsContent value="series" className="mt-4 space-y-5">
          <SlotsSeries
            atletaId={atleta.id}
            escalao={atleta.escalao}
            categoria={categoriaAtual}
            reqComum={REQUISITO_F1_COMUM}
            reqsBase={reqsBase}
            slots={slots}
            todasSeries={todasSeries}
            saltosComDd={saltosComDd}
            run={run}
            pending={pending}
          />
          <div>
            <h3 className="mb-2 text-sm font-semibold text-muted-foreground">
              Séries do escalão/divisão e pessoais
            </h3>
          {series.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Sem séries obrigatórias ou pessoais.
            </p>
          ) : (
            <div className="space-y-2">
              {series.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center gap-3 rounded-lg border bg-card p-3"
                >
                  <span className="flex-1 font-medium">{s.nome}</span>
                  <Badge variant="secondary">
                    {TIPO_SERIE_LABEL[s.tipo] ?? s.tipo}
                  </Badge>
                  {s.pessoal ? (
                    <Badge>Pessoal</Badge>
                  ) : (
                    <Badge variant="outline">Obrigatória</Badge>
                  )}
                  <span className="tabular-nums font-semibold">
                    DD {s.ddTotal.toFixed(1)}
                  </span>
                </div>
              ))}
            </div>
          )}
          </div>
        </TabsContent>

        {/* APRENDIZAGEM */}
        <TabsContent value="aprendizagem" className="mt-4">
          <Aprendizagem
            atletaId={atleta.id}
            aprendizagens={aprendizagens}
            saltos={saltos}
            run={run}
            pending={pending}
          />
        </TabsContent>

        {/* ÁRVORE */}
        <TabsContent value="arvore" className="mt-4">
          <ArvoreAtleta
            atletaId={atleta.id}
            nodes={arvoreNodes}
            dominadosTotal={dominadosTotal}
          />
        </TabsContent>

        {/* ACOMPANHAMENTO (objetivos + problemas + notas) */}
        <TabsContent value="acompanhamento" className="mt-4 space-y-8">
          <section>
            <h3 className="mb-3 font-black-eq text-[13px] tracking-wide">
              Objetivos
            </h3>
            <Objetivos
              atletaId={atleta.id}
              objetivos={objetivos}
              run={run}
              pending={pending}
            />
          </section>
          <section>
            <h3 className="mb-3 font-black-eq text-[13px] tracking-wide">
              Problemas técnicos
            </h3>
            <Problemas
              atletaId={atleta.id}
              problemas={problemas}
              run={run}
              pending={pending}
            />
          </section>
          <section>
            <h3 className="mb-3 font-black-eq text-[13px] tracking-wide">
              Notas
            </h3>
            <Notas
              atletaId={atleta.id}
              notas={notas}
              run={run}
              pending={pending}
            />
          </section>
        </TabsContent>

        {/* RECUPERAÇÃO */}
        <TabsContent value="recuperacao" className="mt-4">
          <RecuperacaoPanel
            atletaId={atleta.id}
            lesoes={lesoes}
            run={run}
            pending={pending}
          />
        </TabsContent>

        {/* ESTATÍSTICAS */}
        <TabsContent value="stats" className="mt-4 space-y-6">
          <TreinoPorPeriodo stats={statsTreino} />
          <MedicoesRecordes medicoes={statsTreino.medicoes} />
          <Estatisticas
            niveis={niveis}
            xpTotal={xpTotal}
            medicoes={medicoes}
            temposSerie={temposSerie}
            treino={treino}
          />
        </TabsContent>
      </Tabs>

      {/* Editar dados do atleta */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar dados do atleta</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="flex items-center gap-3">
              {edit.foto ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={edit.foto}
                  alt="Foto"
                  className="size-16 shrink-0 rounded-[12px] border border-line object-cover"
                />
              ) : (
                <div className="font-display flex size-16 shrink-0 items-center justify-center rounded-[12px] border border-line bg-secondary text-[22px] text-muted-foreground">
                  {iniciais(edit.nome || atleta.nome)}
                </div>
              )}
              <div className="flex flex-col gap-1">
                <Label htmlFor="ed-foto">Foto</Label>
                <input
                  id="ed-foto"
                  type="file"
                  accept="image/*"
                  className="text-xs"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) carregarFoto(f);
                  }}
                />
                {edit.foto && (
                  <button
                    type="button"
                    className="text-left text-xs text-destructive underline"
                    onClick={() => setEdit({ ...edit, foto: "" })}
                  >
                    Remover foto
                  </button>
                )}
              </div>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="ed-nome">Nome</Label>
              <Input
                id="ed-nome"
                value={edit.nome}
                onChange={(e) => setEdit({ ...edit, nome: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="ed-filiado">Nº de filiado</Label>
                <Input
                  id="ed-filiado"
                  value={edit.numeroFiliado}
                  onChange={(e) =>
                    setEdit({ ...edit, numeroFiliado: e.target.value })
                  }
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="ed-email">Email</Label>
                <Input
                  id="ed-email"
                  type="email"
                  value={edit.email}
                  onChange={(e) => setEdit({ ...edit, email: e.target.value })}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="ed-nasc">Data de nascimento</Label>
                <Input
                  id="ed-nasc"
                  type="date"
                  value={edit.dataNascimento}
                  onChange={(e) =>
                    setEdit({ ...edit, dataNascimento: e.target.value })
                  }
                />
              </div>
              <div className="grid gap-2">
                <Label>Género</Label>
                <Select
                  value={edit.genero}
                  onValueChange={(v) => setEdit({ ...edit, genero: v ?? NENHUM })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NENHUM}>—</SelectItem>
                    {Object.entries(GENERO_LABEL).map(([v, l]) => (
                      <SelectItem key={v} value={v}>
                        {l}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label>Escalão (automático)</Label>
                <div className="flex h-9 items-center rounded-md border border-line bg-secondary px-3 text-sm">
                  {escalaoEdit
                    ? `${ESCALAO_LABEL[escalaoEdit]} · ${idade(edit.dataNascimento)} anos`
                    : "— define a data"}
                </div>
              </div>
              <div className="grid gap-2">
                <Label>Categoria</Label>
                <Select
                  value={edit.divisao}
                  onValueChange={(v) => setEdit({ ...edit, divisao: v ?? "BASE" })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {divisoesEdit.map(([v, l]) => (
                      <SelectItem key={v} value={v}>
                        {l}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid gap-2">
              <Label>Escalão FIG (provas internacionais)</Label>
              <Select
                value={edit.escalaoFig}
                onValueChange={(v) =>
                  setEdit({ ...edit, escalaoFig: v ?? NENHUM })
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="—" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NENHUM}>—</SelectItem>
                  {ESCALOES_FIG.map((e) => (
                    <SelectItem key={e} value={e}>
                      {ESCALAO_FIG_LABEL[e]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="font-mono text-[10px] text-muted-foreground">
                Aos 17–21 pode ser AG3 (mundial por idades) ou Sénior
                (mundial/europeu absoluto).
              </p>
            </div>
            <div className="grid gap-2">
              <Label>Treinador principal</Label>
              <Select
                items={[
                  { value: NENHUM, label: "—" },
                  ...treinadores.map((t) => ({ value: t.id, label: t.name })),
                ]}
                value={edit.treinadorPrincipalId}
                onValueChange={(v) =>
                  setEdit({ ...edit, treinadorPrincipalId: v ?? NENHUM })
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
            <div className="grid gap-2">
              <Label htmlFor="ed-contacto">Contacto do encarregado</Label>
              <Input
                id="ed-contacto"
                value={edit.contacto}
                onChange={(e) =>
                  setEdit({ ...edit, contacto: e.target.value })
                }
              />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={edit.ativo}
                onCheckedChange={(v) => setEdit({ ...edit, ativo: v === true })}
              />
              Atleta ativo
            </label>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setEditOpen(false)}
              disabled={pending}
            >
              Cancelar
            </Button>
            <Button onClick={guardarEdicao} disabled={pending}>
              {pending ? "A guardar..." : "Guardar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

type RunFn = (
  fn: () => Promise<{ ok: boolean; error?: string }>,
  msg?: string,
) => void;

// --- Aprendizagem -------------------------------------------------------
function Aprendizagem({
  atletaId,
  aprendizagens,
  saltos,
  run,
  pending,
}: {
  atletaId: string;
  aprendizagens: Aprend[];
  saltos: SaltoOpt[];
  run: RunFn;
  pending: boolean;
}) {
  const [dialog, setDialog] = useState(false);
  const [edit, setEdit] = useState<Aprend | null>(null);
  const [saltoId, setSaltoId] = useState("");
  const [estado, setEstado] = useState("A_INICIAR");
  const [notas, setNotas] = useState("");

  function abrirNovo() {
    setEdit(null);
    setSaltoId("");
    setEstado("A_INICIAR");
    setNotas("");
    setDialog(true);
  }
  function abrirEdit(a: Aprend) {
    setEdit(a);
    setSaltoId(a.saltoId);
    setEstado(a.estado);
    setNotas(a.notas ?? "");
    setDialog(true);
  }
  function guardar() {
    const payload = { saltoId, estado, notas: notas.trim() || null };
    run(
      () =>
        edit
          ? atualizarAprendizagem(atletaId, edit.id, payload)
          : criarAprendizagem(atletaId, payload),
      "Guardado.",
    );
    setDialog(false);
  }

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-mono text-[9px] uppercase tracking-wide text-muted-foreground">
            Legenda:
          </span>
          {CATEGORIAS_BLOCO.map((c) => (
            <span key={c} className="flex items-center gap-1.5">
              <span
                className="size-2.5 rounded-sm"
                style={{ background: CATEGORIA_BLOCO_COR[c] }}
              />
              <span className="text-[11px] font-medium text-muted-foreground">
                {CATEGORIA_BLOCO_LABEL[c]}
              </span>
            </span>
          ))}
        </div>
        <Button size="sm" onClick={abrirNovo}>
          <Plus className="size-4" /> Salto em aprendizagem
        </Button>
      </div>
      {aprendizagens.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Sem saltos em aprendizagem.
        </p>
      ) : (
        <div className="space-y-3">
          {aprendizagens.map((a) => (
            <FluxoAtleta
              key={a.id}
              atletaId={atletaId}
              aprend={a}
              run={run}
              pending={pending}
              onEditSalto={() => abrirEdit(a)}
              onDeleteSalto={() =>
                run(() => eliminarAprendizagem(atletaId, a.id))
              }
            />
          ))}
        </div>
      )}

      <Dialog open={dialog} onOpenChange={setDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {edit ? "Editar" : "Novo"} salto em aprendizagem
            </DialogTitle>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="grid gap-2">
              <Label>Salto</Label>
              <Select
                items={saltos.map((s) => ({
                  value: s.id,
                  label: `${s.codigoFIG} · ${s.nome}`,
                }))}
                value={saltoId}
                onValueChange={(v) => setSaltoId(v ?? "")}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Escolher salto..." />
                </SelectTrigger>
                <SelectContent>
                  {saltos.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.codigoFIG} · {s.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label>Estado geral</Label>
              <Select
                value={estado}
                onValueChange={(v) => setEstado(v ?? "A_INICIAR")}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(ESTADO_SALTO_LABEL).map(([v, l]) => (
                    <SelectItem key={v} value={v}>
                      {l}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label>Notas</Label>
              <Textarea
                rows={2}
                value={notas}
                onChange={(e) => setNotas(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialog(false)}>
              Cancelar
            </Button>
            <Button onClick={guardar} disabled={pending || !saltoId}>
              Guardar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

const TRACO_A: React.CSSProperties = {
  width: 3,
  background:
    "repeating-linear-gradient(180deg,#9ca3af 0 7px,transparent 7px 14px)",
};
const TRACO_AH: React.CSSProperties = {
  height: 3,
  background:
    "repeating-linear-gradient(90deg,#9ca3af 0 7px,transparent 7px 14px)",
};
function barraPctA(n: number): string {
  return `${((n - 1) / n) * 100}%`;
}

type EstadoEtapa = "concluida" | "em_curso" | "bloqueada";

function etapaCompleta(e: EtapaProg): boolean {
  return e.blocos.filter((b) => b.obrigatorio).every((b) => b.concluido);
}

// Ramo completo: todas as etapas obrigatórias do ramo concluídas.
function ramoCompleto(etapas: EtapaProg[]): boolean {
  return etapas.filter((e) => e.obrigatorio).every(etapaCompleta);
}

function CaixinhaAtleta({
  bloco,
  bloqueada,
  onToggle,
}: {
  bloco: BlocoProg;
  bloqueada: boolean;
  onToggle: () => void;
}) {
  const cor = CATEGORIA_BLOCO_COR[bloco.categoria] ?? "var(--eq-green)";
  return (
    <button
      type="button"
      disabled={bloqueada}
      onClick={onToggle}
      className={cn(
        "flex w-full items-center gap-2.5 rounded-[11px] border bg-card px-3 py-2.5 text-left transition-colors",
        bloco.concluido ? "border-neon/50 bg-neon/5" : "border-line",
        bloqueada ? "opacity-50" : "hover:brightness-95",
      )}
    >
      <span
        className={cn(
          "flex size-5 shrink-0 items-center justify-center rounded-[6px] border-2",
          bloco.concluido ? "border-neon bg-neon" : "border-line",
        )}
      >
        {bloco.concluido && <Check className="size-3 text-[#06120c]" />}
      </span>
      <span className="min-w-0 flex-1">
        <span
          className={cn(
            "block text-[12.5px] font-semibold leading-tight",
            bloco.concluido && "text-muted-foreground line-through",
          )}
        >
          {bloco.nome}
        </span>
        <span
          className="mt-0.5 block font-mono text-[8px] uppercase tracking-[0.8px]"
          style={{ color: cor }}
        >
          {CATEGORIA_BLOCO_LABEL[bloco.categoria]}
          {!bloco.obrigatorio && " · opcional"}
        </span>
      </span>
    </button>
  );
}

function EtapaAtletaCard({
  etapa,
  numero,
  estado,
  pending,
  atletaId,
  run,
}: {
  etapa: EtapaProg;
  numero: number;
  estado: EstadoEtapa;
  pending: boolean;
  atletaId: string;
  run: RunFn;
}) {
  const [aberta, setAberta] = useState(estado !== "concluida");
  const bloqueada = estado === "bloqueada";
  const completa = estado === "concluida";
  function toggleBloco(b: BlocoProg) {
    if (bloqueada || pending) return;
    run(() => definirProgressoBloco(atletaId, b.id, !b.concluido));
  }
  return (
    <div
      className={cn(
        "w-full rounded-[14px] border bg-card shadow-sm",
        bloqueada
          ? "border-line opacity-60"
          : completa
            ? "border-neon/50"
            : "border-gold/60",
      )}
      style={{ width: "100%", maxWidth: 440, minWidth: 0 }}
    >
      <button
        type="button"
        onClick={() => setAberta((v) => !v)}
        className="flex w-full items-start gap-2.5 p-3.5 text-left"
      >
        <span
          className={cn(
            "font-display mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-[9px] border text-[15px]",
            completa
              ? "border-neon bg-neon text-[#06120c]"
              : bloqueada
                ? "border-line bg-muted text-muted-foreground"
                : "border-gold/50 bg-gold/10 text-gold",
          )}
        >
          {completa ? <Check className="size-4" strokeWidth={3} /> : numero}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[13px] font-bold uppercase leading-tight tracking-[0.2px]">
            {etapa.titulo}
          </span>
          <span className="mt-0.5 block font-mono text-[8.5px] uppercase tracking-wide text-muted-foreground">
            {etapa.obrigatorio ? "Obrigatória" : "Opcional"} ·{" "}
            {etapa.blocos.length} bloco{etapa.blocos.length === 1 ? "" : "s"}
          </span>
        </span>
        <span
          className={cn(
            "shrink-0 rounded-md px-2 py-1 font-mono text-[8px] uppercase tracking-[0.8px]",
            completa
              ? "bg-neon/15 text-neon-ink"
              : bloqueada
                ? "bg-muted text-muted-foreground"
                : "bg-gold/15 text-gold",
          )}
        >
          {completa ? "Concluída" : bloqueada ? "Bloqueada" : "Em curso"}
        </span>
        <ChevronDown
          className={cn(
            "mt-0.5 size-4 shrink-0 text-muted-foreground transition-transform",
            aberta && "rotate-180",
          )}
        />
      </button>
      {aberta && etapa.blocos.length > 0 && (
        <div className="flex flex-col gap-2 border-t border-line p-3">
          {etapa.blocos.map((b) => (
            <CaixinhaAtleta
              key={b.id}
              bloco={b}
              bloqueada={bloqueada}
              onToggle={() => toggleBloco(b)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function FluxoAtleta({
  atletaId,
  aprend,
  run,
  pending,
  onEditSalto,
  onDeleteSalto,
}: {
  atletaId: string;
  aprend: Aprend;
  run: RunFn;
  pending: boolean;
  onEditSalto: () => void;
  onDeleteSalto: () => void;
}) {
  const [aberto, setAberto] = useState(false);
  // Secções → ramos → etapas (mesmo modelo do construtor).
  const secoes = (() => {
    const bySecao = new Map<number, EtapaProg[]>();
    for (const e of aprend.etapas) {
      if (!bySecao.has(e.secao)) bySecao.set(e.secao, []);
      bySecao.get(e.secao)!.push(e);
    }
    return [...bySecao.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([secao, etapas]) => {
        const byRamo = new Map<number, EtapaProg[]>();
        for (const e of etapas) {
          if (!byRamo.has(e.ramo)) byRamo.set(e.ramo, []);
          byRamo.get(e.ramo)!.push(e);
        }
        const ramos = [...byRamo.entries()]
          .sort((a, b) => a[0] - b[0])
          .map(([ramo, es]) => ({
            ramo,
            etapas: es.sort((x, y) => x.ordem - y.ordem),
          }));
        return { secao, ramos };
      });
  })();

  // Estado sequencial das secções.
  const estados: Record<number, EstadoEtapa> = {};
  let bloqueado = false;
  for (const s of secoes) {
    if (bloqueado) {
      estados[s.secao] = "bloqueada";
    } else {
      const completa = s.ramos.some((r) => ramoCompleto(r.etapas));
      estados[s.secao] = completa ? "concluida" : "em_curso";
      const obrig = s.ramos.some((r) => r.etapas.some((e) => e.obrigatorio));
      if (obrig && !completa) bloqueado = true;
    }
  }
  const obrSecoes = secoes.filter((s) =>
    s.ramos.some((r) => r.etapas.some((e) => e.obrigatorio)),
  );
  const obrDone = obrSecoes.filter(
    (s) => estados[s.secao] === "concluida",
  ).length;
  const pct = obrSecoes.length
    ? Math.round((obrDone / obrSecoes.length) * 100)
    : 0;
  const dominado = obrSecoes.length > 0 && obrDone === obrSecoes.length;

  return (
    <div className="overflow-hidden rounded-[14px] border border-line bg-card p-4">
      <div
        className={cn(
          "flex cursor-pointer flex-wrap items-center gap-3",
          aberto && "mb-3",
        )}
        onClick={() => setAberto((v) => !v)}
      >
        <ChevronDown
          className={cn(
            "size-4 shrink-0 text-muted-foreground transition-transform",
            aberto && "rotate-180",
          )}
        />
        <div className="min-w-0 flex-1">
          <div className="font-bold">{aprend.saltoNome}</div>
        </div>
        {obrSecoes.length > 0 && (
          <div className="text-right">
            <div className="font-mono text-[8px] uppercase tracking-wide text-muted-foreground">
              Etapas
            </div>
            <div className="font-display text-[18px] leading-none">
              {obrDone}
              <span className="text-[12px] text-muted-foreground">
                /{obrSecoes.length}
              </span>
            </div>
          </div>
        )}
        <div className="w-40">
          <div className="mb-1 flex justify-between font-mono text-[8px] uppercase tracking-wide text-muted-foreground">
            <span>Progresso</span>
            <span className="text-neon-ink">{pct}%</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-line">
            <div
              className="h-full bg-gradient-to-r from-[var(--eq-green)] to-gold"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
        <Badge variant="secondary">
          {ESTADO_SALTO_LABEL[aprend.estado] ?? aprend.estado}
        </Badge>
        <Button
          variant="ghost"
          size="icon"
          className="size-8"
          onClick={(e) => {
            e.stopPropagation();
            onEditSalto();
          }}
          aria-label="Editar"
        >
          <Pencil className="size-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="size-8"
          onClick={(e) => {
            e.stopPropagation();
            onDeleteSalto();
          }}
          aria-label="Remover"
        >
          <Trash2 className="size-4 text-destructive" />
        </Button>
      </div>

      {aberto && aprend.notasAprendizagem && (
        <p className="mb-3 rounded-md border border-dashed border-line bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
          <span className="font-semibold">Atenção: </span>
          {aprend.notasAprendizagem}
        </p>
      )}

      {aberto && (
      <div className="flex flex-col items-center">
        <span className="rounded-full border border-line bg-card px-4 py-1.5 font-mono text-[10px] uppercase tracking-[1.5px] text-muted-foreground">
          Início
        </span>

        {secoes.length === 0 && (
          <p className="py-4 text-sm text-muted-foreground">
            Este salto ainda não tem fluxo definido.
          </p>
        )}

        {secoes.map((sec, idx) => {
          const st = estados[sec.secao];
          const secBloqueada = st === "bloqueada";
          const bifurc = sec.ramos.length > 1;
          const barW = barraPctA(sec.ramos.length);
          const coluna = (r: { ramo: number; etapas: EtapaProg[] }) => {
            // Bloqueio sequencial dentro do ramo.
            let branchBlock = secBloqueada;
            return r.etapas.map((e, k) => {
              const bloqueada = branchBlock;
              const completa = etapaCompleta(e);
              const estadoEtapa: EstadoEtapa = bloqueada
                ? "bloqueada"
                : completa
                  ? "concluida"
                  : "em_curso";
              if (e.obrigatorio && !completa) branchBlock = true;
              return (
                <div key={e.id} className="flex w-full flex-col items-center">
                  {k > 0 && <span style={{ ...TRACO_A, height: 14 }} />}
                  <EtapaAtletaCard
                    etapa={e}
                    numero={idx + 1}
                    estado={estadoEtapa}
                    pending={pending}
                    atletaId={atletaId}
                    run={run}
                  />
                </div>
              );
            });
          };
          return (
            <div key={sec.secao} className="flex w-full flex-col items-center">
              <span style={{ ...TRACO_A, height: 28 }} />
              {bifurc ? (
                <>
                  <div className="mb-1 font-mono text-[8.5px] uppercase tracking-[1.5px] text-gold">
                    bifurcação · escolhe um caminho
                  </div>
                  <span style={{ ...TRACO_AH, width: barW }} />
                  <div
                    style={{
                      display: "flex",
                      width: "100%",
                      alignItems: "stretch",
                    }}
                  >
                    {sec.ramos.map((r) => (
                      <div
                        key={r.ramo}
                        style={{
                          flex: "1 1 0",
                          minWidth: 0,
                          paddingLeft: 14,
                          paddingRight: 14,
                          display: "flex",
                          flexDirection: "column",
                          alignItems: "center",
                        }}
                      >
                        <span style={{ ...TRACO_A, height: 18 }} />
                        {coluna(r)}
                        <span
                          style={{
                            ...TRACO_A,
                            flexGrow: 1,
                            minHeight: 18,
                            marginTop: 4,
                          }}
                        />
                      </div>
                    ))}
                  </div>
                  <span style={{ ...TRACO_AH, width: barW }} />
                </>
              ) : (
                sec.ramos.map((r) => (
                  <div
                    key={r.ramo}
                    className="flex w-full flex-col items-center"
                  >
                    {coluna(r)}
                  </div>
                ))
              )}
            </div>
          );
        })}

        <span style={{ ...TRACO_A, height: 28 }} />
        <span
          className={cn(
            "flex items-center gap-2 rounded-[14px] px-5 py-2.5 font-display text-[16px] uppercase tracking-wide",
            dominado
              ? "bg-gradient-to-br from-[var(--eq-green)] to-[var(--eq-green-dark)] text-white shadow-[0_0_18px_var(--eq-glow)]"
              : "border border-line text-muted-foreground",
          )}
        >
          <Check className="size-4" /> Salto dominado
        </span>
      </div>
      )}
    </div>
  );
}

// --- Objetivos ----------------------------------------------------------
function Objetivos({
  atletaId,
  objetivos,
  run,
  pending,
}: {
  atletaId: string;
  objetivos: Objetivo[];
  run: RunFn;
  pending: boolean;
}) {
  const [epoca, setEpoca] = useState("");
  const [descricao, setDescricao] = useState("");
  const [prazo, setPrazo] = useState("");

  function adicionar() {
    if (!epoca.trim() || !descricao.trim()) return;
    run(
      () =>
        criarObjetivo(atletaId, {
          epoca,
          descricao,
          prazo: prazo || null,
        }),
      "Objetivo criado.",
    );
    setEpoca("");
    setDescricao("");
    setPrazo("");
  }

  return (
    <div>
      <div className="mb-4 grid gap-2 rounded-lg border p-3 sm:grid-cols-[8rem_1fr_10rem_auto]">
        <Input
          placeholder="Época (ex.: 2026/27)"
          value={epoca}
          onChange={(e) => setEpoca(e.target.value)}
        />
        <Input
          placeholder="Objetivo"
          value={descricao}
          onChange={(e) => setDescricao(e.target.value)}
        />
        <Input
          type="date"
          value={prazo}
          onChange={(e) => setPrazo(e.target.value)}
        />
        <Button onClick={adicionar} disabled={pending}>
          <Plus className="size-4" /> Adicionar
        </Button>
      </div>
      {objetivos.length === 0 ? (
        <p className="text-sm text-muted-foreground">Sem objetivos.</p>
      ) : (
        <div className="space-y-2">
          {objetivos.map((o) => (
            <div
              key={o.id}
              className="flex items-center gap-3 rounded-lg border bg-card p-3"
            >
              <Checkbox
                checked={o.cumprido}
                onCheckedChange={(c) =>
                  run(() => toggleObjetivo(atletaId, o.id, c === true))
                }
              />
              <div className={cn("min-w-0 flex-1", o.cumprido && "text-muted-foreground line-through")}>
                <span className="font-medium">{o.descricao}</span>
                <span className="ml-2 text-xs text-muted-foreground">
                  {o.epoca}
                  {o.prazo ? ` · até ${o.prazo}` : ""}
                </span>
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="size-8"
                onClick={() => run(() => eliminarObjetivo(atletaId, o.id))}
              >
                <Trash2 className="size-4 text-destructive" />
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// --- Problemas ----------------------------------------------------------
function Problemas({
  atletaId,
  problemas,
  run,
  pending,
}: {
  atletaId: string;
  problemas: Problema[];
  run: RunFn;
  pending: boolean;
}) {
  const [descricao, setDescricao] = useState("");
  const [prioridade, setPrioridade] = useState("2");

  function adicionar() {
    if (!descricao.trim()) return;
    run(() => criarProblema(atletaId, { descricao, prioridade }), "Problema registado.");
    setDescricao("");
    setPrioridade("2");
  }

  return (
    <div>
      <div className="mb-4 grid gap-2 rounded-lg border p-3 sm:grid-cols-[1fr_10rem_auto]">
        <Input
          placeholder="Problema técnico"
          value={descricao}
          onChange={(e) => setDescricao(e.target.value)}
        />
        <Select value={prioridade} onValueChange={(v) => setPrioridade(v ?? "2")}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="1">Alta</SelectItem>
            <SelectItem value="2">Média</SelectItem>
            <SelectItem value="3">Baixa</SelectItem>
          </SelectContent>
        </Select>
        <Button onClick={adicionar} disabled={pending}>
          <Plus className="size-4" /> Adicionar
        </Button>
      </div>
      {problemas.length === 0 ? (
        <p className="text-sm text-muted-foreground">Sem problemas técnicos.</p>
      ) : (
        <div className="space-y-2">
          {problemas.map((p) => (
            <div
              key={p.id}
              className="flex items-center gap-3 rounded-lg border bg-card p-3"
            >
              <Checkbox
                checked={p.resolvido}
                onCheckedChange={(c) =>
                  run(() => toggleProblema(atletaId, p.id, c === true))
                }
              />
              <span
                className={cn(
                  "min-w-0 flex-1 font-medium",
                  p.resolvido && "text-muted-foreground line-through",
                )}
              >
                {p.descricao}
              </span>
              <Badge
                variant={
                  p.prioridade === 1
                    ? "default"
                    : p.prioridade === 2
                      ? "secondary"
                      : "outline"
                }
              >
                {PRIORIDADE_LABEL[p.prioridade]}
              </Badge>
              <Button
                variant="ghost"
                size="icon"
                className="size-8"
                onClick={() => run(() => eliminarProblema(atletaId, p.id))}
              >
                <Trash2 className="size-4 text-destructive" />
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// --- Notas --------------------------------------------------------------
function Notas({
  atletaId,
  notas,
  run,
  pending,
}: {
  atletaId: string;
  notas: Nota[];
  run: RunFn;
  pending: boolean;
}) {
  const [texto, setTexto] = useState("");
  function adicionar() {
    if (!texto.trim()) return;
    run(() => criarNota(atletaId, texto), "Nota adicionada.");
    setTexto("");
  }
  return (
    <div>
      <div className="mb-4 flex gap-2">
        <Textarea
          rows={2}
          placeholder="Escrever nota..."
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
        />
        <Button onClick={adicionar} disabled={pending}>
          <Check className="size-4" /> Guardar
        </Button>
      </div>
      {notas.length === 0 ? (
        <p className="text-sm text-muted-foreground">Sem notas.</p>
      ) : (
        <div className="space-y-2">
          {notas.map((n) => (
            <div key={n.id} className="rounded-lg border bg-card p-3">
              <div className="flex items-start justify-between gap-2">
                <p className="min-w-0 flex-1 whitespace-pre-wrap text-sm">
                  {n.texto}
                </p>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-7"
                  onClick={() => run(() => eliminarNota(atletaId, n.id))}
                >
                  <Trash2 className="size-3.5 text-destructive" />
                </Button>
              </div>
              <div className="mt-1 text-xs text-muted-foreground">
                {n.autor} · {n.criadaEm}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// --- Séries de competição (F1–F4) ---------------------------------------
function SlotsSeries({
  atletaId,
  escalao,
  categoria,
  reqComum,
  reqsBase,
  slots,
  todasSeries,
  saltosComDd,
  run,
  pending,
}: {
  atletaId: string;
  escalao: string;
  categoria: string;
  reqComum: string;
  reqsBase: string[];
  slots: SlotSerie[];
  todasSeries: SerieOpt[];
  saltosComDd: SaltoComDd[];
  run: RunFn;
  pending: boolean;
}) {
  // Construtor
  const [construtor, setConstrutor] = useState<number | null>(null);
  const [nome, setNome] = useState("");
  const [selecionados, setSelecionados] = useState<SaltoSlot[]>([]);
  const [query, setQuery] = useState("");
  // Série-modelo a mostrar como referência no construtor.
  const [modeloId, setModeloId] = useState<string>("");
  const modelo = useMemo(
    () => todasSeries.find((s) => s.id === modeloId) ?? null,
    [todasSeries, modeloId],
  );
  const modeloDd = useMemo(
    () =>
      modelo?.saltos
        ? Math.round(modelo.saltos.reduce((a, b) => a + b.dd, 0) * 10) / 10
        : 0,
    [modelo],
  );
  // F1 é o exercício obrigatório → mostra os requisitos FGP ao lado.
  const requisitosBaseAplicaveis =
    categoria !== "PRIMEIRA_DIVISAO" && categoria !== "ELITE";

  const ddTotal = useMemo(
    () => Math.round(selecionados.reduce((s, x) => s + x.dd, 0) * 10) / 10,
    [selecionados],
  );
  const disponiveis = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return saltosComDd;
    return saltosComDd.filter((s) =>
      [s.codigoFIG, s.nome, s.grupo].join(" ").toLowerCase().includes(q),
    );
  }, [saltosComDd, query]);

  function abrirConstrutor(s: SlotSerie) {
    setConstrutor(s.slot);
    setNome(s.propria ? s.serieNome ?? "" : "");
    setSelecionados(s.propria ? s.saltos.map((x) => ({ ...x })) : []);
    setQuery("");
    // Modelo por defeito: a série geral já ligada ao slot; senão a primeira
    // série geral do escalão do atleta; senão nenhuma.
    const geralDoSlot = s.serieId && !s.propria ? s.serieId : "";
    const doEscalao = todasSeries.find(
      (t) => t.escalaoObrigatorio === escalao,
    )?.id;
    setModeloId(geralDoSlot || doEscalao || "");
  }
  function adicionar(s: SaltoComDd) {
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
  function guardarConstrutor() {
    if (construtor == null || selecionados.length === 0) return;
    run(
      () =>
        guardarSerieDoAtleta(atletaId, construtor, {
          nome: nome.trim() || undefined,
          saltoIds: selecionados.map((s) => s.saltoId),
        }),
      "Série guardada.",
    );
    setConstrutor(null);
  }

  return (
    <div>
      <h3 className="mb-3 text-sm font-semibold text-muted-foreground">
        Séries de competição (F1–F4)
      </h3>
      <div className="grid gap-3 sm:grid-cols-2">
        {slots.map((s) => {
          const geral = !!s.serieId && !s.propria;
          return (
            <div
              key={s.slot}
              className="rounded-[14px] border border-line bg-card p-4"
            >
              <div className="flex items-center justify-between">
                <span className="font-display text-[20px] text-neon">
                  F{s.slot}
                </span>
                {s.serieId ? (
                  s.propria ? (
                    <Badge>Própria</Badge>
                  ) : (
                    <Badge variant="outline">Geral</Badge>
                  )
                ) : (
                  <span className="font-mono text-[10px] text-muted-foreground">
                    VAZIO
                  </span>
                )}
              </div>

              <div className="mt-2 min-h-[44px]">
                {!s.serieId ? (
                  <p className="text-sm text-muted-foreground">
                    Sem série definida.
                  </p>
                ) : s.propria ? (
                  <div>
                    <div className="font-medium">{s.serieNome}</div>
                    <div className="font-mono text-[11px] text-muted-foreground">
                      {s.saltos.length} saltos ·{" "}
                      <span className="font-display text-neon-ink">
                        DD {s.saltos.reduce((a, b) => a + b.dd, 0).toFixed(1)}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="font-medium">{s.serieNome}</div>
                )}
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={pending}
                  onClick={() => abrirConstrutor(s)}
                >
                  <Hammer className="size-4" /> Construir
                </Button>
                <Select
                  items={todasSeries.map((se) => ({
                    value: se.id,
                    label: se.nome,
                  }))}
                  value={geral ? s.serieId! : ""}
                  onValueChange={(v) =>
                    run(
                      () =>
                        definirSlotSerie(atletaId, s.slot, !v ? null : v),
                      "Série definida.",
                    )
                  }
                >
                  <SelectTrigger size="sm" className="w-auto min-w-[9rem]">
                    <ListChecks className="size-4" />
                    <SelectValue placeholder="Escolher geral..." />
                  </SelectTrigger>
                  <SelectContent>
                    {todasSeries.length === 0 ? (
                      <div className="px-2 py-1.5 text-sm text-muted-foreground">
                        Sem séries gerais.
                      </div>
                    ) : (
                      todasSeries.map((se) => (
                        <SelectItem key={se.id} value={se.id}>
                          {se.nome}
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
                {s.serieId && (
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={pending}
                    onClick={() =>
                      run(
                        () => definirSlotSerie(atletaId, s.slot, null),
                        "Slot limpo.",
                      )
                    }
                  >
                    <Trash2 className="size-4 text-destructive" /> Limpar
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Construtor de série própria */}
      <Dialog
        open={construtor != null}
        onOpenChange={(o) => !o && setConstrutor(null)}
      >
        <DialogContent className="sm:max-w-5xl">
          <DialogHeader>
            <DialogTitle>
              Construir série {construtor != null ? `F${construtor}` : ""}
            </DialogTitle>
            <p className="font-mono text-[11px] text-muted-foreground">
              Rotina de 10 saltos · {ESCALAO_LABEL[escalao] ?? escalao}
            </p>
          </DialogHeader>

          <div className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="serie-nome">Nome (opcional)</Label>
              <Input
                id="serie-nome"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                placeholder={
                  construtor != null ? `F${construtor}` : "Nome da série"
                }
              />
            </div>

            {/* Referência: série-modelo + requisitos (lado a lado com o construtor) */}
            <div className="grid gap-3 lg:grid-cols-2">
              {/* Série-modelo do treinador */}
              <div className="rounded-[12px] border border-line bg-secondary/40 p-3">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <span className="font-black-eq text-[11px] tracking-wide">
                    SÉRIE-MODELO
                  </span>
                  <Select
                    items={todasSeries.map((se) => ({
                      value: se.id,
                      label: se.nome,
                    }))}
                    value={modeloId}
                    onValueChange={(v) => setModeloId(v ?? "")}
                  >
                    <SelectTrigger size="sm" className="w-auto min-w-[10rem]">
                      <SelectValue placeholder="Escolher modelo..." />
                    </SelectTrigger>
                    <SelectContent>
                      {todasSeries.length === 0 ? (
                        <div className="px-2 py-1.5 text-sm text-muted-foreground">
                          Sem séries gerais.
                        </div>
                      ) : (
                        todasSeries.map((se) => (
                          <SelectItem key={se.id} value={se.id}>
                            {se.nome}
                          </SelectItem>
                        ))
                      )}
                    </SelectContent>
                  </Select>
                </div>
                {!modelo ? (
                  <p className="text-sm text-muted-foreground">
                    Escolhe uma série geral (escrita pelo treinador) para a
                    veres aqui como referência.
                  </p>
                ) : !modelo.saltos || modelo.saltos.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    {modelo.nome} — sem saltos definidos.
                  </p>
                ) : (
                  <div>
                    <div className="mb-1 font-mono text-[10px] text-muted-foreground">
                      {modelo.nome} · {modelo.saltos.length} saltos ·{" "}
                      <span className="font-display text-neon-ink">
                        DD {modeloDd.toFixed(1)}
                      </span>
                    </div>
                    <ol className="max-h-44 space-y-0.5 overflow-y-auto">
                      {modelo.saltos.map((sa, i) => (
                        <li
                          key={i}
                          className="flex items-center gap-1 text-[13px]"
                        >
                          <span className="w-5 shrink-0 text-xs text-muted-foreground">
                            {i + 1}.
                          </span>
                          <span className="min-w-0 flex-1 truncate">
                            <span className="font-mono text-xs text-muted-foreground">
                              {sa.codigoFIG}
                            </span>{" "}
                            {sa.nome}
                          </span>
                          <span className="shrink-0 tabular-nums text-muted-foreground">
                            {sa.dd.toFixed(1)}
                          </span>
                        </li>
                      ))}
                    </ol>
                  </div>
                )}
              </div>

              {/* Requisitos da F1 */}
              <div className="rounded-[12px] border border-line bg-secondary/40 p-3">
                <div className="font-black-eq mb-1 text-[11px] tracking-wide">
                  REQUISITOS DA F1
                </div>
                <div className="mb-2 font-mono text-[10px] text-muted-foreground">
                  {ESCALAO_LABEL[escalao] ?? escalao} ·{" "}
                  {CATEGORIA_COMP_LABEL[categoria] ?? categoria}
                </div>
                {construtor !== 1 ? (
                  <p className="text-sm text-muted-foreground">
                    Os requisitos obrigatórios aplicam-se à F1. Esta é a F
                    {construtor} (livre).
                  </p>
                ) : !requisitosBaseAplicaveis ? (
                  <p className="text-sm text-muted-foreground">
                    Requisitos FIG (CMGI /{" "}
                    {CATEGORIA_COMP_LABEL[categoria] ?? categoria}) — consultar
                    regulamento FIG.
                  </p>
                ) : (
                  <ul className="space-y-1 text-[13px]">
                    <li className="flex items-start gap-2">
                      <Check className="mt-0.5 size-4 shrink-0 text-neon" />
                      <span className="font-medium">{reqComum}</span>
                    </li>
                    {reqsBase.map((r, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <Check className="mt-0.5 size-4 shrink-0 text-neon" />
                        <span>{r}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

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
                  <span
                    className={cn(
                      "tabular-nums",
                      selecionados.length === 10
                        ? "text-neon-ink"
                        : selecionados.length > 10
                          ? "text-[var(--eq-danger)]"
                          : "text-gold",
                    )}
                  >
                    {selecionados.length}/10 saltos
                  </span>
                  <span className="tabular-nums">
                    DD total:{" "}
                    <span className="font-display text-neon-ink">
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
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setConstrutor(null)}
              disabled={pending}
            >
              Cancelar
            </Button>
            <Button
              onClick={guardarConstrutor}
              disabled={pending || selecionados.length === 0}
            >
              {pending ? "A guardar..." : "Guardar série"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function StatCard({ titulo, valor, cor }: { titulo: string; valor: string | number; cor?: string }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{titulo}</CardTitle>
      </CardHeader>
      <CardContent className={cn("text-3xl font-bold", cor)}>{valor}</CardContent>
    </Card>
  );
}
function ChartCard({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{titulo}</CardTitle>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}
const semDados = (
  <p className="text-sm text-muted-foreground">Sem dados ainda.</p>
);

function Estatisticas({
  niveis,
  xpTotal,
  medicoes,
  temposSerie,
  treino,
}: {
  niveis: Nivel[];
  xpTotal: number;
  medicoes: PontoMedicao[];
  temposSerie: PontoMedicao[];
  treino: TreinoStats;
}) {
  const dados = niveis.map((n) => ({
    nivel: `N${n.numero}`,
    cumpridos: n.requisitos.filter((r) => r.marcado).length,
    total: n.requisitos.length,
    cor: n.cor ?? "#006633",
  }));
  const conquistados = niveis.filter((n) => n.completo).length;
  const tof = medicoes.filter((m) => m.tipo === "TOF");
  const crono = medicoes.filter((m) => m.tipo === "CRONOMETRO");
  const serieTof = temposSerie.filter((m) => m.tipo === "TOF");
  const serieCrono = temposSerie.filter((m) => m.tipo === "CRONOMETRO");

  return (
    <Tabs defaultValue="gerais">
      <TabsList>
        <TabsTrigger value="gerais">Gerais</TabsTrigger>
        <TabsTrigger value="treino">Treino</TabsTrigger>
        <TabsTrigger value="tempos">Tempos</TabsTrigger>
      </TabsList>

      <TabsContent value="gerais" className="mt-4 space-y-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard titulo="XP total" valor={xpTotal} cor="text-sporting-gold" />
          <StatCard
            titulo="Níveis conquistados"
            valor={`${conquistados}/${niveis.length}`}
            cor="text-sporting-green"
          />
          <StatCard
            titulo="Requisitos cumpridos"
            valor={niveis.reduce(
              (s, n) => s + n.requisitos.filter((r) => r.marcado).length,
              0,
            )}
          />
        </div>
        <ChartCard titulo="Requisitos cumpridos por nível">
          <GraficoNiveis dados={dados} />
        </ChartCard>
      </TabsContent>

      <TabsContent value="treino" className="mt-4 space-y-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard titulo="Treinos registados" valor={treino.treinos} />
          <StatCard
            titulo="Passagens feitas"
            valor={treino.feitasTotal}
            cor="text-sporting-green"
          />
          <StatCard
            titulo="Média de passagens / treino"
            valor={treino.mediaPassagens}
          />
          <StatCard
            titulo="% acertadas"
            valor={treino.acertadasPct == null ? "—" : `${treino.acertadasPct}%`}
            cor="text-sporting-green"
          />
          <StatCard
            titulo="DD acumulada"
            valor={treino.ddAcumulada}
            cor="text-sporting-gold"
          />
          <StatCard
            titulo="Presenças / faltas"
            valor={`${treino.presente} / ${treino.faltas}`}
          />
        </div>
        <ChartCard titulo="Passagens por treino">
          {treino.feitasPorTreino.length ? (
            <GraficoBarras dados={treino.feitasPorTreino} />
          ) : (
            semDados
          )}
        </ChartCard>
        <ChartCard titulo="DD acumulada por treino">
          {treino.ddPorTreino.length ? (
            <GraficoBarras dados={treino.ddPorTreino} cor="#d4af37" />
          ) : (
            semDados
          )}
        </ChartCard>
      </TabsContent>

      <TabsContent value="tempos" className="mt-4 space-y-4">
        <ChartCard titulo="Séries — ToF">
          {serieTof.length ? <GraficoProgressao pontos={serieTof} /> : semDados}
        </ChartCard>
        <ChartCard titulo="Séries — Cronómetro">
          {serieCrono.length ? (
            <GraficoProgressao pontos={serieCrono} />
          ) : (
            semDados
          )}
        </ChartCard>
        <ChartCard titulo="Passagens cronometradas — ToF">
          {tof.length ? <GraficoProgressao pontos={tof} /> : semDados}
        </ChartCard>
        <ChartCard titulo="Passagens cronometradas — Cronómetro">
          {crono.length ? <GraficoProgressao pontos={crono} /> : semDados}
        </ChartCard>
      </TabsContent>
    </Tabs>
  );
}
