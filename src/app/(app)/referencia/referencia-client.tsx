"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import {
  CalendarDays,
  Pencil,
  Plus,
  Save,
  Trash2,
  X,
} from "lucide-react";

import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  ESCALAO_LABEL,
  ESPECIALIDADE_CURTA,
  CATEGORIA_COMP_LABEL,
  GENERO_LABEL,
} from "@/lib/labels";
import type {
  FgpMinimos,
  FgpRequisitosF1,
  FgpElite,
} from "@/lib/fgp-config";

import { guardarConfig } from "./actions";

/* ---------- Constantes ---------- */

const ESCALOES: { key: string; idades: string }[] = [
  { key: "INFANTIL", idades: "9–10" },
  { key: "INICIADO", idades: "11–12" },
  { key: "JUVENIL", idades: "13–14" },
  { key: "JUNIOR", idades: "15–16" },
  { key: "SENIOR", idades: "17+" },
];
const ESCALAO_KEYS = ESCALOES.map((e) => e.key);

// Ordem das categorias na tabela de mínimos (`${esp}:${cat}`).
const CATEGORIA_KEYS = [
  "TRI:BASE",
  "TRI:PRIMEIRA_DIVISAO",
  "TRS:BASE",
  "TRS:PRIMEIRA_DIVISAO",
];

// Combinações de Elite (`${escalao}:${genero}`).
const ELITE_KEYS = [
  "JUNIOR:FEMININO",
  "JUNIOR:MASCULINO",
  "SENIOR:FEMININO",
  "SENIOR:MASCULINO",
];

function catLabel(key: string) {
  const [esp, cat] = key.split(":");
  return `${ESPECIALIDADE_CURTA[esp] ?? esp} ${CATEGORIA_COMP_LABEL[cat] ?? cat}`;
}

/* ---------- Componentes de apoio ---------- */

function Panel({
  title,
  hint,
  action,
  children,
}: {
  title: string;
  hint?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-[14px] border border-line bg-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-[18px] py-[15px]">
        <div className="flex flex-wrap items-baseline gap-2">
          <h2 className="font-black-eq text-[13px] tracking-wide uppercase">
            {title}
          </h2>
          {hint && (
            <span className="font-mono text-[10px] text-muted-foreground">
              {hint}
            </span>
          )}
        </div>
        {action}
      </div>
      <div className="p-[18px]">{children}</div>
    </section>
  );
}

function Nota({ children }: { children: React.ReactNode }) {
  return (
    <p className="mt-3 font-mono text-[10.5px] leading-relaxed text-muted-foreground">
      {children}
    </p>
  );
}

function EditActions({
  editando,
  pending,
  onEdit,
  onCancel,
  onSave,
}: {
  editando: boolean;
  pending: boolean;
  onEdit: () => void;
  onCancel: () => void;
  onSave: () => void;
}) {
  if (!editando) {
    return (
      <Button size="sm" variant="outline" onClick={onEdit}>
        <Pencil className="size-3.5" strokeWidth={2} />
        Editar
      </Button>
    );
  }
  return (
    <div className="flex items-center gap-2">
      <Button size="sm" variant="ghost" onClick={onCancel} disabled={pending}>
        <X className="size-3.5" strokeWidth={2} />
        Cancelar
      </Button>
      <Button size="sm" onClick={onSave} disabled={pending}>
        <Save className="size-3.5" strokeWidth={2} />
        {pending ? "A guardar…" : "Guardar"}
      </Button>
    </div>
  );
}

type Registos = Record<string, string[]>;

function RequisitosF1Panel({
  titulo,
  hint,
  registos,
  setRegistos,
  editando,
  onEdit,
  onCancel,
  onSave,
  saving,
  comNota,
}: {
  titulo: string;
  hint: string;
  registos: Registos;
  setRegistos: (updater: (s: Registos) => Registos) => void;
  editando: boolean;
  onEdit: () => void;
  onCancel: () => void;
  onSave: () => void;
  saving: boolean;
  comNota?: boolean;
}) {
  const setReq = (esc: string, idx: number, v: string) =>
    setRegistos((s) => {
      const lista = [...(s[esc] ?? [])];
      lista[idx] = v;
      return { ...s, [esc]: lista };
    });
  const addReq = (esc: string) =>
    setRegistos((s) => ({ ...s, [esc]: [...(s[esc] ?? []), ""] }));
  const removeReq = (esc: string, idx: number) =>
    setRegistos((s) => ({
      ...s,
      [esc]: (s[esc] ?? []).filter((_, i) => i !== idx),
    }));

  return (
    <Panel
      title={titulo}
      hint={hint}
      action={
        <EditActions
          editando={editando}
          pending={saving}
          onEdit={onEdit}
          onCancel={onCancel}
          onSave={onSave}
        />
      }
    >
      <div className="space-y-4">
        {ESCALOES.map((e) => (
          <div
            key={e.key}
            className="rounded-[10px] border border-line bg-secondary/40 p-3.5"
          >
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <span className="font-black-eq text-[12px] tracking-wide uppercase">
                {ESCALAO_LABEL[e.key]}
              </span>
              {editando && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => addReq(e.key)}
                >
                  <Plus className="size-3.5" strokeWidth={2} />
                  Adicionar
                </Button>
              )}
            </div>
            <div className="space-y-2">
              {(registos[e.key] ?? []).filter((r) => editando || r.trim())
                .length === 0 && (
                <p className="font-mono text-[10.5px] text-muted-foreground">
                  {editando
                    ? "Sem requisitos. Usa “Adicionar”."
                    : "Sem requisitos definidos."}
                </p>
              )}
              {editando
                ? (registos[e.key] ?? []).map((r, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <Input
                        value={r}
                        onChange={(ev) => setReq(e.key, i, ev.target.value)}
                        placeholder="Descrição do requisito"
                        className="h-9 flex-1"
                      />
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => removeReq(e.key, i)}
                        aria-label="Remover requisito"
                      >
                        <Trash2 className="size-4" strokeWidth={2} />
                      </Button>
                    </div>
                  ))
                : (registos[e.key] ?? [])
                    .filter((r) => r.trim())
                    .map((r, i) => (
                      <div
                        key={i}
                        className="flex items-start gap-2 text-[13px]"
                      >
                        <span className="mt-0.5 text-neon-ink">•</span>
                        <span>{r}</span>
                      </div>
                    ))}
            </div>
          </div>
        ))}
      </div>
      {comNota && (
        <Nota>
          Os requisitos devem ser realizados separadamente, exceto se mencionado
          que podem ser cumulativos.
        </Nota>
      )}
    </Panel>
  );
}

/* ---------- Página ---------- */

export function ReferenciaClient({
  minimos,
  requisitosF1,
  requisitosF1Primeira,
  elite,
}: {
  minimos: FgpMinimos;
  requisitosF1: FgpRequisitosF1;
  requisitosF1Primeira: FgpRequisitosF1;
  elite: FgpElite;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [savingKey, setSavingKey] = useState<string | null>(null);

  function guardar(
    chave: "minimos" | "requisitosF1" | "requisitosF1Primeira" | "elite",
    valor: unknown,
  ) {
    setSavingKey(chave);
    startTransition(async () => {
      const res = await guardarConfig(chave, valor);
      if (res.ok) {
        toast.success("Alterações guardadas.");
        router.refresh();
      } else {
        toast.error(res.error ?? "Não foi possível guardar.");
      }
      setSavingKey(null);
    });
  }

  /* ----- Estado: Mínimos ----- */
  const initMin = (): Record<string, Record<string, string>> => {
    const o: Record<string, Record<string, string>> = {};
    for (const cat of CATEGORIA_KEYS) {
      o[cat] = {};
      for (const esc of ESCALAO_KEYS) {
        const v = minimos[cat]?.[esc];
        o[cat][esc] = v == null ? "" : String(v);
      }
    }
    return o;
  };
  const [minState, setMinState] = useState(initMin);
  const [editMin, setEditMin] = useState(false);

  function setMin(cat: string, esc: string, v: string) {
    setMinState((s) => ({ ...s, [cat]: { ...s[cat], [esc]: v } }));
  }

  function guardarMinimos() {
    const out: FgpMinimos = {};
    // Preserva categorias que este ecrã não edita (ex.: TRI:NIVEL_1..4) —
    // sem isto, guardar apagava-as da config.
    for (const [cat, linha] of Object.entries(minimos))
      if (!CATEGORIA_KEYS.includes(cat)) out[cat] = linha;
    for (const cat of CATEGORIA_KEYS) {
      const linha: Record<string, number> = {};
      for (const esc of ESCALAO_KEYS) {
        const raw = (minState[cat]?.[esc] ?? "").trim().replace(",", ".");
        if (raw === "") continue;
        const n = Number(raw);
        if (!Number.isNaN(n)) linha[esc] = n;
      }
      if (Object.keys(linha).length > 0) out[cat] = linha;
    }
    guardar("minimos", out);
    setEditMin(false);
  }

  /* ----- Estado: Requisitos F1 (Base) ----- */
  const initReqDe = (src: FgpRequisitosF1) => (): Record<string, string[]> => {
    const o: Record<string, string[]> = {};
    for (const esc of ESCALAO_KEYS) o[esc] = [...(src[esc] ?? [])];
    return o;
  };
  const initReq = initReqDe(requisitosF1);
  const initReqPD = initReqDe(requisitosF1Primeira);
  const [reqState, setReqState] = useState(initReq);
  const [editReq, setEditReq] = useState(false);
  const [reqPDState, setReqPDState] = useState(initReqPD);
  const [editReqPD, setEditReqPD] = useState(false);

  function outDe(state: Record<string, string[]>): FgpRequisitosF1 {
    const out: FgpRequisitosF1 = {};
    for (const esc of ESCALAO_KEYS) {
      out[esc] = (state[esc] ?? []).map((r) => r.trim()).filter((r) => r !== "");
    }
    return out;
  }
  function guardarRequisitos() {
    guardar("requisitosF1", outDe(reqState));
    setEditReq(false);
  }
  function guardarRequisitosPD() {
    guardar("requisitosF1Primeira", outDe(reqPDState));
    setEditReqPD(false);
  }

  /* ----- Estado: Elite ----- */
  const initElite = (): Record<
    string,
    { ddMinF2: string; total: string; nota: string }
  > => {
    const o: Record<string, { ddMinF2: string; total: string; nota: string }> =
      {};
    for (const key of ELITE_KEYS) {
      const v = elite[key];
      o[key] = {
        ddMinF2: v?.ddMinF2 != null ? String(v.ddMinF2) : "",
        total: v?.total != null ? String(v.total) : "",
        nota: v?.nota ?? "",
      };
    }
    return o;
  };
  const [eliteState, setEliteState] = useState(initElite);
  const [editElite, setEditElite] = useState(false);

  function setElite(
    key: string,
    campo: "ddMinF2" | "total" | "nota",
    v: string,
  ) {
    setEliteState((s) => ({ ...s, [key]: { ...s[key], [campo]: v } }));
  }

  function guardarElite() {
    const out: FgpElite = {};
    for (const key of ELITE_KEYS) {
      const v = eliteState[key];
      out[key] = {
        ddMinF2: Number((v.ddMinF2 || "0").replace(",", ".")) || 0,
        total: Number((v.total || "0").replace(",", ".")) || 0,
        nota: v.nota.trim(),
      };
    }
    guardar("elite", out);
    setEditElite(false);
  }

  /* ---------- Render ---------- */

  return (
    <Tabs defaultValue="minimos">
      <TabsList className="flex-wrap">
        <TabsTrigger value="minimos">Mínimos & Elite</TabsTrigger>
        <TabsTrigger value="requisitos">Requisitos F1</TabsTrigger>
        <TabsTrigger value="fig">Requisitos FIG</TabsTrigger>
        <TabsTrigger value="escaloes">Escalões</TabsTrigger>
      </TabsList>

      {/* ===== MÍNIMOS & ELITE ===== */}
      <TabsContent value="minimos" className="mt-4 space-y-4">
        <Panel
          title="Mínimos de apuramento"
          hint="nota final do CT"
          action={
            <EditActions
              editando={editMin}
              pending={pending && savingKey === "minimos"}
              onEdit={() => setEditMin(true)}
              onCancel={() => {
                setMinState(initMin());
                setEditMin(false);
              }}
              onSave={guardarMinimos}
            />
          }
        >
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Categoria</TableHead>
                  {ESCALOES.map((e) => (
                    <TableHead key={e.key} className="text-right">
                      {ESCALAO_LABEL[e.key]}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {CATEGORIA_KEYS.map((cat) => (
                  <TableRow key={cat}>
                    <TableCell className="font-medium whitespace-nowrap">
                      {catLabel(cat)}
                    </TableCell>
                    {ESCALAO_KEYS.map((esc) => {
                      return (
                        <TableCell key={esc} className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            {editMin ? (
                              <Input
                                type="number"
                                step="0.01"
                                inputMode="decimal"
                                value={minState[cat]?.[esc] ?? ""}
                                onChange={(ev) =>
                                  setMin(cat, esc, ev.target.value)
                                }
                                className="h-8 w-20 text-right font-mono"
                              />
                            ) : (
                              <span className="font-mono text-[13px] tabular-nums">
                                {minState[cat]?.[esc]?.trim()
                                  ? minState[cat][esc]
                                  : "—"}
                              </span>
                            )}
                          </div>
                        </TableCell>
                      );
                    })}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <Nota>
            Deixar em branco onde não se aplica. As notas de TRI incluem HD mas
            não ToF.
          </Nota>
        </Panel>

        <Panel
          title="Ingresso em Elite"
          hint="só TRI"
          action={
            <EditActions
              editando={editElite}
              pending={pending && savingKey === "elite"}
              onEdit={() => setEditElite(true)}
              onCancel={() => {
                setEliteState(initElite());
                setEditElite(false);
              }}
              onSave={guardarElite}
            />
          }
        >
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Escalão</TableHead>
                  <TableHead className="text-right">DD Mín F2</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead>Nota</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {ELITE_KEYS.map((key) => {
                  const [esc, gen] = key.split(":");
                  return (
                    <TableRow key={key}>
                      <TableCell className="font-medium whitespace-nowrap">
                        {ESCALAO_LABEL[esc]} {GENERO_LABEL[gen]}
                      </TableCell>
                      <TableCell className="text-right">
                        {editElite ? (
                          <Input
                            type="number"
                            step="0.01"
                            inputMode="decimal"
                            value={eliteState[key]?.ddMinF2 ?? ""}
                            onChange={(ev) =>
                              setElite(key, "ddMinF2", ev.target.value)
                            }
                            className="h-8 w-20 text-right font-mono"
                          />
                        ) : (
                          <span className="font-mono text-[13px] tabular-nums">
                            {eliteState[key]?.ddMinF2?.trim()
                              ? eliteState[key].ddMinF2
                              : "—"}
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        {editElite ? (
                          <Input
                            type="number"
                            step="0.01"
                            inputMode="decimal"
                            value={eliteState[key]?.total ?? ""}
                            onChange={(ev) =>
                              setElite(key, "total", ev.target.value)
                            }
                            className="h-8 w-20 text-right font-mono"
                          />
                        ) : (
                          <span className="font-mono text-[13px] tabular-nums">
                            {eliteState[key]?.total?.trim()
                              ? eliteState[key].total
                              : "—"}
                          </span>
                        )}
                      </TableCell>
                      <TableCell>
                        {editElite ? (
                          <Input
                            value={eliteState[key]?.nota ?? ""}
                            onChange={(ev) =>
                              setElite(key, "nota", ev.target.value)
                            }
                            className="h-8 min-w-[180px]"
                          />
                        ) : (
                          <span className="text-[13px] text-muted-foreground">
                            {eliteState[key]?.nota?.trim()
                              ? eliteState[key].nota
                              : "—"}
                          </span>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
          <Nota>
            O clube tem de informar o DTN até 5 dias após a obtenção do
            resultado. Basta comunicar uma vez por ano por
            ginasta/especialidade.
          </Nota>
        </Panel>
      </TabsContent>

      {/* ===== REQUISITOS F1 ===== */}
      <TabsContent value="requisitos" className="mt-4 space-y-4">
        <Tabs defaultValue="base">
          <TabsList>
            <TabsTrigger value="base">Divisão Base</TabsTrigger>
            <TabsTrigger value="primeira">1ª Divisão</TabsTrigger>
          </TabsList>
          <TabsContent value="base" className="mt-3">
            <RequisitosF1Panel
              titulo="Requisitos F1 — Divisão Base"
              hint="10 elementos diferentes em todos os escalões"
              registos={reqState}
              setRegistos={setReqState}
              editando={editReq}
              onEdit={() => setEditReq(true)}
              onCancel={() => {
                setReqState(initReq());
                setEditReq(false);
              }}
              onSave={guardarRequisitos}
              saving={pending && savingKey === "requisitosF1"}
              comNota
            />
          </TabsContent>
          <TabsContent value="primeira" className="mt-3">
            <RequisitosF1Panel
              titulo="Requisitos F1 — 1ª Divisão"
              hint="por escalão"
              registos={reqPDState}
              setRegistos={setReqPDState}
              editando={editReqPD}
              onEdit={() => setEditReqPD(true)}
              onCancel={() => {
                setReqPDState(initReqPD());
                setEditReqPD(false);
              }}
              onSave={guardarRequisitosPD}
              saving={pending && savingKey === "requisitosF1Primeira"}
            />
          </TabsContent>
        </Tabs>
      </TabsContent>

      {/* ===== REQUISITOS FIG (Junior & WAGC, fixo) ===== */}
      <TabsContent value="fig" className="mt-4 space-y-4">
        <Panel
          title="Escalões FIG (Junior & WAGC)"
          hint="provas internacionais · 2025–2028 · fixo"
        >
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Escalão FIG</TableHead>
                <TableHead className="text-right">Idades</TableHead>
                <TableHead className="text-right">DD máx / elemento (TRA)</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {[
                ["AG1", "11–12", "1.7"],
                ["AG2", "13–14", "2.1"],
                ["Junior", "15–16 *", "2.1"],
                ["AG3", "17–21", "2.2"],
              ].map(([ag, idades, dd]) => (
                <TableRow key={ag}>
                  <TableCell className="font-medium">{ag}</TableCell>
                  <TableCell className="text-right font-mono text-neon">
                    {idades}
                  </TableCell>
                  <TableCell className="text-right font-mono tabular-nums">
                    {dd}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Nota>
            * Mundiais Junior FIG: limitado a 15–16 anos. Escalões diferentes dos
            da FGP (nacionais). Proibido: triplos no AG1; quádruplos em todos.
          </Nota>
        </Panel>

        <Panel
          title="1º exercício — requisitos especiais"
          hint="10 elementos diferentes · repetição = −2.0 cada"
        >
          <div className="space-y-4">
            {[
              {
                ag: "AG1 (11–12)",
                limite: "máx. 2 elementos com <270° de mortal",
                reqs: [
                  "1 elemento a cair de frente (ventral)",
                  "1 elemento a cair de costas (dorsal)",
                  "1 elemento com ≥360° de pirueta e ≥360° de mortal",
                ],
              },
              {
                ag: "AG2 (13–14) e Junior (15–16)",
                limite: "máx. 1 elemento com <270° de mortal",
                reqs: [
                  "1 elemento para frente ou costas",
                  "1 elemento de frente ou costas (em combinação com o anterior)",
                  "1 duplo mortal à frente ou atrás (com ou sem pirueta)",
                  "1 elemento com ≥540° de pirueta e ≤450° de mortal",
                ],
              },
              {
                ag: "AG3 (17–21)",
                limite: "todos os elementos com ≥270° de mortal",
                reqs: [
                  "1 elemento para frente ou costas",
                  "1 elemento de frente ou costas (em combinação com o anterior)",
                  "2 elementos do 1º exercício contam para a dificuldade (D-value no cartão)",
                ],
              },
            ].map((b) => (
              <div
                key={b.ag}
                className="rounded-[10px] border border-line bg-secondary/40 p-3.5"
              >
                <div className="mb-1 flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-black-eq text-[12px] tracking-wide uppercase">
                    {b.ag}
                  </span>
                  <span className="font-mono text-[10px] text-muted-foreground">
                    {b.limite}
                  </span>
                </div>
                <div className="space-y-1">
                  {b.reqs.map((r, i) => (
                    <div
                      key={i}
                      className="flex items-start gap-2 text-[13px]"
                    >
                      <span className="mt-0.5 text-neon-ink">•</span>
                      <span>{r}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <Nota>
            Os requisitos têm de ser cumpridos em elementos separados (não
            combinados num só). O 1º exercício não conta dificuldade (exceto os 2
            elementos do AG3).
          </Nota>
        </Panel>
      </TabsContent>

      {/* ===== ESCALÕES (fixo) ===== */}
      <TabsContent value="escaloes" className="mt-4 space-y-4">
        <Panel title="Escalões etários" hint="idade no ano civil até 31 Dez · fixo">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Escalão</TableHead>
                <TableHead className="text-right">Idades</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {ESCALOES.map((e) => (
                <TableRow key={e.key}>
                  <TableCell className="font-medium">
                    {ESCALAO_LABEL[e.key]}
                  </TableCell>
                  <TableCell className="text-right font-mono text-neon">
                    {e.idades}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Nota>A FGP não organiza competições no escalão Benjamins.</Nota>
        </Panel>

        <Panel title="Calendário" hint="provas e eventos">
          <p className="text-[13px] text-muted-foreground">
            O calendário de provas é gerido na página dedicada.
          </p>
          <Link
            href="/calendario"
            className="font-black-eq mt-3 inline-flex h-10 items-center gap-2 rounded-[10px] border border-line bg-secondary px-4 text-[13px] tracking-wide transition-colors hover:bg-secondary/70"
          >
            <CalendarDays className="size-4" strokeWidth={2} />
            Abrir calendário
          </Link>
        </Panel>
      </TabsContent>
    </Tabs>
  );
}
