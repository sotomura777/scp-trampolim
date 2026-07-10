"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Plus,
  Pencil,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Users,
  Copy,
  Save,
  Files,
  Play,
  CalendarRange,
  CalendarClock,
  Layers,
  Medal,
  Undo2,
} from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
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
  DIAS_CURTOS,
  DIAS_SEMANA,
  MESES,
  adicionarDias,
  segundaDaSemana,
  diaSemanaIndex,
  formatarData,
  hojeStr,
  fromDateStr,
  toDateStr,
} from "@/lib/semana";
import {
  criarSessao,
  atualizarSessao,
  eliminarSessao,
  copiarDia,
  copiarSemana,
  copiarMes,
  copiarTreinoParaDatas,
  planearAno,
  limparSemanas,
  limparSessoes,
  desfazerPlaneamento,
  type UndoData,
  guardarComoTemplate,
  criarTemplate,
  aplicarTemplate,
  eliminarTemplate,
  criarRecorrente,
  atualizarRecorrente,
  eliminarRecorrente,
  gerarDoHorario,
  carregarCatalogos,
  type CatalogosPlaneamento,
} from "./actions";
import {
  criarPeriodo,
  atualizarPeriodo,
  eliminarPeriodo,
} from "../periodos/actions";
import { GruposEditor } from "./grupos-editor";
import { grupoDefault, type Grupo } from "./grupos";

export type Item = {
  kind: "serie" | "passagem";
  refId: string;
  nome: string;
  vezes: number;
};
export type AtletaConteudo = {
  atletaId: string;
  planoId?: string | null;
  planoNome?: string | null;
  itens: Item[];
};
export type Momento = {
  id: string;
  tipo: string;
  modo: "PARTILHADO" | "INDIVIDUAL";
  planoId?: string | null;
  planoNome?: string | null;
  itens?: Item[];
  porAtleta?: AtletaConteudo[];
};
export type SessaoDto = {
  id: string;
  data: string;
  nomeSessao: string;
  horaInicio: string | null;
  duracaoMin: number | null;
  atletasIds: string[];
  grupos: Grupo[];
};
type AtletaOpt = { id: string; nome: string; escalao: string; divisao: string };
type RefOpt = { id: string; nome: string };
// Os tipos dos catálogos (saltos/passagens/exercícios/blocos) vivem em
// CatalogosPlaneamento (actions) — carregam-se on-demand.
export type RecorrenteDto = {
  id: string;
  nome: string;
  diaSemana: number;
  horaInicio: string | null;
  duracaoMin: number | null;
  atletasIds: string[];
  templateId: string | null;
  templateNome: string | null;
};
type PeriodoLite = {
  id: string;
  nome: string;
  dataInicio: string;
  dataFim: string;
  cor: string | null;
};
type PeriodoFull = {
  id: string;
  nome: string;
  dataInicio: string;
  dataFim: string;
  objetivo: string | null;
  cor: string | null;
};
type CompLite = {
  id: string;
  nome: string;
  local: string;
  dataInicio: string;
  dataFim: string;
};
type EventoLite = {
  id: string;
  titulo: string;
  tipo: string;
  atletaId: string | null;
  dataInicio: string;
  dataFim: string;
};
type Vista = "ano" | "mes" | "semana" | "dia";

const DESC_VISTA: Record<Vista, string> = {
  ano: "planear · ano",
  mes: "planear · mês",
  semana: "planear · semana",
  dia: "planear · dia",
};

function pad2(n: number) {
  return String(n).padStart(2, "0");
}
function addMeses(refStr: string, delta: number): string {
  const d = fromDateStr(refStr.slice(0, 7) + "-01");
  d.setUTCMonth(d.getUTCMonth() + delta);
  return toDateStr(d);
}

export function PlaneamentoClient({
  vista,
  dataRef,
  atleta,
  sessoes,
  atletas,
  templates,
  recorrentes,
  periodos,
  periodosTodos,
  competicoes,
  eventos,
}: {
  vista: Vista;
  dataRef: string;
  atleta: string;
  sessoes: SessaoDto[];
  atletas: AtletaOpt[];
  templates: RefOpt[];
  recorrentes: RecorrenteDto[];
  periodos: PeriodoLite[];
  periodosTodos: PeriodoFull[];
  competicoes: CompLite[];
  eventos: EventoLite[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  // Catálogos dos diálogos (saltos/passagens/exercícios/blocos): carregados
  // uma vez, na primeira abertura do editor — não em cada navegação.
  const [cat, setCat] = useState<CatalogosPlaneamento | null>(null);
  const catPedido = useRef(false);
  function garantirCatalogos() {
    if (catPedido.current) return;
    catPedido.current = true;
    carregarCatalogos()
      .then(setCat)
      .catch(() => {
        catPedido.current = false;
        toast.error("Não foi possível carregar os catálogos.");
      });
  }

  const hoje = hojeStr();
  const ref = dataRef;
  const inicio = segundaDaSemana(ref);
  const ano = Number(ref.slice(0, 4));
  const mesNum = Number(ref.slice(5, 7));

  // Dia selecionado dentro da semana (vista Semana). Na vista Dia usa-se ref.
  const idxHoje = diaSemanaIndex(hoje);
  const hojeNaSemana =
    fromDateStr(hoje) >= fromDateStr(inicio) &&
    fromDateStr(hoje) < fromDateStr(adicionarDias(inicio, 7));
  const [diaSel, setDiaSel] = useState(hojeNaSemana ? idxHoje : 0);
  const dataSel = vista === "dia" ? ref : adicionarDias(inicio, diaSel);

  // Sessões visíveis após o filtro Equipa / por atleta.
  const sessoesVis = useMemo(
    () =>
      atleta === "equipa"
        ? sessoes
        : sessoes.filter((s) => s.atletasIds.includes(atleta)),
    [sessoes, atleta],
  );
  const porDia = useMemo(() => {
    const m = new Map<string, SessaoDto[]>();
    for (const s of sessoesVis) {
      const arr = m.get(s.data);
      if (arr) arr.push(s);
      else m.set(s.data, [s]);
    }
    return m;
  }, [sessoesVis]);

  // --- Dialog grupo ---
  const [dialog, setDialog] = useState(false);
  const [aEditar, setAEditar] = useState<SessaoDto | null>(null);
  const [fData, setFData] = useState("");
  const [fNome, setFNome] = useState("");
  const [fHora, setFHora] = useState("");
  const [fAtletas, setFAtletas] = useState<string[]>([]);
  const [fGrupos, setFGrupos] = useState<Grupo[]>([]);
  const [fEscalao, setFEscalao] = useState<string>("TODOS");
  const [modoTemplate, setModoTemplate] = useState(false);

  // Copiar / templates
  const [copiaModo, setCopiaModo] = useState<null | "dia" | "semana" | "mes">(
    null,
  );
  const [copiaDestino, setCopiaDestino] = useState("");
  // Copiar UM treino para vários dias
  const [ultimoUndo, setUltimoUndo] = useState<UndoData | null>(null);
  function desfazer() {
    if (!ultimoUndo) return;
    startTransition(async () => {
      const res = await desfazerPlaneamento(ultimoUndo);
      if (res.ok) {
        toast.success("Ação desfeita.");
        setUltimoUndo(null);
        router.refresh();
      } else toast.error(res.error ?? "Erro ao desfazer.");
    });
  }
  const [copiaTreino, setCopiaTreino] = useState<SessaoDto | null>(null);
  const [ctDias, setCtDias] = useState<number[]>([]);
  const [ctScope, setCtScope] = useState<"semana" | "mes" | "ano">("mes");
  const [templatesDialog, setTemplatesDialog] = useState(false);

  // Planear o ano
  const [anoDialog, setAnoDialog] = useState(false);
  const [anoAlvo, setAnoAlvo] = useState(Number(inicio.slice(0, 4)));
  const [semanasSel, setSemanasSel] = useState<string[]>([]);
  const [substituirAno, setSubstituirAno] = useState(false);

  // Horário semanal-base (treinos recorrentes)
  const [horarioDialog, setHorarioDialog] = useState(false);
  const [recEditar, setRecEditar] = useState<RecorrenteDto | null>(null);
  const [recForm, setRecForm] = useState(false);
  const [rDia, setRDia] = useState(0);
  const [rNome, setRNome] = useState("");
  const [rHora, setRHora] = useState("");
  const [rDuracao, setRDuracao] = useState("");
  const [rAtletas, setRAtletas] = useState<string[]>([]);
  const [rTemplateId, setRTemplateId] = useState<string | null>(null);

  // Âmbito da aplicação do horário (dentro do dialog "Planear …")
  // "todo" = ano/mês inteiro; "parcial" = escolher meses (ano) ou semanas (mês).
  const [ambito, setAmbito] = useState<"todo" | "parcial">("todo");
  const [mesesSel, setMesesSel] = useState<number[]>([]);
  const [semanasMesSel, setSemanasMesSel] = useState<string[]>([]);

  // Períodos (editor no hub)
  const [periodosDialog, setPeriodosDialog] = useState(false);
  const [perForm, setPerForm] = useState(false);
  const [perEditar, setPerEditar] = useState<PeriodoFull | null>(null);
  const [pNome, setPNome] = useState("");
  const [pInicio, setPInicio] = useState("");
  const [pFim, setPFim] = useState("");
  const [pObjetivo, setPObjetivo] = useState("");
  const [pCor, setPCor] = useState("#006633");

  const recorrentesPorDia = useMemo(() => {
    const m = new Map<number, RecorrenteDto[]>();
    for (const r of recorrentes) {
      const arr = m.get(r.diaSemana);
      if (arr) arr.push(r);
      else m.set(r.diaSemana, [r]);
    }
    return m;
  }, [recorrentes]);

  // semanas do ano escolhido, agrupadas por mês (da segunda-feira)
  const semanasDoAno = useMemo(() => {
    const grupos: { mes: number; semanas: { monday: string; label: string }[] }[] =
      [];
    let m = segundaDaSemana(`${anoAlvo}-01-01`);
    const fim = `${anoAlvo}-12-31`;
    while (m <= fim) {
      if (Number(m.slice(0, 4)) === anoAlvo) {
        const mes = Number(m.slice(5, 7));
        const fimSem = adicionarDias(m, 6);
        const label = `${Number(m.slice(8, 10))}–${Number(fimSem.slice(8, 10))}`;
        let g = grupos.find((x) => x.mes === mes);
        if (!g) {
          g = { mes, semanas: [] };
          grupos.push(g);
        }
        g.semanas.push({ monday: m, label });
      }
      m = adicionarDias(m, 7);
    }
    return grupos;
  }, [anoAlvo]);

  // semanas do mês de ref (pelas segundas-feiras que tocam o mês)
  const semanasDoMes = useMemo(() => {
    const primeiro = `${ano}-${pad2(mesNum)}-01`;
    const proxMes =
      mesNum === 12 ? `${ano + 1}-01-01` : `${ano}-${pad2(mesNum + 1)}-01`;
    const ultimoDia = adicionarDias(proxMes, -1);
    const arr: { monday: string; label: string }[] = [];
    let m = segundaDaSemana(primeiro);
    while (m <= ultimoDia) {
      const fimSem = adicionarDias(m, 6);
      arr.push({
        monday: m,
        label: `${Number(m.slice(8, 10))}–${Number(fimSem.slice(8, 10))}`,
      });
      m = adicionarDias(m, 7);
    }
    return arr;
  }, [ano, mesNum]);

  // --- Navegação (vista / ref / atleta via URL) ---
  function navega(
    part: Partial<{ vista: Vista; ref: string; atleta: string }>,
  ) {
    const u = new URLSearchParams();
    u.set("vista", part.vista ?? vista);
    u.set("ref", part.ref ?? ref);
    const a = part.atleta ?? atleta;
    if (a && a !== "equipa") u.set("atleta", a);
    router.push(`/planeamento?${u.toString()}`);
  }
  function passo(delta: number) {
    if (vista === "ano") navega({ ref: addMeses(ref, delta * 12) });
    else if (vista === "mes") navega({ ref: addMeses(ref, delta) });
    else if (vista === "semana")
      navega({ ref: adicionarDias(inicio, delta * 7) });
    else navega({ ref: adicionarDias(ref, delta) });
  }
  function irHoje() {
    navega({ ref: hoje });
  }
  function abrirDiaVista(dia: string) {
    navega({ vista: "dia", ref: dia });
  }
  function abrirSemanaVista(dia: string) {
    navega({ vista: "semana", ref: segundaDaSemana(dia) });
  }
  function abrirComp(id: string) {
    router.push(`/competicoes/${id}`);
  }

  // Etiqueta da semana (apresentação): "16–22 JUN" ou "30 JUN – 6 JUL".
  const fimSemana = adicionarDias(inicio, 6);
  const mesIniLabel = MESES[Number(inicio.slice(5, 7)) - 1]
    .slice(0, 3)
    .toUpperCase();
  const mesFimLabel = MESES[Number(fimSemana.slice(5, 7)) - 1]
    .slice(0, 3)
    .toUpperCase();
  const labelSemana =
    mesIniLabel === mesFimLabel
      ? `${Number(inicio.slice(8, 10))}–${Number(fimSemana.slice(8, 10))} ${mesFimLabel}`
      : `${Number(inicio.slice(8, 10))} ${mesIniLabel} – ${Number(fimSemana.slice(8, 10))} ${mesFimLabel}`;
  const labelTopo =
    vista === "ano"
      ? String(ano)
      : vista === "mes"
        ? `${MESES[mesNum - 1]} ${ano}`
        : vista === "dia"
          ? formatarData(ref)
          : labelSemana;
  const labelTopoTitulo =
    vista === "semana"
      ? "SEMANA DE TREINO"
      : vista === "dia"
        ? "DIA DE TREINO"
        : vista === "mes"
          ? "MÊS"
          : "ANO";

  function abrirNovo() {
    setAEditar(null);
    setModoTemplate(false);
    setFData(dataSel);
    setFNome("");
    setFHora("");
    setFAtletas([]);
    setFGrupos([grupoDefault([])]);
    setFEscalao("TODOS");
    garantirCatalogos();
    setDialog(true);
  }
  function abrirNovoTemplate() {
    setAEditar(null);
    setModoTemplate(true);
    setTemplatesDialog(false);
    setFData(dataSel);
    setFNome("");
    setFHora("");
    setFAtletas([]);
    setFGrupos([grupoDefault([])]);
    setFEscalao("TODOS");
    garantirCatalogos();
    setDialog(true);
  }
  function abrirEdicao(s: SessaoDto) {
    setAEditar(s);
    setModoTemplate(false);
    setFData(s.data);
    setFNome(s.nomeSessao);
    setFHora(s.horaInicio ?? "");
    setFAtletas([...s.atletasIds]);
    setFGrupos(
      s.grupos.length ? s.grupos.map((g) => ({ ...g })) : [grupoDefault(s.atletasIds)],
    );
    garantirCatalogos();
    setDialog(true);
  }

  function toggleAtleta(id: string) {
    setFAtletas((prev) => {
      const novo = prev.includes(id)
        ? prev.filter((x) => x !== id)
        : [...prev, id];
      // Sincroniza os grupos: ao remover, tira-o de todos; ao adicionar,
      // coloca-o no primeiro grupo se ainda não estiver em nenhum.
      setFGrupos((gs) => {
        if (gs.length === 0) gs = [grupoDefault([])];
        const removendo = prev.includes(id);
        if (removendo)
          return gs.map((g) => ({
            ...g,
            atletaIds: g.atletaIds.filter((x) => x !== id),
          }));
        const jaTem = gs.some((g) => g.atletaIds.includes(id));
        if (jaTem) return gs;
        return gs.map((g, i) =>
          i === 0 ? { ...g, atletaIds: [...g.atletaIds, id] } : g,
        );
      });
      return novo;
    });
  }

  // Aplica uma seleção completa de atletas e sincroniza os grupos:
  // remove os que saíram e mete os novos no primeiro grupo.
  function aplicarSelecao(novo: string[]) {
    setFAtletas(novo);
    setFGrupos((gs) => {
      const base = gs.length ? gs : [grupoDefault([])];
      const set = new Set(novo);
      let next = base.map((g) => ({
        ...g,
        atletaIds: g.atletaIds.filter((x) => set.has(x)),
      }));
      const emAlgum = new Set(next.flatMap((g) => g.atletaIds));
      const faltam = novo.filter((id) => !emAlgum.has(id));
      if (faltam.length)
        next = next.map((g, i) =>
          i === 0 ? { ...g, atletaIds: [...g.atletaIds, ...faltam] } : g,
        );
      return next;
    });
  }

  function guardar() {
    const payload = {
      data: fData,
      nomeSessao: fNome,
      horaInicio: fHora.trim() || null,
      atletasIds: fAtletas,
      grupos: fGrupos,
    };
    startTransition(async () => {
      if (modoTemplate) {
        const res = await criarTemplate(payload);
        if (res.ok) {
          toast.success("Template criado.");
          setDialog(false);
          router.refresh();
        } else toast.error(res.error ?? "Erro ao guardar.");
        return;
      }
      let res = aEditar
        ? await atualizarSessao(aEditar.id, payload)
        : await criarSessao(payload);
      // Sessão com treino registado: avisa antes de mudar o plano.
      if (aEditar && !res.ok && res.protegidas) {
        if (
          !confirm(
            "Este treino já tem registos (presenças/passagens). Mudar o " +
              "plano pode fazer registos antigos aparecerem como \"extra\". " +
              "Guardar na mesma?",
          )
        )
          return;
        res = await atualizarSessao(aEditar.id, payload, true);
      }
      if (res.ok) {
        toast.success(aEditar ? "Grupo atualizado." : "Grupo criado.");
        setDialog(false);
        router.refresh();
      } else toast.error(res.error ?? "Erro ao guardar.");
    });
  }
  function eliminar(s: SessaoDto) {
    if (!confirm(`Eliminar o grupo "${s.nomeSessao}"?`)) return;
    startTransition(async () => {
      let res = await eliminarSessao(s.id);
      // Sessão com treino registado: segunda confirmação explícita.
      if (!res.ok && res.protegidas) {
        if (
          !confirm(
            `"${s.nomeSessao}" já tem treino registado (presenças/passagens). ` +
              "Eliminar apaga esse histórico de vez. Continuar?",
          )
        )
          return;
        res = await eliminarSessao(s.id, true);
      }
      if (res.ok) {
        toast.success("Grupo eliminado.");
        router.refresh();
      } else toast.error(res.error ?? "Erro.");
    });
  }

  function abrirCopiarTreino(s: SessaoDto) {
    setCopiaTreino(s);
    setCtDias([]);
    setCtScope("mes");
  }
  function confirmarCopiarTreino() {
    if (!copiaTreino || ctDias.length === 0) return;
    const base = copiaTreino.data;
    let ini: string;
    let fim: string;
    if (ctScope === "semana") {
      ini = segundaDaSemana(base);
      fim = adicionarDias(ini, 7);
    } else if (ctScope === "mes") {
      const y = Number(base.slice(0, 4));
      const m = Number(base.slice(5, 7));
      ini = `${y}-${pad2(m)}-01`;
      fim = m === 12 ? `${y + 1}-01-01` : `${y}-${pad2(m + 1)}-01`;
    } else {
      const y = Number(base.slice(0, 4));
      ini = `${y}-01-01`;
      fim = `${y + 1}-01-01`;
    }
    const datas: string[] = [];
    let d = ini;
    let guarda = 0;
    while (d < fim && guarda++ < 400) {
      if (ctDias.includes(diaSemanaIndex(d)) && d !== base) datas.push(d);
      d = adicionarDias(d, 1);
    }
    if (datas.length === 0) {
      toast.error("Sem dias para copiar (verifica a seleção).");
      return;
    }
    startTransition(async () => {
      const res = await copiarTreinoParaDatas(copiaTreino.id, datas);
      if (res.ok) {
        toast.success(`Treino copiado para ${res.criadas} dia(s).`);
        setUltimoUndo(res.undo ?? null);
        setCopiaTreino(null);
        router.refresh();
      } else toast.error(res.error ?? "Erro ao copiar.");
    });
  }

  function abrirCopiar(modo: "dia" | "semana" | "mes") {
    setCopiaModo(modo);
    if (modo === "dia") setCopiaDestino(adicionarDias(dataSel, 7));
    else if (modo === "semana") setCopiaDestino(adicionarDias(inicio, 7));
    else setCopiaDestino(addMeses(ref, 1).slice(0, 7)); // input month: "YYYY-MM"
  }
  function confirmarCopia() {
    const exec = (force: boolean) => {
      if (copiaModo === "dia") return copiarDia(dataSel, copiaDestino, force);
      if (copiaModo === "semana")
        return copiarSemana(inicio, segundaDaSemana(copiaDestino), force);
      return copiarMes(
        `${ref.slice(0, 7)}-01`,
        `${copiaDestino.slice(0, 7)}-01`,
        force,
      );
    };
    startTransition(async () => {
      let res = await exec(false);
      if (!res.ok && res.conflito) {
        if (!confirm(`${res.error} Copiar mesmo assim (fica duplicado)?`)) return;
        res = await exec(true);
      }
      if (res.ok) {
        toast.success("Copiado.");
        if (res.descartadas)
          toast.info(
            `${res.descartadas} treino(s) ficaram de fora (essa ocorrência do dia da semana não existe no mês de destino).`,
          );
        setUltimoUndo(res.undo ?? null);
        setCopiaModo(null);
        router.refresh();
      } else toast.error(res.error ?? "Erro ao copiar.");
    });
  }
  function confirmarPlanoAno() {
    startTransition(async () => {
      const res = await planearAno(inicio, semanasSel, substituirAno);
      if (res.ok) {
        toast.success(
          `Planeado: ${res.criadas} grupos em ${res.semanas} semanas.`,
        );
        if (res.protegidas)
          toast.info(
            `${res.protegidas} semana(s) com treino registado não foram substituídas.`,
          );
        setUltimoUndo(res.undo ?? null);
        setAnoDialog(false);
        setSemanasSel([]);
        setSubstituirAno(false);
        router.refresh();
      } else toast.error(res.error ?? "Erro ao planear o ano.");
    });
  }
  function confirmarLimpar() {
    if (
      !confirm(`Apagar todos os treinos de ${semanasSel.length} semana(s)?`)
    )
      return;
    startTransition(async () => {
      const res = await limparSemanas(semanasSel);
      if (res.ok) {
        toast.success(`Limpos: ${res.criadas} grupos em ${res.semanas} semanas.`);
        if (res.protegidas)
          toast.info(
            `${res.protegidas} treino(s) com registos foram mantidos.`,
          );
        setUltimoUndo(res.undo ?? null);
        setAnoDialog(false);
        setSemanasSel([]);
        setSubstituirAno(false);
        router.refresh();
      } else toast.error(res.error ?? "Erro ao limpar.");
    });
  }
  function toggleSemana(monday: string) {
    setSemanasSel((prev) =>
      prev.includes(monday)
        ? prev.filter((x) => x !== monday)
        : [...prev, monday],
    );
  }
  function toggleMes(mondays: string[]) {
    const todasOn = mondays.every((d) => semanasSel.includes(d));
    setSemanasSel((prev) =>
      todasOn
        ? prev.filter((d) => !mondays.includes(d))
        : [...new Set([...prev, ...mondays])],
    );
  }

  function salvarTemplate(s: SessaoDto) {
    const nome = window.prompt("Nome do template:", s.nomeSessao);
    if (!nome) return;
    startTransition(async () => {
      const res = await guardarComoTemplate(s.id, nome);
      if (res.ok) {
        toast.success("Template guardado.");
        router.refresh();
      } else toast.error(res.error ?? "Erro.");
    });
  }
  function aplicar(id: string) {
    startTransition(async () => {
      const res = await aplicarTemplate(id, dataSel);
      if (res.ok) {
        toast.success("Template aplicado a este dia.");
        setTemplatesDialog(false);
        router.refresh();
      } else toast.error(res.error ?? "Erro.");
    });
  }
  function removerTemplate(id: string) {
    startTransition(async () => {
      const res = await eliminarTemplate(id);
      if (res.ok) router.refresh();
      else toast.error(res.error ?? "Erro.");
    });
  }

  // --- Horário semanal-base (treinos recorrentes) ---
  function abrirNovoRec(dia: number) {
    setRecEditar(null);
    setRDia(dia);
    setRNome("");
    setRHora("");
    setRDuracao("");
    setRAtletas([]);
    setRTemplateId(null);
    setRecForm(true);
  }
  function abrirEdicaoRec(r: RecorrenteDto) {
    setRecEditar(r);
    setRDia(r.diaSemana);
    setRNome(r.nome);
    setRHora(r.horaInicio ?? "");
    setRDuracao(r.duracaoMin != null ? String(r.duracaoMin) : "");
    setRAtletas([...r.atletasIds]);
    setRTemplateId(r.templateId);
    setRecForm(true);
  }
  function toggleAtletaRec(id: string) {
    setRAtletas((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }
  function guardarRec() {
    const dur = parseInt(rDuracao, 10);
    const payload = {
      nome: rNome,
      diaSemana: rDia,
      horaInicio: rHora.trim() || null,
      duracaoMin: Number.isNaN(dur) ? null : dur,
      atletasIds: rAtletas,
      templateId: rTemplateId,
    };
    startTransition(async () => {
      const res = recEditar
        ? await atualizarRecorrente(recEditar.id, payload)
        : await criarRecorrente(payload);
      if (res.ok) {
        toast.success(recEditar ? "Treino atualizado." : "Treino adicionado.");
        setRecForm(false);
        router.refresh();
      } else toast.error(res.error ?? "Erro ao guardar.");
    });
  }
  function eliminarRec(r: RecorrenteDto) {
    if (!confirm(`Eliminar "${r.nome}" do horário?`)) return;
    startTransition(async () => {
      const res = await eliminarRecorrente(r.id);
      if (res.ok) {
        toast.success("Treino removido do horário.");
        router.refresh();
      } else toast.error(res.error ?? "Erro.");
    });
  }
  function abrirPlanear() {
    setAmbito("todo");
    setMesesSel([]);
    setSemanasMesSel([]);
    setHorarioDialog(true);
  }
  function toggleMesAplicar(m: number) {
    setMesesSel((prev) =>
      prev.includes(m) ? prev.filter((x) => x !== m) : [...prev, m],
    );
  }
  function toggleSemanaMes(monday: string) {
    setSemanasMesSel((prev) =>
      prev.includes(monday)
        ? prev.filter((x) => x !== monday)
        : [...prev, monday],
    );
  }
  // Intervalos [inicio, fim) consoante a vista + âmbito (planear/limpar).
  function calcularIntervalos(): [string, string][] {
    const intervalos: [string, string][] = [];
    if (vista === "ano") {
      if (ambito === "todo") {
        intervalos.push([`${ano}-01-01`, `${ano + 1}-01-01`]);
      } else {
        for (const m of [...mesesSel].sort((a, b) => a - b)) {
          const ini = `${ano}-${pad2(m)}-01`;
          const fim = m === 12 ? `${ano + 1}-01-01` : `${ano}-${pad2(m + 1)}-01`;
          intervalos.push([ini, fim]);
        }
      }
    } else if (vista === "mes") {
      if (ambito === "todo") {
        const ini = `${ano}-${pad2(mesNum)}-01`;
        const fim =
          mesNum === 12 ? `${ano + 1}-01-01` : `${ano}-${pad2(mesNum + 1)}-01`;
        intervalos.push([ini, fim]);
      } else {
        for (const monday of [...semanasMesSel].sort()) {
          intervalos.push([monday, adicionarDias(monday, 7)]);
        }
      }
    } else {
      const ini = segundaDaSemana(ref);
      intervalos.push([ini, adicionarDias(ini, 7)]);
    }
    return intervalos;
  }

  function aplicarHorario() {
    const intervalos = calcularIntervalos();
    if (intervalos.length === 0) {
      toast.error("Escolhe pelo menos um período.");
      return;
    }
    if (
      vista === "ano" &&
      ambito === "todo" &&
      !confirm("Gerar treinos para todo o ano?")
    )
      return;

    startTransition(async () => {
      let total = 0;
      const criou: string[] = [];
      for (const [ini, fim] of intervalos) {
        const res = await gerarDoHorario(ini, fim);
        if (!res.ok) {
          toast.error(res.error ?? "Erro ao aplicar o horário.");
          return;
        }
        total += res.criadas ?? 0;
        if (res.undo?.criou) criou.push(...res.undo.criou);
      }
      // O horário semanal-base mantém-se — pode ser aplicado a outros
      // períodos ou editado; apaga-se treino a treino se deixar de servir.
      setUltimoUndo(criou.length ? { criou } : null);
      toast.success(`${total} treino(s) gerado(s). O horário-base mantém-se.`);
      setHorarioDialog(false);
      router.refresh();
    });
  }

  function limparHorario() {
    const intervalos = calcularIntervalos();
    if (intervalos.length === 0) {
      toast.error("Escolhe pelo menos um período.");
      return;
    }
    if (!confirm("Apagar todos os treinos do período selecionado?")) return;
    startTransition(async () => {
      const res = await limparSessoes(intervalos);
      if (res.ok) {
        toast.success(`${res.criadas} treino(s) apagado(s).`);
        if (res.protegidas)
          toast.info(
            `${res.protegidas} treino(s) com registos foram mantidos.`,
          );
        setUltimoUndo(res.undo ?? null);
        setHorarioDialog(false);
        router.refresh();
      } else toast.error(res.error ?? "Erro ao limpar.");
    });
  }

  // --- Períodos (editor no hub) ---
  function abrirNovoPer() {
    setPerEditar(null);
    setPNome("");
    setPInicio("");
    setPFim("");
    setPObjetivo("");
    setPCor("#006633");
    setPerForm(true);
  }
  function abrirEdicaoPer(p: PeriodoFull) {
    setPerEditar(p);
    setPNome(p.nome);
    setPInicio(p.dataInicio);
    setPFim(p.dataFim);
    setPObjetivo(p.objetivo ?? "");
    setPCor(p.cor ?? "#006633");
    setPerForm(true);
  }
  function guardarPer() {
    const payload = {
      nome: pNome,
      dataInicio: pInicio,
      dataFim: pFim,
      objetivo: pObjetivo.trim() || null,
      cor: pCor,
    };
    startTransition(async () => {
      const res = perEditar
        ? await atualizarPeriodo(perEditar.id, payload)
        : await criarPeriodo(payload);
      if (res.ok) {
        toast.success(perEditar ? "Período atualizado." : "Período criado.");
        setPerForm(false);
        router.refresh();
      } else toast.error(res.error ?? "Erro ao guardar.");
    });
  }
  function eliminarPer(p: PeriodoFull) {
    if (!confirm(`Eliminar o período "${p.nome}"?`)) return;
    startTransition(async () => {
      const res = await eliminarPeriodo(p.id);
      if (res.ok) {
        toast.success("Período eliminado.");
        router.refresh();
      } else toast.error(res.error ?? "Erro.");
    });
  }

  const gruposDoDia = porDia.get(dataSel) ?? [];
  const compsDoDia = (dia: string) =>
    competicoes.filter((c) => dia >= c.dataInicio && dia <= c.dataFim);

  // --- Cartão de competição (reutilizado nas vistas Semana e Dia) ---
  function CartaoComp({ c }: { c: CompLite }) {
    return (
      <div
        onClick={() => abrirComp(c.id)}
        role="link"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            abrirComp(c.id);
          }
        }}
        className="cursor-pointer rounded-[9px] border border-gold/50 bg-gold/15 p-2.5 transition-colors hover:bg-gold/25"
        title={`Competição: ${c.nome}${c.local ? ` — ${c.local}` : ""}`}
      >
        <div className="flex items-center gap-1.5 font-mono text-[9px] tracking-wide text-gold">
          <Medal className="size-3" strokeWidth={1.8} />
          COMPETIÇÃO
        </div>
        <div className="mt-1 text-[12px] font-bold uppercase leading-tight text-gold">
          {c.nome}
        </div>
        {c.local && (
          <div className="mt-1 truncate text-[10px] text-gold/80">{c.local}</div>
        )}
      </div>
    );
  }

  // --- Cartão de sessão (reutilizado nas vistas Semana e Dia) ---
  function CartaoSessao({ s }: { s: SessaoDto }) {
    return (
      <div
        onClick={() => abrirEdicao(s)}
        className="group relative cursor-pointer rounded-[9px] border border-line bg-card p-2.5 transition-colors hover:border-neon"
        style={{ borderLeft: "3px solid var(--eq-green)" }}
      >
        <div className="font-display text-[17px] leading-none text-[var(--eq-green)]">
          {s.horaInicio ?? "—"}
        </div>
        <div className="mt-1.5 text-[12px] font-bold uppercase leading-tight">
          {s.nomeSessao || "Treino"}
        </div>
        <div className="mt-1 flex items-center gap-1 font-mono text-[9px] tracking-wide text-muted-foreground">
          <Users className="size-3" strokeWidth={1.8} />
          {s.atletasIds.length}{" "}
          {s.atletasIds.length === 1 ? "ATLETA" : "ATLETAS"}
        </div>

        <div className="mt-2 flex items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
          <button
            onClick={(e) => {
              e.stopPropagation();
              router.push(`/sessao/${s.id}`);
            }}
            aria-label="Iniciar"
            title="Iniciar"
            className="flex size-7 items-center justify-center rounded-md border border-line bg-card text-muted-foreground transition-colors hover:border-neon hover:text-foreground"
          >
            <Play className="size-3.5" strokeWidth={1.8} />
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              abrirEdicao(s);
            }}
            aria-label="Editar"
            title="Editar"
            className="flex size-7 items-center justify-center rounded-md border border-line bg-card text-muted-foreground transition-colors hover:border-neon hover:text-foreground"
          >
            <Pencil className="size-3.5" strokeWidth={1.8} />
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              abrirCopiarTreino(s);
            }}
            aria-label="Copiar para dias"
            title="Copiar este treino para outros dias"
            className="flex size-7 items-center justify-center rounded-md border border-line bg-card text-muted-foreground transition-colors hover:border-neon hover:text-foreground"
          >
            <Copy className="size-3.5" strokeWidth={1.8} />
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              salvarTemplate(s);
            }}
            aria-label="Guardar como template"
            title="Guardar como template"
            className="flex size-7 items-center justify-center rounded-md border border-line bg-card text-muted-foreground transition-colors hover:border-neon hover:text-foreground"
          >
            <Save className="size-3.5" strokeWidth={1.8} />
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              eliminar(s);
            }}
            aria-label="Eliminar"
            title="Eliminar"
            className="flex size-7 items-center justify-center rounded-md border border-line bg-card text-muted-foreground transition-colors hover:border-[var(--eq-danger)] hover:text-[var(--eq-danger)]"
          >
            <Trash2 className="size-3.5" strokeWidth={1.8} />
          </button>
        </div>
      </div>
    );
  }

  const botaoAcao =
    "flex items-center gap-1.5 rounded-[9px] border border-line bg-card px-3 py-2 font-mono text-[10px] tracking-wide text-muted-foreground transition-colors hover:border-neon hover:text-foreground disabled:opacity-40 disabled:hover:border-line disabled:hover:text-muted-foreground";

  return (
    <div className="mx-auto max-w-[1320px]">
      <PageHeader title="Planeamento" description={DESC_VISTA[vista]}>
        {ultimoUndo && (
          <Button
            variant="outline"
            onClick={desfazer}
            disabled={pending}
            className="border-gold/50 text-gold hover:text-gold"
          >
            <Undo2 className="size-4" />
            Desfazer
          </Button>
        )}
        <Button variant="outline" onClick={() => setPeriodosDialog(true)}>
          <Layers className="size-4" />
          Períodos
        </Button>
        <Button variant="outline" onClick={abrirPlanear}>
          <CalendarClock className="size-4" />
          {vista === "ano"
            ? "Planear ano"
            : vista === "mes"
              ? "Planear mês"
              : "Planear semana"}
        </Button>
        {(vista === "semana" || vista === "dia") && (
          <Button onClick={abrirNovo}>
            <Plus className="size-4" />
            Adicionar grupo
          </Button>
        )}
      </PageHeader>

      {/* Barra de topo: vista + navegação + filtro + ações */}
      <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-[12px] border border-line bg-card p-2.5">
        {/* Seletor de vista Ano / Mês / Semana / Dia */}
        <div className="flex items-center gap-1 rounded-[9px] border border-line bg-secondary p-0.5">
          {(
            [
              ["ano", "ANO"],
              ["mes", "MÊS"],
              ["semana", "SEMANA"],
              ["dia", "DIA"],
            ] as [Vista, string][]
          ).map(([v, label]) => (
            <button
              key={v}
              onClick={() => v !== vista && navega({ vista: v })}
              className={cn(
                "font-black-eq rounded-[7px] px-3 py-1.5 text-[11px] tracking-wide transition-colors",
                v === vista
                  ? "bg-neon text-[#06120c]"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Navegação */}
        <div className="flex items-center gap-1">
          <Button variant="outline" size="icon" onClick={() => passo(-1)}>
            <ChevronLeft className="size-4" />
          </Button>
          <Button variant="outline" size="sm" onClick={irHoje}>
            Hoje
          </Button>
          <Button variant="outline" size="icon" onClick={() => passo(1)}>
            <ChevronRight className="size-4" />
          </Button>
        </div>

        {/* Etiqueta */}
        <div className="leading-none">
          <div className="font-mono text-[9px] tracking-[2px] text-muted-foreground">
            {labelTopoTitulo}
          </div>
          <div className="font-display mt-1 text-[20px] uppercase tracking-wide text-[var(--eq-green)]">
            {labelTopo}
          </div>
        </div>

        {/* Filtro Equipa / por atleta */}
        <Select
          value={atleta}
          onValueChange={(v) => navega({ atleta: v ?? "equipa" })}
        >
          <SelectTrigger className="w-52">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="equipa">Equipa (todos)</SelectItem>
            {atletas.map((a) => (
              <SelectItem key={a.id} value={a.id}>
                {a.nome}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* Ações por vista */}
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {(vista === "semana" || vista === "dia") && (
            <>
              <button
                onClick={() => abrirCopiar("semana")}
                className={botaoAcao}
              >
                <Copy className="size-3.5" strokeWidth={1.8} /> copiar semana
              </button>
              <button
                onClick={() => {
                  setSemanasSel([]);
                  setSubstituirAno(false);
                  setAnoDialog(true);
                }}
                className={botaoAcao}
              >
                <CalendarRange className="size-3.5" strokeWidth={1.8} /> planear /
                limpar
              </button>
              <button
                onClick={() => setTemplatesDialog(true)}
                className={botaoAcao}
              >
                <Files className="size-3.5" strokeWidth={1.8} /> templates
              </button>
            </>
          )}
          {vista === "mes" && (
            <button onClick={() => abrirCopiar("mes")} className={botaoAcao}>
              <Copy className="size-3.5" strokeWidth={1.8} /> copiar mês para…
            </button>
          )}
        </div>
      </div>

      {/* Legenda de períodos / competições (vistas Ano e Mês) */}
      {(vista === "ano" || vista === "mes") &&
        (periodos.length > 0 || competicoes.length > 0) && (
          <div className="mb-3 flex flex-wrap items-center gap-3">
            {periodos.map((p) => (
              <span key={p.id} className="flex items-center gap-1.5 text-xs">
                <span
                  className="size-3 rounded-full"
                  style={{ backgroundColor: p.cor ?? "#006633" }}
                />
                {p.nome}
              </span>
            ))}
            {competicoes.length > 0 && (
              <span className="flex items-center gap-1.5 text-xs text-gold">
                <Medal className="size-3.5" />
                Competição
              </span>
            )}
          </div>
        )}

      {/* ---------------- VISTA SEMANA ---------------- */}
      {vista === "semana" && (
        <div className="overflow-x-auto pb-2">
          <div className="grid min-w-[920px] grid-cols-7 gap-2.5">
            {DIAS_CURTOS.map((dia, i) => {
              const d = adicionarDias(inicio, i);
              const doDia = porDia.get(d) ?? [];
              const eHoje = d === hoje;
              const selecionado = i === diaSel;
              return (
                <div
                  key={i}
                  className={cn(
                    "flex flex-col gap-2 rounded-[10px] p-1.5 transition-colors",
                    selecionado && "bg-secondary",
                  )}
                >
                  <button
                    onClick={() => setDiaSel(i)}
                    onDoubleClick={() => abrirDiaVista(d)}
                    className="flex items-baseline justify-between border-b border-line px-1 pb-2 text-left"
                    title={`${formatarData(d)} — duplo clique para ver o dia`}
                  >
                    <span
                      className={cn(
                        "font-black-eq text-[11px] tracking-wide",
                        eHoje ? "text-neon" : "text-muted-foreground",
                      )}
                    >
                      {dia.toUpperCase()}
                    </span>
                    <span
                      className={cn(
                        "font-display text-[15px] leading-none",
                        eHoje ? "text-neon" : "text-foreground",
                      )}
                    >
                      {fromDateStr(d).getUTCDate()}
                    </span>
                  </button>

                  {compsDoDia(d).map((c) => (
                    <CartaoComp key={c.id} c={c} />
                  ))}

                  {doDia.map((s) => (
                    <CartaoSessao key={s.id} s={s} />
                  ))}

                  <button
                    onClick={() => (selecionado ? abrirNovo() : setDiaSel(i))}
                    className="flex items-center justify-center gap-1 rounded-[9px] border border-dashed border-line py-2 font-mono text-[10px] tracking-wide text-muted-foreground transition-colors hover:border-neon hover:text-foreground"
                  >
                    <Plus className="size-3.5" strokeWidth={1.8} /> sessão
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ---------------- VISTA DIA ---------------- */}
      {vista === "dia" && (
        <div className="mx-auto max-w-[640px]">
          <div className="mb-3 flex items-center justify-between">
            <div className="font-black-eq text-[12px] tracking-wide text-muted-foreground">
              {DIAS_CURTOS[diaSemanaIndex(ref)].toUpperCase()} ·{" "}
              {formatarData(ref)}
            </div>
            <button
              onClick={() => abrirSemanaVista(ref)}
              className="font-mono text-[10px] tracking-wide text-muted-foreground underline transition-colors hover:text-foreground"
            >
              ver semana
            </button>
          </div>
          <div className="flex flex-col gap-2.5">
            {compsDoDia(ref).map((c) => (
              <CartaoComp key={c.id} c={c} />
            ))}
            {gruposDoDia.length === 0 && (
              <p className="rounded-[10px] border border-dashed border-line p-6 text-center font-mono text-[11px] tracking-wide text-muted-foreground">
                Sem grupos neste dia.
              </p>
            )}
            {gruposDoDia.map((s) => (
              <CartaoSessao key={s.id} s={s} />
            ))}
            <button
              onClick={abrirNovo}
              className="flex items-center justify-center gap-1 rounded-[9px] border border-dashed border-line py-3 font-mono text-[10px] tracking-wide text-muted-foreground transition-colors hover:border-neon hover:text-foreground"
            >
              <Plus className="size-3.5" strokeWidth={1.8} /> adicionar grupo
            </button>
          </div>
        </div>
      )}

      {/* ---------------- VISTA MÊS ---------------- */}
      {vista === "mes" && (
        <VistaMes
          ano={ano}
          mesNum={mesNum}
          hoje={hoje}
          porDia={porDia}
          periodos={periodos}
          competicoes={competicoes}
          eventos={eventos}
          atleta={atleta}
          abrirDia={abrirDiaVista}
          abrirSemana={abrirSemanaVista}
          abrirComp={abrirComp}
        />
      )}

      {/* ---------------- VISTA ANO ---------------- */}
      {vista === "ano" && (
        <VistaAno
          ano={ano}
          hoje={hoje}
          porDia={porDia}
          periodos={periodos}
          competicoes={competicoes}
          eventos={eventos}
          atleta={atleta}
          abrirDia={abrirDiaVista}
          abrirMes={(m) => navega({ vista: "mes", ref: `${ano}-${pad2(m)}-01` })}
        />
      )}

      {/* Dialog do grupo */}
      <Dialog open={dialog} onOpenChange={setDialog}>
        <DialogContent className="max-h-[90svh] max-w-3xl overflow-y-auto sm:max-w-5xl">
          <DialogHeader>
            <DialogTitle>
              {modoTemplate
                ? "Novo template"
                : aEditar
                  ? "Editar grupo de treino"
                  : "Novo grupo de treino"}
            </DialogTitle>
            <DialogDescription>
              {modoTemplate
                ? "Treino-tipo reutilizável — aplica-o depois a qualquer dia."
                : `${formatarData(fData)} — escolhe atletas e monta o treino.`}
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="g-nome">Nome do grupo</Label>
                <Input
                  id="g-nome"
                  value={fNome}
                  onChange={(e) => setFNome(e.target.value)}
                  placeholder="ex.: Juvenis 1ª Div tarde"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="g-hora">Hora</Label>
                <Input
                  id="g-hora"
                  value={fHora}
                  onChange={(e) => setFHora(e.target.value)}
                  placeholder="ex.: 18:30"
                />
              </div>
            </div>

            {/* Atletas */}
            <div className="grid gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <Label>Atletas ({fAtletas.length})</Label>
                <Select
                  items={[
                    { value: "TODOS", label: "Todos os escalões" },
                    ...Object.keys(ESCALAO_LABEL).map((e) => ({
                      value: e,
                      label: ESCALAO_LABEL[e],
                    })),
                  ]}
                  value={fEscalao}
                  onValueChange={(v) => setFEscalao(v ?? "TODOS")}
                >
                  <SelectTrigger size="sm" className="h-7 w-auto min-w-[9rem]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="TODOS">Todos os escalões</SelectItem>
                    {Object.keys(ESCALAO_LABEL).map((e) => (
                      <SelectItem key={e} value={e}>
                        {ESCALAO_LABEL[e]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {(() => {
                  const visiveis = atletas.filter(
                    (a) => fEscalao === "TODOS" || a.escalao === fEscalao,
                  );
                  const ids = visiveis.map((a) => a.id);
                  const todosSel =
                    ids.length > 0 && ids.every((id) => fAtletas.includes(id));
                  return (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="ml-auto"
                      onClick={() =>
                        aplicarSelecao(
                          todosSel
                            ? fAtletas.filter((id) => !ids.includes(id))
                            : [...new Set([...fAtletas, ...ids])],
                        )
                      }
                    >
                      {todosSel ? "Limpar" : "Selecionar todos"}
                      {fEscalao !== "TODOS" ? " do escalão" : ""}
                    </Button>
                  );
                })()}
              </div>
              <div className="max-h-40 overflow-y-auto rounded-md border p-1">
                {atletas
                  .filter(
                    (a) => fEscalao === "TODOS" || a.escalao === fEscalao,
                  )
                  .map((a) => (
                    <label
                      key={a.id}
                      className="flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-sm hover:bg-accent"
                    >
                      <input
                        type="checkbox"
                        checked={fAtletas.includes(a.id)}
                        onChange={() => toggleAtleta(a.id)}
                        className="size-4 accent-sporting-green"
                      />
                      <span className="flex-1">{a.nome}</span>
                      <span className="text-xs text-muted-foreground">
                        {ESCALAO_LABEL[a.escalao]} · {DIVISAO_LABEL[a.divisao]}
                      </span>
                    </label>
                  ))}
                {atletas.filter(
                  (a) => fEscalao === "TODOS" || a.escalao === fEscalao,
                ).length === 0 && (
                  <p className="px-2 py-3 text-center text-sm text-muted-foreground">
                    Sem atletas neste escalão.
                  </p>
                )}
              </div>
            </div>

            {/* Grupos de treino */}
            <div className="grid gap-2">
              <Label>Grupos de treino</Label>
              <p className="text-xs text-muted-foreground">
                Cada ginasta pertence a um grupo; cada grupo tem o seu treino
                completo. Por defeito todos no mesmo grupo.
              </p>
              {!cat && (
                <p className="text-xs text-muted-foreground">
                  A carregar catálogos…
                </p>
              )}
              <GruposEditor
                atletas={fAtletas
                  .map((id) => atletas.find((a) => a.id === id))
                  .filter((a): a is AtletaOpt => !!a)
                  .map((a) => ({ id: a.id, nome: a.nome }))}
                saltos={cat?.saltos ?? []}
                passagensCatalogo={cat?.passagens ?? []}
                medicoes={cat?.medicoes ?? []}
                exercicios={cat?.exercicios ?? []}
                blocos={cat?.blocos ?? []}
                grupos={fGrupos}
                onChange={setFGrupos}
              />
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

      {/* Dialog copiar dia/semana/mês */}
      <Dialog
        open={copiaModo !== null}
        onOpenChange={(o) => !o && setCopiaModo(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {copiaModo === "dia"
                ? "Copiar dia"
                : copiaModo === "semana"
                  ? "Copiar semana"
                  : "Copiar mês"}
            </DialogTitle>
            <DialogDescription>
              {copiaModo === "dia"
                ? `Copia os grupos de ${formatarData(dataSel)} para outro dia.`
                : copiaModo === "semana"
                  ? `Copia a semana de ${formatarData(inicio)} para outra.`
                  : `Copia ${MESES[mesNum - 1]} ${ano} para outro mês (alinhado por dia da semana).`}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-2">
            <Label>
              {copiaModo === "dia"
                ? "Dia de destino"
                : copiaModo === "semana"
                  ? "Semana de destino"
                  : "Mês de destino"}
            </Label>
            {copiaModo === "semana" ? (
              <Select
                items={Array.from({ length: 26 }, (_, k) => {
                  const m = adicionarDias(inicio, (k - 2) * 7);
                  return { value: m, label: `Semana de ${formatarData(m)}` };
                })}
                value={copiaDestino}
                onValueChange={(v) => setCopiaDestino(v ?? "")}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Escolher semana..." />
                </SelectTrigger>
                <SelectContent>
                  {Array.from({ length: 26 }, (_, k) => {
                    const m = adicionarDias(inicio, (k - 2) * 7);
                    return (
                      <SelectItem key={m} value={m}>
                        Semana de {formatarData(m)}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            ) : (
              <Input
                type={copiaModo === "mes" ? "month" : "date"}
                value={copiaDestino}
                onChange={(e) => setCopiaDestino(e.target.value)}
              />
            )}
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setCopiaModo(null)}
              disabled={pending}
            >
              Cancelar
            </Button>
            <Button onClick={confirmarCopia} disabled={pending || !copiaDestino}>
              {pending ? "A copiar..." : "Copiar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog copiar treino para dias */}
      <Dialog
        open={copiaTreino !== null}
        onOpenChange={(o) => !o && setCopiaTreino(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Copiar treino para dias</DialogTitle>
            <DialogDescription>
              {copiaTreino?.nomeSessao || "Treino"}
              {copiaTreino?.horaInicio ? ` · ${copiaTreino.horaInicio}` : ""} —
              escolhe os dias da semana e o âmbito. É somado (não apaga o que já
              existe).
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="grid gap-2">
              <Label>Dias da semana</Label>
              <div className="flex flex-wrap gap-1.5">
                {DIAS_CURTOS.map((nome, i) => {
                  const on = ctDias.includes(i);
                  return (
                    <button
                      key={i}
                      type="button"
                      onClick={() =>
                        setCtDias((p) =>
                          p.includes(i) ? p.filter((x) => x !== i) : [...p, i],
                        )
                      }
                      className={cn(
                        "rounded-md border px-3 py-1.5 text-sm",
                        on
                          ? "border-sporting-green bg-sporting-green text-white"
                          : "border-line hover:bg-accent",
                      )}
                    >
                      {nome}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="grid gap-2">
              <Label>Âmbito</Label>
              <Select
                items={[
                  { value: "semana", label: "Esta semana" },
                  { value: "mes", label: "Este mês" },
                  { value: "ano", label: "Este ano" },
                ]}
                value={ctScope}
                onValueChange={(v) =>
                  setCtScope((v as "semana" | "mes" | "ano") ?? "mes")
                }
              >
                <SelectTrigger className="w-48">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="semana">Esta semana</SelectItem>
                  <SelectItem value="mes">Este mês</SelectItem>
                  <SelectItem value="ano">Este ano</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCopiaTreino(null)}>
              Cancelar
            </Button>
            <Button
              onClick={confirmarCopiarTreino}
              disabled={pending || ctDias.length === 0}
            >
              {pending ? "A copiar..." : "Copiar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog planear ano */}
      <Dialog open={anoDialog} onOpenChange={setAnoDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Planear / limpar</DialogTitle>
            <DialogDescription>
              Escolhe as semanas (ou meses/ano) e: <strong>Planear</strong> copia
              os grupos da semana atual ({formatarData(inicio)}) para elas, ou{" "}
              <strong>Limpar</strong> apaga os treinos dessas semanas.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="flex items-center gap-2">
              <Label htmlFor="ano-alvo">Ano</Label>
              <Input
                id="ano-alvo"
                type="number"
                className="w-28"
                value={anoAlvo}
                onChange={(e) => setAnoAlvo(Number(e.target.value))}
              />
            </div>
            <div>
              <div className="mb-2 flex items-center justify-between">
                <Label>Semanas (clica no mês para marcar todas)</Label>
                <div className="flex gap-2 text-xs">
                  <button
                    type="button"
                    className="text-sporting-green underline"
                    onClick={() =>
                      setSemanasSel(
                        semanasDoAno.flatMap((g) =>
                          g.semanas.map((s) => s.monday),
                        ),
                      )
                    }
                  >
                    Todas
                  </button>
                  <button
                    type="button"
                    className="text-muted-foreground underline"
                    onClick={() => setSemanasSel([])}
                  >
                    Limpar
                  </button>
                </div>
              </div>
              <div className="max-h-72 space-y-2 overflow-y-auto rounded-md border p-2">
                {semanasDoAno.map((g) => {
                  const mondays = g.semanas.map((s) => s.monday);
                  const todasOn = mondays.every((d) => semanasSel.includes(d));
                  return (
                    <div key={g.mes}>
                      <button
                        type="button"
                        onClick={() => toggleMes(mondays)}
                        className="mb-1 flex items-center gap-2 text-sm font-medium hover:text-sporting-green"
                      >
                        <span
                          className={cn(
                            "size-3 rounded-sm border",
                            todasOn && "border-sporting-green bg-sporting-green",
                          )}
                        />
                        {MESES[g.mes - 1]}
                      </button>
                      <div className="ml-5 flex flex-wrap gap-1">
                        {g.semanas.map((s) => {
                          const on = semanasSel.includes(s.monday);
                          return (
                            <button
                              key={s.monday}
                              type="button"
                              onClick={() => toggleSemana(s.monday)}
                              className={cn(
                                "rounded border px-2 py-1 text-xs tabular-nums",
                                on
                                  ? "border-sporting-green bg-sporting-green text-white"
                                  : "hover:bg-accent",
                              )}
                            >
                              {s.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                {semanasSel.length} semana(s) selecionada(s)
              </p>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={substituirAno}
                onChange={(e) => setSubstituirAno(e.target.checked)}
                className="size-4 accent-sporting-green"
              />
              Substituir semanas que já tenham grupos (senão, são saltadas)
            </label>
          </div>
          <DialogFooter className="sm:justify-between">
            <Button
              variant="ghost"
              onClick={confirmarLimpar}
              disabled={pending || semanasSel.length === 0}
              className="text-destructive hover:text-destructive"
            >
              <Trash2 className="size-4" /> Limpar selecionadas
            </Button>
            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => setAnoDialog(false)}
                disabled={pending}
              >
                Cancelar
              </Button>
              <Button
                onClick={confirmarPlanoAno}
                disabled={pending || semanasSel.length === 0}
              >
                {pending ? "A aplicar..." : "Planear"}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog templates */}
      <Dialog open={templatesDialog} onOpenChange={setTemplatesDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Templates de sessão</DialogTitle>
            <DialogDescription>
              Aplica um template a {formatarData(dataSel)}, ou cria um novo.
            </DialogDescription>
          </DialogHeader>
          <Button
            variant="outline"
            className="w-full"
            onClick={abrirNovoTemplate}
          >
            <Plus className="size-4" /> Criar template
          </Button>
          {templates.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Sem templates guardados.
            </p>
          ) : (
            <div className="space-y-2">
              {templates.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center gap-2 rounded-md border p-2"
                >
                  <span className="flex-1 text-sm font-medium">{t.nome}</span>
                  <Button
                    size="sm"
                    onClick={() => aplicar(t.id)}
                    disabled={pending}
                  >
                    Aplicar a este dia
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-8"
                    onClick={() => removerTemplate(t.id)}
                    aria-label="Eliminar template"
                  >
                    <Trash2 className="size-4 text-destructive" />
                  </Button>
                </div>
              ))}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setTemplatesDialog(false)}>
              Fechar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Planear (horário semanal-base + âmbito) */}
      <Dialog open={horarioDialog} onOpenChange={setHorarioDialog}>
        <DialogContent className="max-h-[90svh] max-w-3xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {vista === "ano"
                ? "Planear ano"
                : vista === "mes"
                  ? "Planear mês"
                  : "Planear semana"}
            </DialogTitle>
            <DialogDescription>
              Define os treinos de cada dia no horário semanal-base e depois
              escolhe a que período aplicar.
            </DialogDescription>
          </DialogHeader>

          <div className="mb-1 font-black-eq text-[12px] tracking-wide text-muted-foreground">
            HORÁRIO SEMANAL-BASE
          </div>
          <div className="grid gap-3">
            {DIAS_SEMANA.map((nomeDia, dia) => {
              const lista = recorrentesPorDia.get(dia) ?? [];
              return (
                <div
                  key={dia}
                  className="rounded-[9px] border border-line bg-card p-3"
                >
                  <div className="mb-2 flex items-center justify-between">
                    <span className="font-black-eq text-[12px] tracking-wide">
                      {nomeDia.toUpperCase()}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => abrirNovoRec(dia)}
                    >
                      <Plus className="size-4" />
                      Treino
                    </Button>
                  </div>

                  {lista.length === 0 ? (
                    <p className="font-mono text-[10px] tracking-wide text-muted-foreground">
                      Sem treinos neste dia.
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {lista.map((r) => (
                        <div
                          key={r.id}
                          className="flex items-center gap-2 rounded-md border border-line bg-secondary/40 px-2.5 py-1.5"
                        >
                          <span className="font-display text-[14px] text-[var(--eq-green)]">
                            {r.horaInicio ?? "—"}
                          </span>
                          <span className="text-sm font-medium">{r.nome}</span>
                          <span className="flex items-center gap-1 font-mono text-[9px] tracking-wide text-muted-foreground">
                            <Users className="size-3" strokeWidth={1.8} />
                            {r.atletasIds.length}
                          </span>
                          {r.templateNome && (
                            <Badge variant="outline" className="text-[10px]">
                              {r.templateNome}
                            </Badge>
                          )}
                          <div className="ml-auto flex items-center gap-0.5">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="size-8"
                              onClick={() => abrirEdicaoRec(r)}
                              aria-label="Editar"
                            >
                              <Pencil className="size-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="size-8"
                              onClick={() => eliminarRec(r)}
                              aria-label="Eliminar"
                            >
                              <Trash2 className="size-4 text-destructive" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Âmbito da aplicação */}
          <div className="mt-2 rounded-[9px] border border-line bg-secondary/30 p-3">
            <div className="mb-2 font-black-eq text-[12px] tracking-wide text-muted-foreground">
              APLICAR A
            </div>

            {vista === "semana" || vista === "dia" ? (
              <p className="font-mono text-[11px] tracking-wide text-muted-foreground">
                Semana de {formatarData(segundaDaSemana(ref))}.
              </p>
            ) : (
              <>
                <div className="mb-3 flex flex-wrap gap-2">
                  <label className="flex cursor-pointer items-center gap-2 text-sm">
                    <input
                      type="radio"
                      name="ambito"
                      checked={ambito === "todo"}
                      onChange={() => setAmbito("todo")}
                      className="size-4 accent-sporting-green"
                    />
                    {vista === "ano" ? "Ano todo" : "Mês todo"}
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 text-sm">
                    <input
                      type="radio"
                      name="ambito"
                      checked={ambito === "parcial"}
                      onChange={() => setAmbito("parcial")}
                      className="size-4 accent-sporting-green"
                    />
                    {vista === "ano" ? "Escolher meses" : "Escolher semanas"}
                  </label>
                </div>

                {ambito === "parcial" && vista === "ano" && (
                  <div className="flex flex-wrap gap-1.5">
                    {MESES.map((nomeMes, idx) => {
                      const m = idx + 1;
                      const on = mesesSel.includes(m);
                      return (
                        <button
                          key={m}
                          type="button"
                          onClick={() => toggleMesAplicar(m)}
                          className={cn(
                            "rounded border px-2.5 py-1 text-xs",
                            on
                              ? "border-sporting-green bg-sporting-green text-white"
                              : "border-line hover:bg-accent",
                          )}
                        >
                          {nomeMes.slice(0, 3)}
                        </button>
                      );
                    })}
                  </div>
                )}

                {ambito === "parcial" && vista === "mes" && (
                  <div className="flex flex-wrap gap-1.5">
                    {semanasDoMes.map((s) => {
                      const on = semanasMesSel.includes(s.monday);
                      return (
                        <button
                          key={s.monday}
                          type="button"
                          onClick={() => toggleSemanaMes(s.monday)}
                          className={cn(
                            "rounded border px-2.5 py-1 text-xs tabular-nums",
                            on
                              ? "border-sporting-green bg-sporting-green text-white"
                              : "border-line hover:bg-accent",
                          )}
                        >
                          {s.label}
                        </button>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </div>

          <DialogFooter className="sm:justify-between">
            <Button
              variant="ghost"
              onClick={limparHorario}
              disabled={pending}
              className="text-destructive hover:text-destructive"
            >
              <Trash2 className="size-4" /> Limpar período
            </Button>
            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => setHorarioDialog(false)}
                disabled={pending}
              >
                Fechar
              </Button>
              <Button onClick={aplicarHorario} disabled={pending}>
                {pending ? "A aplicar..." : "Aplicar"}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Períodos */}
      <Dialog open={periodosDialog} onOpenChange={setPeriodosDialog}>
        <DialogContent className="max-h-[90svh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Períodos</DialogTitle>
            <DialogDescription>
              Periodização — blocos de treino com datas e cor (aparecem nas
              vistas Ano e Mês).
            </DialogDescription>
          </DialogHeader>

          <div className="flex justify-end">
            <Button variant="outline" size="sm" onClick={abrirNovoPer}>
              <Plus className="size-4" />
              Novo período
            </Button>
          </div>

          {periodosTodos.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              Ainda não há períodos. Cria o primeiro (ex.: Preparatório,
              Competitivo).
            </p>
          ) : (
            <div className="space-y-2">
              {periodosTodos.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center gap-3 rounded-lg border border-line bg-card p-3"
                >
                  <span
                    className="h-10 w-1.5 shrink-0 rounded-full"
                    style={{ backgroundColor: p.cor ?? "#006633" }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold">{p.nome}</div>
                    <div className="text-xs text-muted-foreground">
                      {formatarData(p.dataInicio)} — {formatarData(p.dataFim)}
                      {p.objetivo ? ` · ${p.objetivo}` : ""}
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => abrirEdicaoPer(p)}
                    aria-label="Editar"
                  >
                    <Pencil className="size-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => eliminarPer(p)}
                    aria-label="Eliminar"
                  >
                    <Trash2 className="size-4 text-destructive" />
                  </Button>
                </div>
              ))}
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setPeriodosDialog(false)}>
              Fechar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog formulário de período */}
      <Dialog open={perForm} onOpenChange={setPerForm}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {perEditar ? "Editar período" : "Novo período"}
            </DialogTitle>
            <DialogDescription>
              Ex.: Preparatório, Competitivo, Taper.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="per-nome">Nome</Label>
              <Input
                id="per-nome"
                value={pNome}
                onChange={(e) => setPNome(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="per-ini">Início</Label>
                <Input
                  id="per-ini"
                  type="date"
                  value={pInicio}
                  onChange={(e) => setPInicio(e.target.value)}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="per-fim">Fim</Label>
                <Input
                  id="per-fim"
                  type="date"
                  value={pFim}
                  onChange={(e) => setPFim(e.target.value)}
                />
              </div>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="per-obj">Objetivo (opcional)</Label>
              <Textarea
                id="per-obj"
                rows={2}
                value={pObjetivo}
                onChange={(e) => setPObjetivo(e.target.value)}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="per-cor">Cor</Label>
              <div className="flex items-center gap-2">
                <input
                  id="per-cor"
                  type="color"
                  value={pCor}
                  onChange={(e) => setPCor(e.target.value)}
                  className="h-9 w-12 cursor-pointer rounded border bg-transparent"
                />
                <Input
                  value={pCor}
                  onChange={(e) => setPCor(e.target.value)}
                  className="w-32 font-mono"
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setPerForm(false)}
              disabled={pending}
            >
              Cancelar
            </Button>
            <Button onClick={guardarPer} disabled={pending}>
              {pending ? "A guardar..." : "Guardar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog formulário de treino recorrente */}
      <Dialog open={recForm} onOpenChange={setRecForm}>
        <DialogContent className="max-h-[90svh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {recEditar ? "Editar treino do horário" : "Novo treino do horário"}
            </DialogTitle>
            <DialogDescription>
              {DIAS_SEMANA[rDia]} — define o grupo, hora, atletas e treino-tipo.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="r-nome">Nome do grupo</Label>
                <Input
                  id="r-nome"
                  value={rNome}
                  onChange={(e) => setRNome(e.target.value)}
                  placeholder="ex.: Juvenis 1ª Div tarde"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="grid gap-2">
                  <Label htmlFor="r-hora">Hora</Label>
                  <Input
                    id="r-hora"
                    value={rHora}
                    onChange={(e) => setRHora(e.target.value)}
                    placeholder="ex.: 18:30"
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="r-duracao">Duração (min)</Label>
                  <Input
                    id="r-duracao"
                    type="number"
                    min={0}
                    max={600}
                    value={rDuracao}
                    onChange={(e) => setRDuracao(e.target.value)}
                    placeholder="ex.: 120"
                  />
                </div>
              </div>
            </div>

            <div className="grid gap-2">
              <Label>Dia da semana</Label>
              <Select
                items={DIAS_SEMANA.map((nome, i) => ({
                  value: String(i),
                  label: nome,
                }))}
                value={String(rDia)}
                onValueChange={(v) => setRDia(Number(v))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {DIAS_SEMANA.map((nomeDia, dia) => (
                    <SelectItem key={dia} value={String(dia)}>
                      {nomeDia}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-2">
              <Label>Atletas ({rAtletas.length})</Label>
              <div className="max-h-40 overflow-y-auto rounded-md border p-1">
                {atletas.map((a) => (
                  <label
                    key={a.id}
                    className="flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-sm hover:bg-accent"
                  >
                    <input
                      type="checkbox"
                      checked={rAtletas.includes(a.id)}
                      onChange={() => toggleAtletaRec(a.id)}
                      className="size-4 accent-sporting-green"
                    />
                    <span className="flex-1">{a.nome}</span>
                    <span className="text-xs text-muted-foreground">
                      {ESCALAO_LABEL[a.escalao]} · {DIVISAO_LABEL[a.divisao]}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            <div className="grid gap-2">
              <Label>Treino-tipo (opcional)</Label>
              <Select
                value={rTemplateId ?? "NENHUM"}
                onValueChange={(v) =>
                  setRTemplateId(v === "NENHUM" ? null : v)
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="—" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="NENHUM">—</SelectItem>
                  {templates.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setRecForm(false)}
              disabled={pending}
            >
              Cancelar
            </Button>
            <Button onClick={guardarRec} disabled={pending}>
              {pending ? "A guardar..." : "Guardar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ---------------- Vista MÊS (portada do calendário) ----------------
function VistaMes({
  ano,
  mesNum,
  hoje,
  porDia,
  periodos,
  competicoes,
  eventos,
  atleta,
  abrirDia,
  abrirSemana,
  abrirComp,
}: {
  ano: number;
  mesNum: number;
  hoje: string;
  porDia: Map<string, SessaoDto[]>;
  periodos: PeriodoLite[];
  competicoes: CompLite[];
  eventos: EventoLite[];
  atleta: string;
  abrirDia: (d: string) => void;
  abrirSemana: (d: string) => void;
  abrirComp: (id: string) => void;
}) {
  const corDoDia = (dia: string) =>
    periodos.find((p) => dia >= p.dataInicio && dia <= p.dataFim)?.cor ?? null;
  const compsDoDia = (dia: string) =>
    competicoes.filter((c) => dia >= c.dataInicio && dia <= c.dataFim);
  const eventosDoDia = (dia: string) =>
    eventos.filter(
      (e) =>
        dia >= e.dataInicio &&
        dia <= e.dataFim &&
        (atleta === "equipa" || e.atletaId === null || e.atletaId === atleta),
    );

  const primeiro = `${ano}-${pad2(mesNum)}-01`;
  const gridStart = segundaDaSemana(primeiro);
  let dias = Array.from({ length: 42 }, (_, i) => adicionarDias(gridStart, i));
  if (dias.slice(35).every((d) => Number(d.slice(5, 7)) !== mesNum)) {
    dias = dias.slice(0, 35);
  }

  return (
    <div className="overflow-hidden rounded-[12px] border border-line">
      <div className="grid grid-cols-7 border-b border-line bg-secondary text-center font-mono text-[9px] tracking-[1.5px] text-muted-foreground">
        {DIAS_CURTOS.map((d) => (
          <div key={d} className="py-2">
            {d.toUpperCase()}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {dias.map((dia) => {
          const inMonth = Number(dia.slice(5, 7)) === mesNum;
          const grupos = porDia.get(dia) ?? [];
          const eHoje = dia === hoje;
          const cor = corDoDia(dia);
          const comps = compsDoDia(dia);
          return (
            <button
              key={dia}
              onClick={() => abrirDia(dia)}
              style={cor ? { borderTop: `3px solid ${cor}` } : undefined}
              className={cn(
                "group min-h-24 border-b border-r border-line p-1 text-left align-top transition-colors hover:bg-accent",
                !inMonth && "bg-secondary/40 text-muted-foreground",
              )}
            >
              <div className="mb-1 flex items-center justify-between">
                <span
                  className={cn(
                    "inline-flex size-6 items-center justify-center rounded-full text-xs",
                    eHoje && "bg-neon font-semibold text-[#06120c]",
                  )}
                >
                  {Number(dia.slice(8, 10))}
                </span>
                {inMonth && (
                  <span
                    role="link"
                    tabIndex={0}
                    onClick={(ev) => {
                      ev.stopPropagation();
                      abrirSemana(dia);
                    }}
                    onKeyDown={(ev) => {
                      if (ev.key === "Enter" || ev.key === " ") {
                        ev.preventDefault();
                        ev.stopPropagation();
                        abrirSemana(dia);
                      }
                    }}
                    title="Ver semana"
                    className="cursor-pointer font-mono text-[8px] tracking-wide text-muted-foreground opacity-0 transition-opacity hover:text-foreground group-hover:opacity-100"
                  >
                    sem
                  </span>
                )}
              </div>
              <div className="space-y-0.5">
                {grupos.slice(0, 3).map((g) => (
                  <div
                    key={g.id}
                    className="truncate rounded bg-neon/10 px-1 py-0.5 text-[11px] text-[var(--eq-green)]"
                    title={g.nomeSessao}
                  >
                    {g.horaInicio ? `${g.horaInicio} ` : ""}
                    {g.nomeSessao}
                  </div>
                ))}
                {grupos.length > 3 && (
                  <div className="px-1 text-[10px] text-muted-foreground">
                    +{grupos.length - 3} mais
                  </div>
                )}
                {comps.map((c) => (
                  <div
                    key={c.id}
                    role="link"
                    tabIndex={0}
                    onClick={(ev) => {
                      ev.stopPropagation();
                      abrirComp(c.id);
                    }}
                    onKeyDown={(ev) => {
                      if (ev.key === "Enter" || ev.key === " ") {
                        ev.preventDefault();
                        ev.stopPropagation();
                        abrirComp(c.id);
                      }
                    }}
                    className="flex cursor-pointer items-center gap-1 truncate rounded border border-gold/50 bg-gold/15 px-1 py-0.5 text-[11px] font-medium text-gold hover:bg-gold/25"
                    title={`Competição: ${c.nome}${c.local ? ` — ${c.local}` : ""}`}
                  >
                    <Medal className="size-3 shrink-0" />
                    <span className="truncate">{c.nome}</span>
                  </div>
                ))}
                {eventosDoDia(dia).map((e) => (
                  <div
                    key={e.id}
                    className="truncate rounded bg-violet-500/15 px-1 py-0.5 text-[11px] font-medium text-violet-400"
                    title={e.titulo}
                  >
                    {e.titulo}
                  </div>
                ))}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ---------------- Vista ANO (portada do calendário) ----------------
function VistaAno({
  ano,
  hoje,
  porDia,
  periodos,
  competicoes,
  eventos,
  atleta,
  abrirDia,
  abrirMes,
}: {
  ano: number;
  hoje: string;
  porDia: Map<string, SessaoDto[]>;
  periodos: PeriodoLite[];
  competicoes: CompLite[];
  eventos: EventoLite[];
  atleta: string;
  abrirDia: (d: string) => void;
  abrirMes: (m: number) => void;
}) {
  const corDoDia = (dia: string) =>
    periodos.find((p) => dia >= p.dataInicio && dia <= p.dataFim)?.cor ?? null;
  const temCompDoDia = (dia: string) =>
    competicoes.some((c) => dia >= c.dataInicio && dia <= c.dataFim);
  const compsNomes = (dia: string) =>
    competicoes
      .filter((c) => dia >= c.dataInicio && dia <= c.dataFim)
      .map((c) => c.nome)
      .join(", ");
  const temEventoDoDia = (dia: string) =>
    eventos.some(
      (e) =>
        dia >= e.dataInicio &&
        dia <= e.dataFim &&
        (atleta === "equipa" || e.atletaId === null || e.atletaId === atleta),
    );

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {Array.from({ length: 12 }, (_, idx) => {
        const m = idx + 1;
        const primeiro = `${ano}-${pad2(m)}-01`;
        const gridStart = segundaDaSemana(primeiro);
        const dias = Array.from({ length: 42 }, (_, i) =>
          adicionarDias(gridStart, i),
        );
        return (
          <div key={m} className="rounded-[12px] border border-line p-2">
            <button
              onClick={() => abrirMes(m)}
              className="font-display mb-1 w-full text-left text-sm uppercase tracking-wide text-foreground transition-colors hover:text-[var(--eq-green)]"
            >
              {MESES[idx]}
            </button>
            <div className="grid grid-cols-7 gap-0.5 text-center text-[10px] text-muted-foreground">
              {DIAS_CURTOS.map((d) => (
                <div key={d}>{d[0]}</div>
              ))}
              {dias.map((dia) => {
                const inMonth = Number(dia.slice(5, 7)) === m;
                if (!inMonth) return <div key={dia} />;
                const tem = (porDia.get(dia)?.length ?? 0) > 0;
                const eHoje = dia === hoje;
                const cor = corDoDia(dia);
                const temComp = temCompDoDia(dia);
                const temEvento = temEventoDoDia(dia);
                return (
                  <button
                    key={dia}
                    onClick={() => abrirDia(dia)}
                    style={cor ? { borderBottom: `2px solid ${cor}` } : undefined}
                    className={cn(
                      "flex aspect-square items-center justify-center rounded text-[10px] hover:bg-accent",
                      tem && "bg-neon/15 font-semibold text-[var(--eq-green)]",
                      temEvento && "bg-violet-500/20 font-semibold",
                      temComp && "bg-gold/30 font-semibold",
                      eHoje && "ring-1 ring-neon",
                    )}
                    title={
                      temComp
                        ? compsNomes(dia)
                        : tem
                          ? `${porDia.get(dia)!.length} grupo(s)`
                          : undefined
                    }
                  >
                    {Number(dia.slice(8, 10))}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
