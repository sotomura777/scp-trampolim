"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus, Trash2, Search, Play, X } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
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
  FAMILIA_SALTO_LABEL,
  FAMILIA_SALTO_COR,
  FAMILIAS_SALTO,
} from "@/lib/labels";
import {
  adicionarSaltoArvore,
  atualizarNoArvore,
  removerSaltoArvore,
  adicionarPreRequisito,
  removerPreRequisito,
} from "./actions";

type No = {
  id: string;
  codigoFIG: string;
  nome: string;
  familia: string;
  mortais: number;
  tier: number;
  dd: number;
  preRequisitos: string[];
};
type CatItem = {
  id: string;
  codigoFIG: string;
  nome: string;
  grupo: string;
  quartosMortal: number;
};

// Banda sugerida pelo catálogo: 4 quartos = 1 mortal (limitada às bandas 0-4).
function bandaSugerida(quartosMortal: number): number {
  return Math.min(4, Math.floor(quartosMortal / 4));
}

const NODE_W = 178;
const COR_EDGE_NEON = "var(--eq-neon)";
const COR_EDGE_GOLD = "var(--eq-gold)";
const COR_EDGE_DIM = "#9ca3af";
const MORTAIS = [0, 1, 2, 3, 4] as const;

// Cor de cada banda (nº de mortais) — intensidade cresce com a dificuldade.
const BANDA_CORES = ["#64748b", "#0ea5e9", "#8b5cf6", "#f59e0b", "#ef4444"];
function bandaCor(m: number): string {
  return BANDA_CORES[Math.min(Math.max(m, 0), BANDA_CORES.length - 1)];
}

function mortaisLabel(m: number): string {
  return m === 0
    ? "Básicos"
    : m === 1
      ? "1 mortal"
      : m === 2
        ? "Duplos"
        : m === 3
          ? "Triplos"
          : m === 4
            ? "Quádruplos"
            : `${m} mortais`;
}

export function ArvoreClient({
  nodes: nodesProp,
  catalogo,
}: {
  nodes: No[];
  catalogo: CatItem[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  // Espelho local de nodes: permite atualização otimista (a aresta aparece já).
  const [nodes, setNodes] = useState<No[]>(nodesProp);
  useEffect(() => {
    setNodes(nodesProp);
  }, [nodesProp]);
  const [sel, setSel] = useState<string | null>(null);
  const [focoSet, setFocoSet] = useState<Set<string> | null>(null);
  const [bandaSel, setBandaSel] = useState<number | null>(null);
  const [addOpen, setAddOpen] = useState(false);

  // Liga/desliga com atualização otimista + sincroniza com o servidor.
  function ligarOtim(saltoId: string, requisitoId: string) {
    setNodes((prev) =>
      prev.map((n) =>
        n.id === saltoId && !n.preRequisitos.includes(requisitoId)
          ? { ...n, preRequisitos: [...n.preRequisitos, requisitoId] }
          : n,
      ),
    );
    startTransition(async () => {
      const res = await adicionarPreRequisito(saltoId, requisitoId);
      if (res.ok) {
        toast.success("Ligação criada.");
        router.refresh();
      } else {
        toast.error(res.error ?? "Erro.");
        setNodes((prev) =>
          prev.map((n) =>
            n.id === saltoId
              ? {
                  ...n,
                  preRequisitos: n.preRequisitos.filter(
                    (p) => p !== requisitoId,
                  ),
                }
              : n,
          ),
        );
      }
    });
  }
  function desligarOtim(saltoId: string, requisitoId: string) {
    setNodes((prev) =>
      prev.map((n) =>
        n.id === saltoId
          ? {
              ...n,
              preRequisitos: n.preRequisitos.filter((p) => p !== requisitoId),
            }
          : n,
      ),
    );
    startTransition(async () => {
      const res = await removerPreRequisito(saltoId, requisitoId);
      if (res.ok) {
        toast.success("Ligação removida.");
        router.refresh();
      } else {
        toast.error(res.error ?? "Erro.");
        router.refresh();
      }
    });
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

  const byId = useMemo(() => {
    const m = new Map<string, No>();
    for (const n of nodes) m.set(n.id, n);
    return m;
  }, [nodes]);

  // Só os saltos a mostrar (todos, ou só a banda escolhida).
  const visiveis = useMemo(
    () => (bandaSel === null ? nodes : nodes.filter((n) => n.mortais === bandaSel)),
    [nodes, bandaSel],
  );
  const visiveisIds = useMemo(
    () => new Set(visiveis.map((n) => n.id)),
    [visiveis],
  );

  // Bandas por nº de mortais; dentro de cada banda, linhas por tier.
  const bandas = useMemo(() => {
    const bm = new Map<number, No[]>();
    for (const n of visiveis) {
      if (!bm.has(n.mortais)) bm.set(n.mortais, []);
      bm.get(n.mortais)!.push(n);
    }
    return [...bm.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([mortais, ns]) => {
        const tm = new Map<number, No[]>();
        for (const n of ns) {
          if (!tm.has(n.tier)) tm.set(n.tier, []);
          tm.get(n.tier)!.push(n);
        }
        const linhas = [...tm.entries()]
          .sort((a, b) => a[0] - b[0])
          .map(([tier, es]) => ({ tier, nos: es.sort((x, y) => x.dd - y.dd) }));
        return { mortais, linhas };
      });
  }, [visiveis]);

  const bandasPresentes = useMemo(() => {
    const s = new Set(nodes.map((n) => n.mortais));
    return [...s].sort((a, b) => a - b);
  }, [nodes]);

  const selNo = sel ? (byId.get(sel) ?? null) : null;
  const desbloqueia = useMemo(
    () => (sel ? nodes.filter((n) => n.preRequisitos.includes(sel)) : []),
    [nodes, sel],
  );

  // Linhagem completa: montante (pré-requisitos) + jusante (desbloqueia).
  const linhagem = useCallback(
    (id: string): Set<string> => {
      const down = new Map<string, string[]>();
      for (const n of nodes)
        for (const p of n.preRequisitos) {
          if (!down.has(p)) down.set(p, []);
          down.get(p)!.push(n.id);
        }
      const set = new Set<string>([id]);
      const su = [id];
      while (su.length) {
        const x = su.pop()!;
        for (const p of byId.get(x)?.preRequisitos ?? [])
          if (!set.has(p)) {
            set.add(p);
            su.push(p);
          }
      }
      const sd = [id];
      while (sd.length) {
        const x = sd.pop()!;
        for (const d of down.get(x) ?? [])
          if (!set.has(d)) {
            set.add(d);
            sd.push(d);
          }
      }
      return set;
    },
    [nodes, byId],
  );

  function selecionar(id: string) {
    setSel(id);
    setFocoSet(linhagem(id));
  }
  function verTudo() {
    setSel(null);
    setFocoSet(null);
  }

  // --- Conectores (SVG, sem zoom) --------------------------------------
  const contentRef = useRef<HTMLDivElement>(null);
  const nodeRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const [geo, setGeo] = useState<{
    edges: { id: string; d: string; from: string; to: string }[];
    w: number;
    h: number;
  }>({ edges: [], w: 0, h: 0 });

  const medir = useCallback(() => {
    const ct = contentRef.current;
    if (!ct) return;
    const cr = ct.getBoundingClientRect();
    const pos = new Map<string, { cx: number; top: number; bottom: number }>();
    for (const n of visiveis) {
      const el = nodeRefs.current.get(n.id);
      if (!el) continue;
      const r = el.getBoundingClientRect();
      pos.set(n.id, {
        cx: r.left - cr.left + r.width / 2,
        top: r.top - cr.top,
        bottom: r.bottom - cr.top,
      });
    }
    const edges: { id: string; d: string; from: string; to: string }[] = [];
    for (const n of visiveis) {
      const to = pos.get(n.id);
      if (!to) continue;
      for (const preId of n.preRequisitos) {
        if (!visiveisIds.has(preId)) continue;
        const from = pos.get(preId);
        if (!from) continue;
        const x1 = from.cx;
        const y1 = from.bottom;
        const x2 = to.cx;
        const y2 = to.top;
        const my = (y1 + y2) / 2;
        edges.push({
          id: `${preId}-${n.id}`,
          d: `M ${x1},${y1} C ${x1},${my} ${x2},${my} ${x2},${y2}`,
          from: preId,
          to: n.id,
        });
      }
    }
    setGeo({ edges, w: ct.scrollWidth, h: ct.scrollHeight });
  }, [visiveis, visiveisIds]);

  useLayoutEffect(() => {
    medir();
    const ct = contentRef.current;
    if (!ct) return;
    const ro = new ResizeObserver(() => medir());
    ro.observe(ct);
    const fonts = (document as unknown as { fonts?: { ready: Promise<unknown> } })
      .fonts;
    fonts?.ready.then(() => medir());
    window.addEventListener("resize", medir);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", medir);
    };
  }, [medir]);

  // --- Arrastar de um card para outro = ligar; clicar sem mexer = selecionar
  const [ligando, setLigando] = useState(false);
  const [pt, setPt] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const dragRef = useRef<{
    fromId: string;
    x0: number;
    y0: number;
    moved: boolean;
  } | null>(null);

  function onCardDown(id: string, e: React.PointerEvent) {
    if (e.button !== 0) return;
    // Impede o Safari de iniciar seleção/arrasto nativo (que rouba o pointermove).
    e.preventDefault();
    const d = { fromId: id, x0: e.clientX, y0: e.clientY, moved: false };
    dragRef.current = d;

    const move = (ev: PointerEvent) => {
      if (!d.moved) {
        if (Math.hypot(ev.clientX - d.x0, ev.clientY - d.y0) < 4) return;
        d.moved = true;
        setLigando(true);
      }
      const ct = contentRef.current;
      if (!ct) return;
      const rect = ct.getBoundingClientRect();
      setPt({ x: ev.clientX - rect.left, y: ev.clientY - rect.top });
    };
    const finish = (ev: PointerEvent) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", finish);
      window.removeEventListener("pointercancel", finish);
      dragRef.current = null;
      setLigando(false);
      if (d.moved) {
        const el = document.elementFromPoint(
          ev.clientX,
          ev.clientY,
        ) as HTMLElement | null;
        const card = el?.closest("[data-noid]") as HTMLElement | null;
        const toId = card?.getAttribute("data-noid") ?? null;
        if (toId && toId !== d.fromId) ligarOtim(toId, d.fromId);
      } else {
        selecionar(d.fromId);
      }
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", finish);
    window.addEventListener("pointercancel", finish);
  }

  const candidatosPre = selNo
    ? nodes.filter(
        (n) => n.id !== selNo.id && !selNo.preRequisitos.includes(n.id),
      )
    : [];
  const candidatosDesbloqueia = selNo
    ? nodes.filter(
        (n) => n.id !== selNo.id && !n.preRequisitos.includes(selNo.id),
      )
    : [];

  return (
    <div>
      <PageHeader
        title="Árvore de saltos"
        description="Constrói o fluxograma: bandas por nº de mortais, ligações entre saltos"
      >
        <Button onClick={() => setAddOpen(true)}>
          <Plus className="size-4" /> Adicionar salto
        </Button>
      </PageHeader>

      {/* Mostrar banda (nº de mortais) */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <span className="font-mono text-[9px] uppercase tracking-wide text-muted-foreground">
          Mostrar:
        </span>
        <Button
          variant={bandaSel === null ? "default" : "outline"}
          size="sm"
          onClick={() => setBandaSel(null)}
        >
          Toda a árvore
        </Button>
        {bandasPresentes.map((m) => (
          <Button
            key={m}
            variant={bandaSel === m ? "default" : "outline"}
            size="sm"
            onClick={() => setBandaSel(m)}
          >
            {mortaisLabel(m)}
          </Button>
        ))}
        {focoSet && (
          <Button
            variant="ghost"
            size="sm"
            onClick={verTudo}
            className="ml-auto"
          >
            <X className="size-3.5" /> Limpar foco
          </Button>
        )}
      </div>

      <div style={{ display: "flex", gap: 16, alignItems: "flex-start" }}>
        {/* Árvore */}
        <div
          style={{ flex: "1 1 0", minWidth: 0, overflowX: "auto" }}
          onClick={(e) => {
            const t = e.target as HTMLElement;
            if (!t.closest("[data-noid]")) verTudo();
          }}
        >
          {visiveis.length === 0 ? (
            <div className="flex flex-col items-center gap-3 rounded-[14px] border border-dashed border-line bg-card p-10 text-center text-sm text-muted-foreground">
              <p>
                {nodes.length === 0
                  ? "A árvore está vazia."
                  : "Sem saltos nesta banda."}
              </p>
              <Button onClick={() => setAddOpen(true)}>
                <Plus className="size-4" /> Adicionar salto à árvore
              </Button>
            </div>
          ) : (
            <div
              ref={contentRef}
              style={{
                position: "relative",
                width: "max-content",
                margin: "0 auto",
                paddingTop: 8,
                paddingBottom: 24,
                userSelect: "none",
                WebkitUserSelect: "none",
                touchAction: "none",
              }}
            >
              <svg
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  pointerEvents: "none",
                }}
                width={geo.w}
                height={geo.h}
              >
                <style
                  dangerouslySetInnerHTML={{
                    __html: "@keyframes arvoreFlow{to{stroke-dashoffset:-28}}",
                  }}
                />
                {geo.edges.map((e) => {
                  const direto =
                    sel !== null && (e.from === sel || e.to === sel);
                  const chain =
                    !focoSet || (focoSet.has(e.from) && focoSet.has(e.to));
                  const ativo = direto || chain;
                  return (
                    <path
                      key={e.id}
                      d={e.d}
                      fill="none"
                      strokeLinecap="round"
                      stroke={
                        direto
                          ? COR_EDGE_GOLD
                          : chain
                            ? COR_EDGE_NEON
                            : COR_EDGE_DIM
                      }
                      strokeWidth={direto ? 3 : chain ? 2.5 : 1.5}
                      strokeDasharray={ativo ? "7 7" : undefined}
                      opacity={direto ? 1 : chain ? (focoSet ? 1 : 0.92) : 0.2}
                      style={
                        ativo
                          ? { animation: "arvoreFlow .7s linear infinite" }
                          : undefined
                      }
                    />
                  );
                })}
                {ligando &&
                  (() => {
                    const fromId = dragRef.current?.fromId;
                    const el = fromId ? nodeRefs.current.get(fromId) : null;
                    const ct = contentRef.current;
                    if (!el || !ct) return null;
                    const cr = ct.getBoundingClientRect();
                    const r = el.getBoundingClientRect();
                    const x1 = r.left - cr.left + r.width / 2;
                    const y1 = r.bottom - cr.top;
                    const x2 = pt.x;
                    const y2 = pt.y;
                    const my = (y1 + y2) / 2;
                    return (
                      <path
                        d={`M ${x1},${y1} C ${x1},${my} ${x2},${my} ${x2},${y2}`}
                        fill="none"
                        stroke="var(--eq-gold)"
                        strokeWidth={2.5}
                        strokeDasharray="6 5"
                        strokeLinecap="round"
                      />
                    );
                  })()}
              </svg>
              <div
                style={{
                  position: "relative",
                  display: "flex",
                  flexDirection: "column",
                  gap: 74,
                  alignItems: "center",
                }}
              >
                {bandas.map((b) => {
                  const cor = bandaCor(b.mortais);
                  return (
                  <div
                    key={b.mortais}
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: 56,
                      alignItems: "center",
                      padding: "30px 34px 36px",
                      borderRadius: 22,
                      border: `1.5px solid color-mix(in srgb, ${cor} 30%, var(--line))`,
                      background: `color-mix(in srgb, ${cor} 6%, transparent)`,
                    }}
                  >
                    <span
                      className="rounded-full border px-4 py-1 font-mono text-[10px] font-semibold uppercase tracking-[2px]"
                      style={{
                        color: cor,
                        borderColor: `color-mix(in srgb, ${cor} 45%, transparent)`,
                        background: "var(--card)",
                      }}
                    >
                      {mortaisLabel(b.mortais)}
                    </span>
                    {b.linhas.map((linha) => (
                      <div
                        key={linha.tier}
                        style={{
                          display: "flex",
                          gap: 30,
                          justifyContent: "center",
                          flexWrap: "nowrap",
                        }}
                      >
                        {linha.nos.map((n) => (
                          <NoCard
                            key={n.id}
                            no={n}
                            selecionado={sel === n.id}
                            apagado={!!focoSet && !focoSet.has(n.id)}
                            ligando={ligando}
                            onPointerDownCard={(e) => onCardDown(n.id, e)}
                            innerRef={(el) => {
                              if (el) nodeRefs.current.set(n.id, el);
                              else nodeRefs.current.delete(n.id);
                            }}
                          />
                        ))}
                      </div>
                    ))}
                  </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Inspetor */}
        <div
          className="rounded-[14px] border border-line bg-card p-4"
          style={{ width: 300, flexGrow: 0, flexShrink: 0 }}
        >
          {!selNo ? (
            <div className="flex flex-col gap-4">
              <div className="font-mono text-[9px] uppercase tracking-wide text-muted-foreground">
                Detalhe do salto
              </div>
              <p className="text-[12px] leading-relaxed text-muted-foreground">
                Clica num salto para ver a sua linhagem (acende o caminho
                completo) e editar família, banda, nível e ligações.
              </p>
              <Button onClick={() => setAddOpen(true)} variant="outline">
                <Plus className="size-4" /> Adicionar salto à árvore
              </Button>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[9px] uppercase tracking-wide text-muted-foreground">
                  Detalhe do salto
                </span>
                <button
                  type="button"
                  onClick={verTudo}
                  className="font-mono text-[9px] uppercase tracking-wide text-muted-foreground hover:text-foreground"
                >
                  ver tudo
                </button>
              </div>
              <div className="flex items-center gap-3">
                <span
                  className="font-display flex size-12 shrink-0 items-center justify-center rounded-[11px] border text-[17px]"
                  style={{
                    borderColor: FAMILIA_SALTO_COR[selNo.familia],
                    color: FAMILIA_SALTO_COR[selNo.familia],
                  }}
                >
                  {selNo.codigoFIG}
                </span>
                <div className="min-w-0">
                  <div className="text-[15px] font-bold leading-tight">
                    {selNo.nome}
                  </div>
                  <div className="mt-1 flex items-center gap-1.5">
                    <span
                      className="size-2 rounded-sm"
                      style={{ background: FAMILIA_SALTO_COR[selNo.familia] }}
                    />
                    <span className="font-mono text-[9px] text-muted-foreground">
                      {FAMILIA_SALTO_LABEL[selNo.familia]} ·{" "}
                      {mortaisLabel(selNo.mortais)} · DD {selNo.dd.toFixed(1)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 border-t border-line pt-3">
                <div className="grid gap-1.5">
                  <Label className="text-[11px]">Família</Label>
                  <Select
                    items={FAMILIAS_SALTO.map((f) => ({
                      value: f,
                      label: FAMILIA_SALTO_LABEL[f],
                    }))}
                    value={selNo.familia}
                    onValueChange={(v) =>
                      v && run(() => atualizarNoArvore(selNo.id, { familia: v }))
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {FAMILIAS_SALTO.map((f) => (
                        <SelectItem key={f} value={f}>
                          {FAMILIA_SALTO_LABEL[f]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid gap-1.5">
                  <Label className="text-[11px]">Nº de mortais</Label>
                  <Select
                    items={MORTAIS.map((m) => ({
                      value: String(m),
                      label: mortaisLabel(m),
                    }))}
                    value={String(selNo.mortais)}
                    onValueChange={(v) =>
                      v &&
                      run(() =>
                        atualizarNoArvore(selNo.id, { mortais: Number(v) }),
                      )
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {MORTAIS.map((m) => (
                        <SelectItem key={m} value={String(m)}>
                          {mortaisLabel(m)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="col-span-2 grid gap-1.5">
                  <Label className="text-[11px]">
                    Dificuldade dentro da banda
                  </Label>
                  <Input
                    type="number"
                    min={0}
                    max={20}
                    defaultValue={selNo.tier}
                    key={`tier-${selNo.id}-${selNo.tier}`}
                    onBlur={(e) => {
                      const t = Math.min(
                        20,
                        Math.max(0, parseInt(e.target.value, 10)),
                      );
                      if (!Number.isNaN(t) && t !== selNo.tier)
                        run(() => atualizarNoArvore(selNo.id, { tier: t }));
                    }}
                  />
                </div>
              </div>

              <LigacoesEditor
                titulo="Pré-requisitos (antes)"
                vazio="Salto de base — sem pré-requisitos."
                itens={selNo.preRequisitos
                  .map((pid) => byId.get(pid))
                  .filter((x): x is No => !!x)}
                candidatos={candidatosPre}
                onSelecionar={selecionar}
                onAdd={(id) => ligarOtim(selNo.id, id)}
                onRemove={(id) => desligarOtim(selNo.id, id)}
                placeholder="+ adicionar pré-requisito"
              />

              <LigacoesEditor
                titulo="Desbloqueia (depois)"
                vazio="Não desbloqueia nenhum salto."
                itens={desbloqueia}
                candidatos={candidatosDesbloqueia}
                onSelecionar={selecionar}
                onAdd={(id) => ligarOtim(id, selNo.id)}
                onRemove={(id) => desligarOtim(id, selNo.id)}
                placeholder="+ adicionar salto que desbloqueia"
              />

              <Link
                href={`/aprendizagem?salto=${selNo.id}`}
                className="font-black-eq flex h-10 items-center justify-center gap-2 rounded-[10px] bg-gradient-to-r from-neon to-[var(--eq-green)] text-[12px] tracking-wide text-[#06120c] shadow-[0_0_14px_var(--eq-glow)]"
              >
                <Play className="size-4" /> Ver fluxo de aprendizagem
              </Link>

              <button
                type="button"
                onClick={() => {
                  if (confirm(`Remover "${selNo.nome}" da árvore?`)) {
                    run(
                      () => removerSaltoArvore(selNo.id),
                      "Removido da árvore.",
                    );
                    verTudo();
                  }
                }}
                className="flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground hover:text-destructive"
              >
                <Trash2 className="size-3.5" /> Remover da árvore
              </button>
            </div>
          )}
        </div>
      </div>

      <AdicionarDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        catalogo={catalogo}
        pending={pending}
        onAdd={(saltoId, familia, mortais, tier) => {
          run(
            () => adicionarSaltoArvore(saltoId, { familia, mortais, tier }),
            "Salto adicionado à árvore.",
          );
          setAddOpen(false);
        }}
      />
    </div>
  );
}

function LigacoesEditor({
  titulo,
  vazio,
  itens,
  candidatos,
  onSelecionar,
  onAdd,
  onRemove,
  placeholder,
}: {
  titulo: string;
  vazio: string;
  itens: No[];
  candidatos: No[];
  onSelecionar: (id: string) => void;
  onAdd: (id: string) => void;
  onRemove: (id: string) => void;
  placeholder: string;
}) {
  return (
    <div className="border-t border-line pt-3">
      <div className="mb-2 font-mono text-[8.5px] uppercase tracking-wide text-muted-foreground">
        {titulo}
      </div>
      <div className="flex flex-col gap-1.5">
        {itens.length === 0 && (
          <p className="rounded-[9px] border border-dashed border-line px-2.5 py-2 text-[11px] text-muted-foreground">
            {vazio}
          </p>
        )}
        {itens.map((p) => (
          <div
            key={p.id}
            className="flex items-center gap-2 rounded-[9px] border border-line px-2.5 py-1.5"
          >
            <button
              type="button"
              onClick={() => onSelecionar(p.id)}
              className="flex min-w-0 flex-1 items-center gap-2 text-left"
            >
              <span className="w-9 shrink-0 font-mono text-[10px] text-muted-foreground">
                {p.codigoFIG}
              </span>
              <span className="min-w-0 flex-1 truncate text-[12px] font-semibold">
                {p.nome}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onRemove(p.id)}
              className="shrink-0 text-muted-foreground/60 hover:text-destructive"
              aria-label="Remover"
            >
              <X className="size-3.5" />
            </button>
          </div>
        ))}
      </div>
      {candidatos.length > 0 && (
        <div className="mt-2">
          <Select
            items={candidatos.map((n) => ({
              value: n.id,
              label: `${n.codigoFIG} · ${n.nome}`,
            }))}
            value={""}
            onValueChange={(v) => v && onAdd(v)}
          >
            <SelectTrigger>
              <SelectValue placeholder={placeholder} />
            </SelectTrigger>
            <SelectContent>
              {candidatos.map((n) => (
                <SelectItem key={n.id} value={n.id}>
                  {n.codigoFIG} · {n.nome}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
    </div>
  );
}

function NoCard({
  no,
  selecionado,
  apagado,
  ligando,
  onPointerDownCard,
  innerRef,
}: {
  no: No;
  selecionado: boolean;
  apagado: boolean;
  ligando: boolean;
  onPointerDownCard: (e: React.PointerEvent) => void;
  innerRef: (el: HTMLDivElement | null) => void;
}) {
  const fam = FAMILIA_SALTO_COR[no.familia] ?? "var(--eq-green)";
  return (
    <div
      ref={innerRef}
      data-noid={no.id}
      onPointerDown={onPointerDownCard}
      className="group relative cursor-pointer select-none rounded-[14px] bg-card transition-all hover:-translate-y-0.5"
      style={{
        width: NODE_W,
        opacity: apagado ? 0.16 : 1,
        border: `1.5px solid ${
          selecionado
            ? "var(--eq-neon)"
            : `color-mix(in srgb, ${fam} 38%, var(--line))`
        }`,
        boxShadow: selecionado
          ? "0 0 0 2px var(--eq-green), 0 0 16px var(--eq-glow)"
          : "0 1px 3px rgba(0,0,0,.06)",
        outline: ligando
          ? "1.5px dashed color-mix(in srgb, var(--eq-gold) 65%, transparent)"
          : undefined,
        outlineOffset: 2,
        touchAction: "none",
      }}
    >
      {/* faixa da família */}
      <span
        style={{
          position: "absolute",
          left: 0,
          top: 10,
          bottom: 10,
          width: 4,
          borderRadius: 4,
          background: fam,
        }}
      />
      <div className="py-3 pl-4 pr-3">
        <div className="flex items-start justify-between gap-2">
          <span className="font-display text-[19px] leading-none">
            {no.codigoFIG}
          </span>
          <span
            className="rounded-md px-1.5 py-0.5 font-mono text-[8px] font-semibold uppercase tracking-wide"
            style={{
              background: `color-mix(in srgb, ${fam} 14%, transparent)`,
              color: fam,
            }}
          >
            DD {no.dd.toFixed(1)}
          </span>
        </div>
        <div className="mt-2 text-[12.5px] font-semibold leading-tight">
          {no.nome}
        </div>
        <div className="mt-2.5 flex items-center gap-1.5">
          <span
            className="size-2 rounded-[3px]"
            style={{ background: fam }}
          />
          <span className="font-mono text-[8px] uppercase tracking-[0.6px] text-muted-foreground">
            {FAMILIA_SALTO_LABEL[no.familia]}
          </span>
        </div>
      </div>

    </div>
  );
}

function AdicionarDialog({
  open,
  onOpenChange,
  catalogo,
  pending,
  onAdd,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  catalogo: CatItem[];
  pending: boolean;
  onAdd: (
    saltoId: string,
    familia: string,
    mortais: number,
    tier: number,
  ) => void;
}) {
  const [q, setQ] = useState("");
  const [escolhido, setEscolhido] = useState<CatItem | null>(null);
  const [familia, setFamilia] = useState<string>("FRENTE");
  const [mortais, setMortais] = useState("1");
  const [tier, setTier] = useState("0");

  const filtrados = useMemo(() => {
    const s = q.trim().toLowerCase();
    const base = s
      ? catalogo.filter((c) =>
          `${c.codigoFIG} ${c.nome} ${c.grupo}`.toLowerCase().includes(s),
        )
      : catalogo;
    return base.slice(0, 8);
  }, [catalogo, q]);

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        onOpenChange(v);
        if (!v) {
          setEscolhido(null);
          setQ("");
        }
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Adicionar salto à árvore</DialogTitle>
        </DialogHeader>
        {!escolhido ? (
          <>
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                autoFocus
                placeholder="Nome, código ou grupo..."
                value={q}
                onChange={(e) => setQ(e.target.value)}
                className="pl-8"
              />
            </div>
            <div
              className="overflow-y-auto rounded-md border p-1"
              style={{ maxHeight: "45vh" }}
            >
              {filtrados.length === 0 ? (
                <p className="p-4 text-center text-sm text-muted-foreground">
                  Sem saltos disponíveis (todos já estão na árvore).
                </p>
              ) : (
                filtrados.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setEscolhido(c);
                      // Pré-preenche a banda com a sugestão do catálogo.
                      setMortais(String(bandaSugerida(c.quartosMortal)));
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left hover:bg-accent"
                  >
                    <span className="w-9 shrink-0 font-mono text-[11px] font-semibold text-neon-ink">
                      {c.codigoFIG}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[12.5px] font-semibold">
                      {c.nome}
                    </span>
                  </button>
                ))
              )}
            </div>
          </>
        ) : (
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-2.5 rounded-lg border border-line p-2.5">
              <span className="w-9 shrink-0 font-mono text-[11px] font-semibold text-neon-ink">
                {escolhido.codigoFIG}
              </span>
              <span className="flex-1 text-[13px] font-semibold">
                {escolhido.nome}
              </span>
              <button
                type="button"
                onClick={() => setEscolhido(null)}
                className="text-muted-foreground hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="grid gap-1.5">
                <Label>Família</Label>
                <Select
                  items={FAMILIAS_SALTO.map((f) => ({
                    value: f,
                    label: FAMILIA_SALTO_LABEL[f],
                  }))}
                  value={familia}
                  onValueChange={(v) => setFamilia(v ?? "FRENTE")}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {FAMILIAS_SALTO.map((f) => (
                      <SelectItem key={f} value={f}>
                        {FAMILIA_SALTO_LABEL[f]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-1.5">
                <Label>Mortais</Label>
                <Select
                  items={MORTAIS.map((m) => ({
                    value: String(m),
                    label: mortaisLabel(m),
                  }))}
                  value={mortais}
                  onValueChange={(v) => setMortais(v ?? "1")}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {MORTAIS.map((m) => (
                      <SelectItem key={m} value={String(m)}>
                        {mortaisLabel(m)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-1.5">
                <Label>Dificuldade</Label>
                <Input
                  type="number"
                  min={0}
                  max={20}
                  value={tier}
                  onChange={(e) => setTier(e.target.value)}
                />
              </div>
            </div>
            {parseInt(mortais, 10) !== bandaSugerida(escolhido.quartosMortal) && (
              <p className="text-[11.5px] text-amber-600 dark:text-amber-500">
                Atenção: pelo catálogo ({escolhido.quartosMortal}/4 de mortal)
                este salto pertence à banda{" "}
                {mortaisLabel(bandaSugerida(escolhido.quartosMortal))}. Podes
                guardar na mesma.
              </p>
            )}
            <Button
              disabled={pending}
              onClick={() => {
                onAdd(
                  escolhido.id,
                  familia,
                  Math.max(0, parseInt(mortais, 10) || 0),
                  Math.min(20, Math.max(0, parseInt(tier, 10) || 0)),
                );
                // limpa o estado para a próxima adição (o fecho via onAdd não
                // passa pelo onOpenChange do Dialog)
                setEscolhido(null);
                setQ("");
                setFamilia("FRENTE");
                setMortais("1");
                setTier("0");
              }}
            >
              Adicionar à árvore
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
