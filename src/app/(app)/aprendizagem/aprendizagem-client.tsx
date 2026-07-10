"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import {
  ArrowLeft,
  Plus,
  Search,
  Trash2,
  Pencil,
  Check,
  ChevronDown,
  GitBranch,
  Activity,
  Triangle,
  Target,
  Dumbbell,
  type LucideIcon,
} from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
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
import { cn } from "@/lib/utils";
import {
  CATEGORIA_BLOCO_LABEL,
  CATEGORIA_BLOCO_COR,
  CATEGORIAS_BLOCO,
} from "@/lib/labels";
import {
  guardarNotasSalto,
  eliminarFluxoSalto,
  criarEtapa,
  inserirEtapa,
  criarEtapaNoRamo,
  atualizarEtapa,
  eliminarEtapa,
  criarBifurcacao,
  criarBlocoEtapa,
  atualizarBlocoEtapa,
  eliminarBlocoEtapa,
} from "./actions";

type Bloco = {
  id: string;
  ordem: number;
  categoria: string;
  nome: string;
  descricao: string | null;
  criterio: string | null;
  obrigatorio: boolean;
};
type Etapa = {
  id: string;
  secao: number;
  ramo: number;
  ordem: number;
  titulo: string;
  obrigatorio: boolean;
  blocos: Bloco[];
};
type RamoFluxo = { ramo: number; etapas: Etapa[] };
type Seccao = { secao: number; ramos: RamoFluxo[] };
// Lista leve (pesquisa/navegação) — o fluxo só vem para o salto selecionado.
type SaltoLite = {
  id: string;
  codigoFIG: string;
  nome: string;
  grupo: string;
  temFluxo: boolean;
};
type SaltoSel = {
  id: string;
  codigoFIG: string;
  nome: string;
  grupo: string;
  notasAprendizagem: string | null;
  etapas: Etapa[];
};

const CAT_ICON: Record<string, LucideIcon> = {
  PROGRESSAO: Activity,
  DRILL: Triangle,
  REQUISITO: Target,
  FISICO: Dumbbell,
};
const TRACO: React.CSSProperties = {
  width: 3,
  background:
    "repeating-linear-gradient(180deg,#9ca3af 0 7px,transparent 7px 14px)",
};
const TRACO_H: React.CSSProperties = {
  height: 3,
  background:
    "repeating-linear-gradient(90deg,#9ca3af 0 7px,transparent 7px 14px)",
};
// Largura da barra horizontal de divisão/junção em % da secção: liga o centro
// do primeiro ramo ao centro do último (colunas iguais, sem gap).
function barraPct(n: number): string {
  return `${((n - 1) / n) * 100}%`;
}
// Máximo de saltos mostrados numa pesquisa (evita listas enormes).
const LIMITE_LISTA = 8;

export function AprendizagemClient({
  saltos,
  sel,
}: {
  saltos: SaltoLite[];
  sel: SaltoSel | null;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const searchParams = useSearchParams();
  const [query, setQuery] = useState("");
  const voltarAtleta = searchParams.get("voltarAtleta");
  // O salto selecionado vem do servidor (?salto=) — selecionar navega.
  const selId = sel?.id ?? null;
  const [addSalto, setAddSalto] = useState(false);
  const [qAdd, setQAdd] = useState("");
  const [notas, setNotas] = useState(sel?.notasAprendizagem ?? "");
  // Re-sincroniza as notas quando muda o salto selecionado.
  useEffect(() => {
    setNotas(sel?.notasAprendizagem ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sel?.id]);

  const [blocoOpen, setBlocoOpen] = useState(false);
  const [blocoEtapaId, setBlocoEtapaId] = useState<string | null>(null);
  const [blocoEdit, setBlocoEdit] = useState<Bloco | null>(null);
  const [bf, setBf] = useState({
    categoria: "PROGRESSAO",
    nome: "",
    descricao: "",
    criterio: "",
    obrigatorio: true,
  });
  const [etapaOpen, setEtapaOpen] = useState(false);
  const [etapaEdit, setEtapaEdit] = useState<Etapa | null>(null);
  const [etTitulo, setEtTitulo] = useState("");
  const [etObrig, setEtObrig] = useState(true);
  // Conjunto de etapas abertas; começa vazio = todas fechadas.
  const [abertas, setAbertas] = useState<Set<string>>(new Set());
  function toggleColaps(id: string) {
    setAbertas((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }

  const comFluxo = useMemo(() => {
    const q = query.trim().toLowerCase();
    return saltos.filter((s) => {
      if (!s.temFluxo && s.id !== selId) return false;
      if (!q) return true;
      return `${s.codigoFIG} ${s.nome} ${s.grupo}`.toLowerCase().includes(q);
    });
  }, [saltos, query, selId]);

  const catalogoAdd = useMemo(() => {
    const q = qAdd.trim().toLowerCase();
    if (!q) return saltos;
    return saltos.filter((s) =>
      `${s.codigoFIG} ${s.nome} ${s.grupo}`.toLowerCase().includes(q),
    );
  }, [saltos, qAdd]);

  // Agrupa etapas por secção e, dentro de cada secção, por ramo (bifurcação).
  // Cada ramo é uma sequência própria de etapas (ordenadas por ordem).
  const secoes = useMemo<Seccao[]>(() => {
    if (!sel) return [];
    const bySecao = new Map<number, Etapa[]>();
    for (const e of sel.etapas) {
      if (!bySecao.has(e.secao)) bySecao.set(e.secao, []);
      bySecao.get(e.secao)!.push(e);
    }
    return [...bySecao.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([secao, etapas]) => {
        const byRamo = new Map<number, Etapa[]>();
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
  }, [sel]);

  function selecionar(id: string) {
    // Navega: o servidor carrega o fluxo do salto escolhido.
    const qs = new URLSearchParams({ salto: id });
    if (voltarAtleta) qs.set("voltarAtleta", voltarAtleta);
    router.push(`/aprendizagem?${qs.toString()}`);
  }
  function run(fn: () => Promise<{ ok: boolean; error?: string }>, msg?: string) {
    startTransition(async () => {
      const res = await fn();
      if (res.ok) {
        if (msg) toast.success(msg);
        router.refresh();
      } else toast.error(res.error ?? "Erro.");
    });
  }
  function abrirBlocoNovo(etapaId: string) {
    setBlocoEtapaId(etapaId);
    setBlocoEdit(null);
    setBf({
      categoria: "PROGRESSAO",
      nome: "",
      descricao: "",
      criterio: "",
      obrigatorio: true,
    });
    setBlocoOpen(true);
  }
  function abrirBlocoEdit(b: Bloco) {
    setBlocoEdit(b);
    setBf({
      categoria: b.categoria,
      nome: b.nome,
      descricao: b.descricao ?? "",
      criterio: b.criterio ?? "",
      obrigatorio: b.obrigatorio,
    });
    setBlocoOpen(true);
  }
  function guardarBloco() {
    const payload = {
      categoria: bf.categoria,
      nome: bf.nome.trim(),
      descricao: bf.descricao.trim() || null,
      criterio: bf.criterio.trim() || null,
      obrigatorio: bf.obrigatorio,
    };
    run(
      () =>
        blocoEdit
          ? atualizarBlocoEtapa(blocoEdit.id, payload)
          : criarBlocoEtapa(blocoEtapaId as string, payload),
      "Bloco guardado.",
    );
    setBlocoOpen(false);
  }
  function abrirEtapaEdit(e: Etapa) {
    setEtapaEdit(e);
    setEtTitulo(e.titulo);
    setEtObrig(e.obrigatorio);
    setEtapaOpen(true);
  }
  function novaEtapa() {
    if (!sel) return;
    run(
      () =>
        criarEtapa(sel.id, {
          titulo: "Nova etapa",
          tipo: "PROGRESSAO",
          obrigatorio: true,
        }),
      "Etapa criada.",
    );
  }
  // Insere uma secção numa posição específica (ao carregar no "+ etapa" desse local).
  function inserirEtapaEm(posicao: number) {
    if (!sel) return;
    run(() => inserirEtapa(sel.id, posicao), "Etapa criada.");
  }

  return (
    <div>
      {voltarAtleta && (
        <Link
          href={`/atletas/${voltarAtleta}?tab=arvore`}
          className="mb-3 inline-flex items-center gap-1.5 rounded-[9px] border border-line bg-card px-3 py-1.5 text-[12.5px] font-medium hover:bg-accent"
        >
          <ArrowLeft className="size-4" /> Voltar à árvore do atleta
        </Link>
      )}
      <PageHeader
        title="Aprendizagem de saltos"
        description="Define o fluxo de aprendizagem de cada salto"
      />

      <div style={{ display: "flex", gap: 16, alignItems: "flex-start" }}>
        {/* Esquerda: saltos */}
        <div
          className="flex flex-col gap-3"
          style={{ width: 210, flexGrow: 0, flexShrink: 0 }}
        >
          <div className="rounded-[14px] border border-line bg-card">
            <div className="border-b border-line p-2">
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
            <div className="overflow-y-auto p-1" style={{ maxHeight: "72vh" }}>
              {comFluxo.length === 0 && (
                <p className="px-2 py-3 text-center text-[11px] text-muted-foreground">
                  Sem fluxos. Carrega em “adicionar salto”.
                </p>
              )}
              {comFluxo.slice(0, LIMITE_LISTA).map((s) => (
                <div
                  key={s.id}
                  className={cn(
                    "group relative flex items-center rounded-lg border transition-colors",
                    s.id === selId
                      ? "border-neon/50 bg-neon/10"
                      : "border-transparent hover:bg-accent",
                  )}
                >
                  <button
                    type="button"
                    onClick={() => selecionar(s.id)}
                    className="flex min-w-0 flex-1 items-center gap-2.5 px-2.5 py-2 text-left"
                  >
                    <span
                      className={cn(
                        "w-9 shrink-0 font-mono text-[11px] font-semibold",
                        s.id === selId
                          ? "text-neon-ink"
                          : "text-muted-foreground",
                      )}
                    >
                      {s.codigoFIG}
                    </span>
                    <span
                      className={cn(
                        "min-w-0 flex-1 truncate text-[12.5px]",
                        s.id === selId ? "font-bold" : "font-semibold",
                      )}
                    >
                      {s.nome}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (
                        confirm(
                          `Eliminar o fluxo de "${s.nome}"? (o salto mantém-se no catálogo)`,
                        )
                      ) {
                        run(() => eliminarFluxoSalto(s.id), "Fluxo eliminado.");
                      }
                    }}
                    aria-label="Eliminar fluxo"
                    className="mr-1 shrink-0 rounded p-1 text-muted-foreground/50 hover:text-destructive"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              ))}
              {comFluxo.length > LIMITE_LISTA && (
                <p className="px-2 py-1.5 text-center text-[10px] text-muted-foreground">
                  +{comFluxo.length - LIMITE_LISTA} — refina a pesquisa
                </p>
              )}
              <button
                type="button"
                onClick={() => {
                  setQAdd("");
                  setAddSalto(true);
                }}
                className="mt-1 flex w-full items-center gap-2 rounded-lg border border-dashed border-line px-3 py-2 font-mono text-[11px] text-muted-foreground hover:bg-accent"
              >
                <Plus className="size-3.5" /> adicionar salto
              </button>
            </div>
          </div>

          {sel && (
            <div className="rounded-[14px] border border-line bg-card p-3">
              <div className="mb-1.5 font-mono text-[9px] uppercase tracking-wide text-muted-foreground">
                Notas de ensino · {sel.codigoFIG}
              </div>
              <Textarea
                rows={5}
                placeholder="Notas gerais (o que ter atenção)..."
                value={notas}
                onChange={(e) => setNotas(e.target.value)}
                onBlur={() => {
                  if ((sel.notasAprendizagem ?? "") !== notas)
                    run(() => guardarNotasSalto(sel.id, notas));
                }}
              />
            </div>
          )}
        </div>

        {/* Direita: fluxo */}
        <div style={{ flex: "1 1 0", minWidth: 0 }}>
          {!sel ? (
            <div className="flex items-center justify-center rounded-[14px] border border-line bg-card p-10 text-sm text-muted-foreground">
              Escolhe um salto à esquerda.
            </div>
          ) : (
            <div>
              <div className="mb-1 flex flex-wrap items-center gap-3">
                <div className="font-display text-[24px] uppercase leading-none">
                  {sel.nome}
                </div>
                <span className="rounded-md border border-line px-2 py-0.5 font-mono text-[11px] text-neon-ink">
                  {sel.codigoFIG}
                </span>
              </div>

              <div className="mt-3 flex flex-col items-center">
                <span className="rounded-full border border-line bg-card px-4 py-1.5 font-mono text-[10px] uppercase tracking-[1.5px] text-muted-foreground">
                  Início
                </span>

                {secoes.map((sec, idx) => {
                  const bifurc = sec.ramos.length > 1;
                  const barW = barraPct(sec.ramos.length);
                  const cartao = (e: Etapa, k: number) => (
                    <div
                      key={e.id}
                      className="flex w-full flex-col items-center"
                    >
                      {k > 0 && <span style={{ ...TRACO, height: 14 }} />}
                      <EtapaCard
                        etapa={e}
                        numero={idx + 1}
                        bifurcacao={bifurc}
                        expanded={abertas.has(e.id)}
                        onToggleExp={() => toggleColaps(e.id)}
                        pending={pending}
                        onAddBloco={() => abrirBlocoNovo(e.id)}
                        onEditBloco={abrirBlocoEdit}
                        onEditEtapa={() => abrirEtapaEdit(e)}
                        onDeleteEtapa={() => {
                          if (confirm(`Eliminar a etapa "${e.titulo}"?`))
                            run(() => eliminarEtapa(e.id), "Etapa eliminada.");
                        }}
                        onBifurcar={() =>
                          run(
                            () => criarBifurcacao(sel.id, sec.secao),
                            "Bifurcação criada.",
                          )
                        }
                      />
                    </div>
                  );
                  return (
                    <div
                      key={sec.secao}
                      className="flex w-full flex-col items-center"
                    >
                      <Conector
                        onAdd={() => inserirEtapaEm(sec.secao)}
                        pending={pending}
                      />
                      {bifurc ? (
                        <>
                          <div className="mb-1 flex items-center gap-1.5 font-mono text-[8.5px] uppercase tracking-[1.5px] text-gold">
                            <GitBranch className="size-3" /> bifurcação · escolhe
                            um caminho
                          </div>
                          <span style={{ ...TRACO_H, width: barW }} />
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
                                <span style={{ ...TRACO, height: 18 }} />
                                {r.etapas.map((e, k) => cartao(e, k))}
                                <button
                                  type="button"
                                  onClick={() =>
                                    run(
                                      () =>
                                        criarEtapaNoRamo(
                                          sel.id,
                                          sec.secao,
                                          r.ramo,
                                        ),
                                      "Etapa adicionada.",
                                    )
                                  }
                                  disabled={pending}
                                  className="mt-2 flex items-center gap-1.5 rounded-full border border-dashed border-line bg-card px-3 py-1 font-mono text-[9.5px] text-muted-foreground hover:bg-accent"
                                >
                                  <Plus className="size-3" /> etapa neste ramo
                                </button>
                                <span
                                  style={{
                                    ...TRACO,
                                    flexGrow: 1,
                                    minHeight: 18,
                                    marginTop: 4,
                                  }}
                                />
                              </div>
                            ))}
                          </div>
                          <span style={{ ...TRACO_H, width: barW }} />
                        </>
                      ) : (
                        sec.ramos.map((r) => (
                          <div
                            key={r.ramo}
                            className="flex w-full flex-col items-center"
                          >
                            {r.etapas.map((e, k) => cartao(e, k))}
                          </div>
                        ))
                      )}
                    </div>
                  );
                })}

                <Conector onAdd={novaEtapa} pending={pending} />
                <span className="flex items-center gap-2 rounded-[14px] bg-gradient-to-br from-[var(--eq-green)] to-[var(--eq-green-dark)] px-5 py-2.5 font-display text-[16px] uppercase tracking-wide text-white shadow-[0_0_18px_var(--eq-glow)]">
                  <Check className="size-4" /> Salto dominado
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Diálogo bloco */}
      <Dialog open={blocoOpen} onOpenChange={setBlocoOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{blocoEdit ? "Editar bloco" : "Novo bloco"}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="grid gap-2">
              <Label>Nome</Label>
              <Input
                value={bf.nome}
                onChange={(e) => setBf({ ...bf, nome: e.target.value })}
                placeholder="ex.: Dorsal pullover"
              />
            </div>
            <div className="grid gap-2">
              <Label>Tipo de bloco</Label>
              <Select
                items={CATEGORIAS_BLOCO.map((c) => ({
                  value: c,
                  label: CATEGORIA_BLOCO_LABEL[c],
                }))}
                value={bf.categoria}
                onValueChange={(v) =>
                  setBf({ ...bf, categoria: v ?? "PROGRESSAO" })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CATEGORIAS_BLOCO.map((c) => (
                    <SelectItem key={c} value={c}>
                      {CATEGORIA_BLOCO_LABEL[c]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label>Descrição / dicas</Label>
              <Textarea
                rows={2}
                value={bf.descricao}
                onChange={(e) => setBf({ ...bf, descricao: e.target.value })}
              />
            </div>
            <div className="grid gap-2">
              <Label>Critério de validação</Label>
              <Textarea
                rows={2}
                value={bf.criterio}
                onChange={(e) => setBf({ ...bf, criterio: e.target.value })}
              />
            </div>
            <label className="flex cursor-pointer items-center gap-2">
              <Checkbox
                checked={bf.obrigatorio}
                onCheckedChange={(v) => setBf({ ...bf, obrigatorio: v === true })}
              />
              <span className="text-sm">Obrigatório</span>
            </label>
          </div>
          <DialogFooter className="sm:justify-between">
            {blocoEdit ? (
              <Button
                variant="ghost"
                onClick={() => {
                  if (blocoEdit && confirm("Eliminar este bloco?")) {
                    run(
                      () => eliminarBlocoEtapa(blocoEdit.id),
                      "Bloco eliminado.",
                    );
                    setBlocoOpen(false);
                  }
                }}
              >
                <Trash2 className="size-4 text-destructive" /> Eliminar
              </Button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setBlocoOpen(false)}>
                Cancelar
              </Button>
              <Button onClick={guardarBloco} disabled={pending || !bf.nome.trim()}>
                Guardar
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Diálogo etapa */}
      <Dialog open={etapaOpen} onOpenChange={setEtapaOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar etapa</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="grid gap-2">
              <Label>Nome da etapa</Label>
              <Input
                value={etTitulo}
                onChange={(e) => setEtTitulo(e.target.value)}
              />
            </div>
            <label className="flex cursor-pointer items-center gap-2">
              <Checkbox
                checked={etObrig}
                onCheckedChange={(v) => setEtObrig(v === true)}
              />
              <span className="text-sm">Etapa obrigatória</span>
            </label>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEtapaOpen(false)}>
              Cancelar
            </Button>
            <Button
              disabled={pending || !etTitulo.trim() || !etapaEdit}
              onClick={() => {
                if (!etapaEdit) return;
                run(
                  () =>
                    atualizarEtapa(etapaEdit.id, {
                      titulo: etTitulo.trim(),
                      obrigatorio: etObrig,
                    }),
                  "Etapa guardada.",
                );
                setEtapaOpen(false);
              }}
            >
              Guardar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Adicionar salto */}
      <Dialog open={addSalto} onOpenChange={setAddSalto}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Adicionar salto ao fluxo</DialogTitle>
          </DialogHeader>
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              autoFocus
              placeholder="Nome, código ou grupo..."
              value={qAdd}
              onChange={(e) => setQAdd(e.target.value)}
              className="pl-8"
            />
          </div>
          <div
            className="overflow-y-auto rounded-md border p-1"
            style={{ maxHeight: "55vh" }}
          >
            {catalogoAdd.length === 0 ? (
              <p className="p-4 text-center text-sm text-muted-foreground">
                Sem saltos.
              </p>
            ) : (
              <>
                {catalogoAdd.slice(0, LIMITE_LISTA).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      selecionar(s.id);
                      setAddSalto(false);
                      setQuery("");
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left hover:bg-accent"
                  >
                    <span className="w-9 shrink-0 font-mono text-[11px] font-semibold text-neon-ink">
                      {s.codigoFIG}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[12.5px] font-semibold">
                      {s.nome}
                    </span>
                  </button>
                ))}
                {catalogoAdd.length > LIMITE_LISTA && (
                  <p className="p-2 text-center text-[11px] text-muted-foreground">
                    +{catalogoAdd.length - LIMITE_LISTA} resultados — escreve mais
                    para filtrar
                  </p>
                )}
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Conector({ onAdd, pending }: { onAdd: () => void; pending: boolean }) {
  return (
    <div className="flex flex-col items-center">
      <span style={{ ...TRACO, height: 24 }} />
      <button
        type="button"
        onClick={onAdd}
        disabled={pending}
        className="my-1 rounded-full border border-dashed border-line bg-card px-3 py-1 font-mono text-[9.5px] text-muted-foreground hover:bg-accent"
      >
        + etapa
      </button>
      <span style={{ ...TRACO, height: 24 }} />
    </div>
  );
}

function Caixinha({ bloco, onClick }: { bloco: Bloco; onClick: () => void }) {
  const cor = CATEGORIA_BLOCO_COR[bloco.categoria] ?? "var(--eq-green)";
  const Icon = CAT_ICON[bloco.categoria] ?? Activity;
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center gap-3 rounded-[11px] border border-line bg-card px-3 py-2.5 text-left transition-colors hover:bg-accent"
    >
      <span
        className="flex size-7 shrink-0 items-center justify-center rounded-[8px]"
        style={{ background: `color-mix(in srgb, ${cor} 18%, transparent)` }}
      >
        <Icon className="size-4" style={{ color: cor }} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[12.5px] font-semibold leading-tight">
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

function EtapaCard({
  etapa,
  numero,
  bifurcacao,
  expanded,
  onToggleExp,
  pending,
  onAddBloco,
  onEditBloco,
  onEditEtapa,
  onDeleteEtapa,
  onBifurcar,
}: {
  etapa: Etapa;
  numero: number;
  bifurcacao: boolean;
  expanded: boolean;
  onToggleExp: () => void;
  pending: boolean;
  onAddBloco: () => void;
  onEditBloco: (b: Bloco) => void;
  onEditEtapa: () => void;
  onDeleteEtapa: () => void;
  onBifurcar: () => void;
}) {
  return (
    <div
      className={cn(
        "w-full rounded-[14px] border bg-card shadow-sm",
        etapa.obrigatorio ? "border-gold/60" : "border-line",
      )}
      style={{ width: "100%", maxWidth: 440, minWidth: 0 }}
    >
      <div className="flex items-start gap-2 p-3.5">
        <button
          type="button"
          onClick={onToggleExp}
          className="flex min-w-0 flex-1 items-start gap-2.5 text-left"
        >
          <span
            className={cn(
              "font-display mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-[9px] border text-[15px]",
              etapa.obrigatorio
                ? "border-neon/40 bg-neon/10 text-neon-ink"
                : "border-line bg-muted text-muted-foreground",
            )}
          >
            {numero}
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
          <ChevronDown
            className={cn(
              "mt-0.5 size-4 shrink-0 text-muted-foreground transition-transform",
              expanded && "rotate-180",
            )}
          />
        </button>
        <button
          type="button"
          onClick={onEditEtapa}
          className="mt-0.5 text-muted-foreground hover:text-foreground"
          aria-label="Editar"
        >
          <Pencil className="size-3.5" />
        </button>
        <button
          type="button"
          onClick={onDeleteEtapa}
          className="mt-0.5 text-muted-foreground hover:text-destructive"
          aria-label="Eliminar"
        >
          <Trash2 className="size-3.5" />
        </button>
      </div>
      {expanded && (
        <div className="flex flex-col gap-2 border-t border-line p-3">
          {etapa.blocos.map((b) => (
            <Caixinha key={b.id} bloco={b} onClick={() => onEditBloco(b)} />
          ))}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onAddBloco}
              disabled={pending}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-[9px] border border-dashed border-line py-2 font-mono text-[10px] text-muted-foreground hover:bg-accent"
            >
              <Plus className="size-3.5" /> bloco
            </button>
            <button
              type="button"
              onClick={onBifurcar}
              disabled={pending}
              title="Adicionar etapa alternativa (bifurcação) a este nível"
              className="flex items-center justify-center gap-1.5 rounded-[9px] border border-dashed border-gold/50 px-3 py-2 font-mono text-[10px] text-gold hover:bg-gold/10"
            >
              <GitBranch className="size-3.5" /> {bifurcacao ? "+ alt." : "bifurcar"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
