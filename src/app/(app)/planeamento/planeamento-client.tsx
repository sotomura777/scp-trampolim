"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import {
  Plus,
  Pencil,
  Trash2,
  ChevronLeft,
  ChevronRight,
  X,
  Users,
  User,
  Copy,
  Save,
  Files,
  Play,
  CalendarRange,
} from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import { TIPO_PLANO_LABEL, ESCALAO_LABEL, DIVISAO_LABEL } from "@/lib/labels";
import {
  DIAS_SEMANA,
  DIAS_CURTOS,
  MESES,
  adicionarDias,
  segundaDaSemana,
  diaSemanaIndex,
  formatarData,
  hojeStr,
  fromDateStr,
} from "@/lib/semana";
import {
  criarSessao,
  atualizarSessao,
  eliminarSessao,
  copiarDia,
  copiarSemana,
  planearAno,
  guardarComoTemplate,
  aplicarTemplate,
  eliminarTemplate,
} from "./actions";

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
type SessaoDto = {
  id: string;
  data: string;
  nomeSessao: string;
  horaInicio: string | null;
  duracaoMin: number | null;
  atletasIds: string[];
  momentos: Momento[];
};
type AtletaOpt = { id: string; nome: string; escalao: string; divisao: string };
type PlanoOpt = { id: string; nome: string; tipo: string };
type RefOpt = { id: string; nome: string };

const TIPOS = Object.keys(TIPO_PLANO_LABEL);

function novoId() {
  return typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2);
}

export function PlaneamentoClient({
  inicio,
  diaInicial,
  sessoes,
  atletas,
  planos,
  series,
  passagens,
  templates,
}: {
  inicio: string;
  diaInicial?: number;
  sessoes: SessaoDto[];
  atletas: AtletaOpt[];
  planos: PlanoOpt[];
  series: RefOpt[];
  passagens: RefOpt[];
  templates: RefOpt[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const hoje = hojeStr();
  const idxHoje = diaSemanaIndex(hoje);
  const hojeNaSemana =
    fromDateStr(hoje) >= fromDateStr(inicio) &&
    fromDateStr(hoje) < fromDateStr(adicionarDias(inicio, 7));
  const [diaSel, setDiaSel] = useState(
    diaInicial ?? (hojeNaSemana ? idxHoje : 0),
  );

  const atletaNome = new Map(atletas.map((a) => [a.id, a.nome]));
  const refFonte = [
    ...series.map((s) => ({ kind: "serie" as const, id: s.id, nome: s.nome })),
    ...passagens.map((p) => ({
      kind: "passagem" as const,
      id: p.id,
      nome: p.nome,
    })),
  ];

  // --- Dialog grupo ---
  const [dialog, setDialog] = useState(false);
  const [aEditar, setAEditar] = useState<SessaoDto | null>(null);
  const [fData, setFData] = useState("");
  const [fNome, setFNome] = useState("");
  const [fHora, setFHora] = useState("");
  const [fAtletas, setFAtletas] = useState<string[]>([]);
  const [fMomentos, setFMomentos] = useState<Momento[]>([]);

  // Copiar / templates
  const [copiaModo, setCopiaModo] = useState<null | "dia" | "semana">(null);
  const [copiaDestino, setCopiaDestino] = useState("");
  const [templatesDialog, setTemplatesDialog] = useState(false);

  // Planear o ano
  const [anoDialog, setAnoDialog] = useState(false);
  const [anoAlvo, setAnoAlvo] = useState(Number(inicio.slice(0, 4)));
  const [semanasSel, setSemanasSel] = useState<string[]>([]);
  const [substituirAno, setSubstituirAno] = useState(false);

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

  function navegar(delta: number) {
    router.push(`/planeamento?semana=${adicionarDias(inicio, delta * 7)}`);
  }
  function irHoje() {
    router.push(`/planeamento?semana=${hoje}`);
  }

  const dataSel = adicionarDias(inicio, diaSel);
  const gruposDoDia = sessoes.filter((s) => s.data === dataSel);

  function abrirNovo() {
    setAEditar(null);
    setFData(dataSel);
    setFNome("");
    setFHora("");
    setFAtletas([]);
    setFMomentos([]);
    setDialog(true);
  }
  function abrirEdicao(s: SessaoDto) {
    setAEditar(s);
    setFData(s.data);
    setFNome(s.nomeSessao);
    setFHora(s.horaInicio ?? "");
    setFAtletas([...s.atletasIds]);
    setFMomentos(s.momentos.map((m) => ({ ...m })));
    setDialog(true);
  }

  function toggleAtleta(id: string) {
    setFAtletas((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  // --- Momentos ---
  function addMomento() {
    setFMomentos((prev) => [
      ...prev,
      { id: novoId(), tipo: "AQUECIMENTO", modo: "PARTILHADO", planoId: null },
    ]);
  }
  function setMomento(i: number, patch: Partial<Momento>) {
    setFMomentos((prev) =>
      prev.map((m, idx) => (idx === i ? { ...m, ...patch } : m)),
    );
  }
  function removeMomento(i: number) {
    setFMomentos((prev) => prev.filter((_, idx) => idx !== i));
  }
  function mudarModoMomento(i: number, v: string | null) {
    const novo = (v as Momento["modo"]) ?? "PARTILHADO";
    const m = fMomentos[i];
    if (novo === "PARTILHADO" && m.modo === "INDIVIDUAL") {
      const temDados = (m.porAtleta ?? []).some(
        (c) => c.planoId || (c.itens?.length ?? 0) > 0,
      );
      if (
        temDados &&
        !confirm(
          "Mudar para 'Para todos' apaga o que definiste por atleta. Continuar?",
        )
      )
        return;
    }
    setMomento(i, { modo: novo });
  }

  function conteudoAtleta(m: Momento, atletaId: string): AtletaConteudo {
    return (
      m.porAtleta?.find((c) => c.atletaId === atletaId) ?? {
        atletaId,
        planoId: null,
        planoNome: null,
        itens: [],
      }
    );
  }
  function setConteudoAtleta(
    i: number,
    atletaId: string,
    patch: Partial<AtletaConteudo>,
  ) {
    setFMomentos((prev) =>
      prev.map((m, idx) => {
        if (idx !== i) return m;
        const atual = conteudoAtleta(m, atletaId);
        const novo = { ...atual, ...patch };
        const outros = (m.porAtleta ?? []).filter(
          (c) => c.atletaId !== atletaId,
        );
        return { ...m, porAtleta: [...outros, novo] };
      }),
    );
  }
  function addItemAtleta(i: number, atletaId: string, valor: string) {
    const [kind, id] = valor.split(":");
    const ref = refFonte.find((r) => r.kind === kind && r.id === id);
    if (!ref) return;
    const atual = conteudoAtleta(fMomentos[i], atletaId);
    setConteudoAtleta(i, atletaId, {
      itens: [
        ...atual.itens,
        { kind: ref.kind, refId: ref.id, nome: ref.nome, vezes: 1 },
      ],
    });
  }
  function removeItemAtleta(i: number, atletaId: string, j: number) {
    const atual = conteudoAtleta(fMomentos[i], atletaId);
    setConteudoAtleta(i, atletaId, {
      itens: atual.itens.filter((_, idx) => idx !== j),
    });
  }

  function guardar() {
    const momentos = fMomentos.map((m) => {
      if (m.modo === "PARTILHADO") {
        return {
          id: m.id,
          tipo: m.tipo,
          modo: m.modo,
          planoId: m.planoId ?? null,
          planoNome: m.planoNome ?? null,
        };
      }
      const porAtleta = fAtletas.map((aid) => {
        const c = conteudoAtleta(m, aid);
        return {
          atletaId: aid,
          planoId: c.planoId ?? null,
          planoNome: c.planoNome ?? null,
          itens: c.itens,
        };
      });
      return { id: m.id, tipo: m.tipo, modo: m.modo, porAtleta };
    });

    const payload = {
      data: fData,
      nomeSessao: fNome,
      horaInicio: fHora.trim() || null,
      atletasIds: fAtletas,
      momentos,
    };
    startTransition(async () => {
      const res = aEditar
        ? await atualizarSessao(aEditar.id, payload)
        : await criarSessao(payload);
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
      const res = await eliminarSessao(s.id);
      if (res.ok) {
        toast.success("Grupo eliminado.");
        router.refresh();
      } else toast.error(res.error ?? "Erro.");
    });
  }

  function abrirCopiar(modo: "dia" | "semana") {
    setCopiaModo(modo);
    setCopiaDestino(
      modo === "dia" ? adicionarDias(dataSel, 7) : adicionarDias(inicio, 7),
    );
  }
  function confirmarCopia() {
    const exec = (force: boolean) =>
      copiaModo === "dia"
        ? copiarDia(dataSel, copiaDestino, force)
        : copiarSemana(inicio, segundaDaSemana(copiaDestino), force);
    startTransition(async () => {
      let res = await exec(false);
      if (!res.ok && res.conflito) {
        if (!confirm(`${res.error} Copiar mesmo assim (fica duplicado)?`)) return;
        res = await exec(true);
      }
      if (res.ok) {
        toast.success("Copiado.");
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
        setAnoDialog(false);
        router.refresh();
      } else toast.error(res.error ?? "Erro ao planear o ano.");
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

  const planosDoTipo = (tipo: string) => planos.filter((p) => p.tipo === tipo);

  return (
    <div>
      <Link
        href="/calendario"
        className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="size-4" /> Calendário
      </Link>
      <PageHeader
        title="Planeamento"
        description="Semana de treino — grupos e planos por dia"
      >
        <Button onClick={abrirNovo}>
          <Plus className="size-4" />
          Adicionar grupo
        </Button>
      </PageHeader>

      {/* Navegação da semana */}
      <div className="mb-4 flex items-center gap-2">
        <Button variant="outline" size="icon" onClick={() => navegar(-1)}>
          <ChevronLeft className="size-4" />
        </Button>
        <Button variant="outline" size="sm" onClick={irHoje}>
          Hoje
        </Button>
        <Button variant="outline" size="icon" onClick={() => navegar(1)}>
          <ChevronRight className="size-4" />
        </Button>
        <span className="ml-2 text-sm text-muted-foreground">
          Semana de {formatarData(inicio)} a {formatarData(adicionarDias(inicio, 6))}
        </span>
        <Button
          variant="outline"
          size="sm"
          className="ml-auto"
          onClick={() => abrirCopiar("semana")}
        >
          <Copy className="size-4" />
          Copiar semana
        </Button>
        <Button variant="outline" size="sm" onClick={() => setAnoDialog(true)}>
          <CalendarRange className="size-4" />
          Planear ano
        </Button>
      </div>

      {/* Tabs dos dias */}
      <div className="mb-4 grid grid-cols-7 gap-1">
        {DIAS_CURTOS.map((dia, i) => {
          const d = adicionarDias(inicio, i);
          const nGrupos = sessoes.filter((s) => s.data === d).length;
          const ativo = i === diaSel;
          const eHoje = d === hoje;
          return (
            <button
              key={i}
              onClick={() => setDiaSel(i)}
              className={cn(
                "flex flex-col items-center rounded-md border py-2 text-sm transition-colors",
                ativo
                  ? "border-sporting-green bg-sporting-green text-white"
                  : "hover:bg-accent",
              )}
            >
              <span className="text-xs opacity-80">{dia}</span>
              <span
                className={cn(
                  "text-base font-semibold",
                  eHoje && !ativo && "text-sporting-green",
                )}
              >
                {fromDateStr(d).getUTCDate()}
              </span>
              {nGrupos > 0 && (
                <span
                  className={cn(
                    "mt-0.5 text-[10px]",
                    ativo ? "text-white/90" : "text-muted-foreground",
                  )}
                >
                  {nGrupos} grupo{nGrupos > 1 ? "s" : ""}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Grupos do dia selecionado */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">
          {DIAS_SEMANA[diaSel]}, {formatarData(dataSel)}
        </h2>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setTemplatesDialog(true)}
          >
            <Files className="size-4" />
            Templates
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => abrirCopiar("dia")}
            disabled={gruposDoDia.length === 0}
          >
            <Copy className="size-4" />
            Copiar dia
          </Button>
        </div>
      </div>

      {gruposDoDia.length === 0 ? (
        <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
          Sem grupos de treino neste dia.{" "}
          <button className="text-sporting-green underline" onClick={abrirNovo}>
            Adicionar grupo
          </button>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {gruposDoDia.map((s) => (
            <div key={s.id} className="rounded-lg border bg-card">
              <div className="flex items-start justify-between gap-2 border-b p-3">
                <div>
                  <div className="font-semibold">
                    {s.nomeSessao}
                    {s.horaInicio ? (
                      <span className="ml-2 text-sm font-normal text-muted-foreground">
                        {s.horaInicio}
                      </span>
                    ) : null}
                  </div>
                  <div className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                    <Users className="size-3.5" />
                    {s.atletasIds.length} atleta
                    {s.atletasIds.length !== 1 ? "s" : ""}
                  </div>
                </div>
                <div className="flex gap-1">
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8"
                    onClick={() => router.push(`/sessao/${s.id}`)}
                  >
                    <Play className="size-4" />
                    Iniciar
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-8"
                    onClick={() => salvarTemplate(s)}
                    aria-label="Guardar como template"
                    title="Guardar como template"
                  >
                    <Save className="size-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-8"
                    onClick={() => abrirEdicao(s)}
                    aria-label="Editar"
                  >
                    <Pencil className="size-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-8"
                    onClick={() => eliminar(s)}
                    aria-label="Eliminar"
                  >
                    <Trash2 className="size-4 text-destructive" />
                  </Button>
                </div>
              </div>
              <div className="space-y-2 p-3">
                {s.momentos.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Sem momentos.</p>
                ) : (
                  s.momentos.map((m) => (
                    <div key={m.id} className="rounded-md border px-3 py-2 text-sm">
                      <div className="flex items-center gap-2">
                        <Badge variant="secondary" className="text-xs">
                          {TIPO_PLANO_LABEL[m.tipo] ?? m.tipo}
                        </Badge>
                        {m.modo === "INDIVIDUAL" ? (
                          <span className="flex items-center gap-1 text-xs text-sporting-green">
                            <User className="size-3" /> Individual
                          </span>
                        ) : (
                          <span className="flex items-center gap-1 text-xs text-muted-foreground">
                            <Users className="size-3" /> Todos
                          </span>
                        )}
                      </div>
                      {m.modo === "PARTILHADO" ? (
                        <div className="mt-1 text-muted-foreground">
                          {m.planoNome ?? "(sem plano escolhido)"}
                        </div>
                      ) : (
                        <ul className="mt-1 space-y-0.5 text-xs text-muted-foreground">
                          {(m.porAtleta ?? []).map((c) => (
                            <li key={c.atletaId}>
                              <span className="font-medium text-foreground">
                                {atletaNome.get(c.atletaId) ?? "—"}:
                              </span>{" "}
                              {c.planoNome
                                ? c.planoNome
                                : c.itens.length > 0
                                  ? c.itens
                                      .map((it) => `${it.nome} ×${it.vezes}`)
                                      .join(", ")
                                  : "(por definir)"}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Dialog do grupo */}
      <Dialog open={dialog} onOpenChange={setDialog}>
        <DialogContent className="max-h-[90svh] max-w-3xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {aEditar ? "Editar grupo de treino" : "Novo grupo de treino"}
            </DialogTitle>
            <DialogDescription>
              {formatarData(fData)} — escolhe atletas e monta os momentos.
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
              <Label>Atletas ({fAtletas.length})</Label>
              <div className="max-h-40 overflow-y-auto rounded-md border p-1">
                {atletas.map((a) => (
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
              </div>
            </div>

            {/* Momentos */}
            <div className="grid gap-2">
              <div className="flex items-center justify-between">
                <Label>Momentos do treino</Label>
                <Button variant="outline" size="sm" onClick={addMomento}>
                  <Plus className="size-4" />
                  Momento
                </Button>
              </div>

              {fMomentos.length === 0 && (
                <p className="rounded-md border border-dashed p-3 text-center text-sm text-muted-foreground">
                  Adiciona momentos (aquecimento, trampolim, prep...).
                </p>
              )}

              {fMomentos.map((m, i) => (
                <div key={m.id} className="rounded-md border p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Select
                      value={m.tipo}
                      onValueChange={(v) =>
                        setMomento(i, { tipo: v ?? "AQUECIMENTO" })
                      }
                    >
                      <SelectTrigger className="w-44">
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

                    <Select
                      value={m.modo}
                      onValueChange={(v) => mudarModoMomento(i, v)}
                    >
                      <SelectTrigger className="w-40">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="PARTILHADO">Para todos</SelectItem>
                        <SelectItem value="INDIVIDUAL">Individual</SelectItem>
                      </SelectContent>
                    </Select>

                    <Button
                      variant="ghost"
                      size="icon"
                      className="ml-auto size-8"
                      onClick={() => removeMomento(i)}
                      aria-label="Remover momento"
                    >
                      <X className="size-4 text-destructive" />
                    </Button>
                  </div>

                  {/* Conteúdo do momento */}
                  {m.modo === "PARTILHADO" ? (
                    <div className="mt-3">
                      <Select
                        value={m.planoId ?? ""}
                        onValueChange={(v) => {
                          const plano = planos.find((p) => p.id === v);
                          setMomento(i, {
                            planoId: v ?? null,
                            planoNome: plano?.nome ?? null,
                          });
                        }}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Escolher plano..." />
                        </SelectTrigger>
                        <SelectContent>
                          {planosDoTipo(m.tipo).map((p) => (
                            <SelectItem key={p.id} value={p.id}>
                              {p.nome}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {planosDoTipo(m.tipo).length === 0 && (
                        <p className="mt-1 text-xs text-muted-foreground">
                          Sem planos do tipo {TIPO_PLANO_LABEL[m.tipo]}. Cria em
                          Planos.
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="mt-3 space-y-2">
                      {fAtletas.length === 0 && (
                        <p className="text-xs text-muted-foreground">
                          Seleciona atletas acima para individualizar.
                        </p>
                      )}
                      {fAtletas.map((aid) => {
                        const c = conteudoAtleta(m, aid);
                        return (
                          <div
                            key={aid}
                            className="rounded border bg-muted/30 p-2"
                          >
                            <div className="mb-1 flex items-center gap-2">
                              <span className="text-sm font-medium">
                                {atletaNome.get(aid)}
                              </span>
                              <Select
                                value={c.planoId ?? "NENHUM"}
                                onValueChange={(v) => {
                                  const id = v === "NENHUM" ? null : v;
                                  const plano = planos.find((p) => p.id === id);
                                  setConteudoAtleta(i, aid, {
                                    planoId: id,
                                    planoNome: plano?.nome ?? null,
                                  });
                                }}
                              >
                                <SelectTrigger className="ml-auto h-7 w-48">
                                  <SelectValue placeholder="Plano (opcional)" />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="NENHUM">
                                    Sem plano completo
                                  </SelectItem>
                                  {planosDoTipo(m.tipo).map((p) => (
                                    <SelectItem key={p.id} value={p.id}>
                                      {p.nome}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>

                            {/* itens (passagens/séries) */}
                            <div className="flex flex-wrap items-center gap-1">
                              {c.itens.map((it, j) => (
                                <Badge
                                  key={j}
                                  variant="outline"
                                  className="gap-1 text-xs"
                                >
                                  {it.nome} ×{it.vezes}
                                  <button
                                    onClick={() => removeItemAtleta(i, aid, j)}
                                    aria-label="Remover"
                                  >
                                    <X className="size-3" />
                                  </button>
                                </Badge>
                              ))}
                              <Select
                                value=""
                                onValueChange={(v) =>
                                  v && addItemAtleta(i, aid, v)
                                }
                              >
                                <SelectTrigger className="h-7 w-44">
                                  <SelectValue placeholder="+ passagem/série" />
                                </SelectTrigger>
                                <SelectContent>
                                  {refFonte.map((r) => (
                                    <SelectItem
                                      key={`${r.kind}:${r.id}`}
                                      value={`${r.kind}:${r.id}`}
                                    >
                                      [{r.kind === "serie" ? "Série" : "Pass."}]{" "}
                                      {r.nome}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              ))}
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

      {/* Dialog copiar dia/semana */}
      <Dialog
        open={copiaModo !== null}
        onOpenChange={(o) => !o && setCopiaModo(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {copiaModo === "dia" ? "Copiar dia" : "Copiar semana"}
            </DialogTitle>
            <DialogDescription>
              {copiaModo === "dia"
                ? `Copia os grupos de ${formatarData(dataSel)} para outro dia.`
                : `Copia a semana de ${formatarData(inicio)} para outra.`}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-2">
            <Label>
              {copiaModo === "dia"
                ? "Dia de destino"
                : "Semana de destino (escolhe qualquer dia dessa semana)"}
            </Label>
            <Input
              type="date"
              value={copiaDestino}
              onChange={(e) => setCopiaDestino(e.target.value)}
            />
            {copiaModo === "semana" && copiaDestino && (
              <p className="text-xs text-muted-foreground">
                Semana de {formatarData(segundaDaSemana(copiaDestino))}
              </p>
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

      {/* Dialog planear ano */}
      <Dialog open={anoDialog} onOpenChange={setAnoDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Planear o ano</DialogTitle>
            <DialogDescription>
              Aplica os grupos da semana atual ({formatarData(inicio)}) a todas
              as semanas dos meses escolhidos.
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
          <DialogFooter>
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
              {pending ? "A planear..." : "Planear"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog templates */}
      <Dialog open={templatesDialog} onOpenChange={setTemplatesDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Templates de sessão</DialogTitle>
            <DialogDescription>
              Aplica um template a {formatarData(dataSel)}. Para criar um, usa o
              ícone de guardar num grupo.
            </DialogDescription>
          </DialogHeader>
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
    </div>
  );
}
