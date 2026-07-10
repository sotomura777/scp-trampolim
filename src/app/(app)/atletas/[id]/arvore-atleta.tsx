"use client";

import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";
import { Lock, Unlock, Check, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { FAMILIA_SALTO_LABEL, FAMILIA_SALTO_COR } from "@/lib/labels";
import { definirDesbloqueioArvore } from "./actions";

type Estado = "done" | "avail" | "locked";
type No = {
  id: string;
  codigoFIG: string;
  nome: string;
  familia: string;
  mortais: number;
  tier: number;
  dd: number;
  preRequisitos: string[];
  st: Estado;
};

const NODE_W = 178;
const COR_NEON = "var(--eq-neon)";
const COR_DIM = "#9ca3af";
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

export function ArvoreAtleta({
  atletaId,
  nodes,
  dominadosTotal,
}: {
  atletaId: string;
  nodes: No[];
  dominadosTotal: number;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [sel, setSel] = useState<string | null>(null);
  const [focoSet, setFocoSet] = useState<Set<string> | null>(null);
  const [bandaSel, setBandaSel] = useState<number | null>(null);

  function alternar(saltoId: string, desbloquear: boolean) {
    startTransition(async () => {
      const res = await definirDesbloqueioArvore(atletaId, saltoId, desbloquear);
      if (res.ok) {
        toast.success(desbloquear ? "Salto desbloqueado." : "Salto bloqueado.");
        router.refresh();
      } else toast.error(res.error ?? "Erro.");
    });
  }

  const byId = useMemo(() => {
    const m = new Map<string, No>();
    for (const n of nodes) m.set(n.id, n);
    return m;
  }, [nodes]);

  const visiveis = useMemo(
    () =>
      bandaSel === null ? nodes : nodes.filter((n) => n.mortais === bandaSel),
    [nodes, bandaSel],
  );
  const visiveisIds = useMemo(
    () => new Set(visiveis.map((n) => n.id)),
    [visiveis],
  );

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
  function limpar() {
    setSel(null);
    setFocoSet(null);
  }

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

  if (nodes.length === 0) {
    return (
      <div className="rounded-[14px] border border-dashed border-line bg-card p-10 text-center text-sm text-muted-foreground">
        Ainda não há árvore de saltos definida. Cria-a na secção “Árvore de
        saltos”.
      </div>
    );
  }

  return (
    <div>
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
        <span className="ml-auto flex h-8 items-center rounded-md border border-line bg-card px-3 font-mono text-[10px] text-muted-foreground">
          {dominadosTotal}/{nodes.length} dominados
        </span>
      </div>

      <div style={{ display: "flex", gap: 16, alignItems: "flex-start" }}>
        <div
          style={{ flex: "1 1 0", minWidth: 0, overflowX: "auto" }}
          onClick={(e) => {
            const t = e.target as HTMLElement;
            if (!t.closest("[data-noid]")) limpar();
          }}
        >
          <div
            ref={contentRef}
            style={{
              position: "relative",
              width: "max-content",
              margin: "0 auto",
              paddingTop: 8,
              paddingBottom: 24,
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
                  __html: "@keyframes arvAtletaFlow{to{stroke-dashoffset:-28}}",
                }}
              />
              {geo.edges.map((e) => {
                const srcDone = byId.get(e.from)?.st === "done";
                const ativo = focoSet
                  ? focoSet.has(e.from) && focoSet.has(e.to)
                  : srcDone;
                return (
                  <path
                    key={e.id}
                    d={e.d}
                    fill="none"
                    strokeLinecap="round"
                    stroke={ativo ? COR_NEON : COR_DIM}
                    strokeWidth={ativo ? 2.5 : 1.5}
                    strokeDasharray={ativo ? "7 7" : undefined}
                    opacity={ativo ? 1 : focoSet ? 0.1 : 0.35}
                    style={
                      ativo
                        ? { animation: "arvAtletaFlow .7s linear infinite" }
                        : undefined
                    }
                  />
                );
              })}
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
                        <NoCardAtleta
                          key={n.id}
                          no={n}
                          selecionado={sel === n.id}
                          apagado={!!focoSet && !focoSet.has(n.id)}
                          onClick={() => selecionar(n.id)}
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
        </div>

        {/* Inspetor (leitura) */}
        <div
          className="rounded-[14px] border border-line bg-card p-4"
          style={{ width: 280, flexGrow: 0, flexShrink: 0 }}
        >
          {!selNo ? (
            <div className="flex flex-col gap-3">
              <div className="font-mono text-[9px] uppercase tracking-wide text-muted-foreground">
                Detalhe do salto
              </div>
              <p className="text-[12px] leading-relaxed text-muted-foreground">
                Clica num salto para ver a linhagem e os pré-requisitos.
              </p>
              <div className="mt-1 flex flex-col gap-2 border-t border-line pt-3">
                <Leg cor="var(--eq-green)" label="Dominado" cheio />
                <Leg cor="var(--eq-gold)" label="Disponível" />
                <Leg cor={COR_DIM} label="Bloqueado" />
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[9px] uppercase tracking-wide text-muted-foreground">
                  Detalhe do salto
                </span>
                <button
                  type="button"
                  onClick={limpar}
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
                  <div className="mt-1 font-mono text-[9px] text-muted-foreground">
                    {FAMILIA_SALTO_LABEL[selNo.familia]} ·{" "}
                    {mortaisLabel(selNo.mortais)} · DD {selNo.dd.toFixed(1)}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <ChipEstado st={selNo.st} />
                {selNo.st === "done" ? (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={pending}
                    onClick={() => alternar(selNo.id, false)}
                  >
                    <Lock className="size-3.5" /> Bloquear
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    disabled={pending}
                    onClick={() => alternar(selNo.id, true)}
                  >
                    <Unlock className="size-3.5" /> Desbloquear
                  </Button>
                )}
              </div>

              <div className="border-t border-line pt-3">
                <div className="mb-2 font-mono text-[8.5px] uppercase tracking-wide text-muted-foreground">
                  Pré-requisitos
                </div>
                <div className="flex flex-col gap-1.5">
                  {selNo.preRequisitos.length === 0 && (
                    <p className="rounded-[9px] border border-dashed border-line px-2.5 py-2 text-[11px] text-muted-foreground">
                      Salto de base — sem pré-requisitos.
                    </p>
                  )}
                  {selNo.preRequisitos.map((pid) => {
                    const p = byId.get(pid);
                    if (!p) return null;
                    return (
                      <button
                        key={pid}
                        type="button"
                        onClick={() => selecionar(pid)}
                        className="flex items-center gap-2 rounded-[9px] border border-line px-2.5 py-1.5 text-left"
                      >
                        <span
                          className={cn(
                            "flex size-4 shrink-0 items-center justify-center rounded-[5px] border",
                            p.st === "done"
                              ? "border-neon bg-neon"
                              : "border-line",
                          )}
                        >
                          {p.st === "done" && (
                            <Check className="size-3 text-[#06120c]" />
                          )}
                        </span>
                        <span className="w-9 shrink-0 font-mono text-[10px] text-muted-foreground">
                          {p.codigoFIG}
                        </span>
                        <span className="min-w-0 flex-1 truncate text-[12px] font-semibold">
                          {p.nome}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <Link
                href={`/aprendizagem?salto=${selNo.id}&voltarAtleta=${atletaId}`}
                className="font-black-eq flex h-10 items-center justify-center gap-2 rounded-[10px] bg-gradient-to-r from-neon to-[var(--eq-green)] text-[12px] tracking-wide text-[#06120c] shadow-[0_0_14px_var(--eq-glow)]"
              >
                <Play className="size-4" /> Ver fluxo de aprendizagem
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Leg({
  cor,
  label,
  cheio,
}: {
  cor: string;
  label: string;
  cheio?: boolean;
}) {
  return (
    <div className="flex items-center gap-2 text-[11.5px] text-muted-foreground">
      <span
        className="size-3.5 rounded-[4px]"
        style={cheio ? { background: cor } : { border: `1.5px solid ${cor}` }}
      />
      {label}
    </div>
  );
}

function ChipEstado({ st }: { st: Estado }) {
  const m =
    st === "done"
      ? { label: "Dominado", cls: "bg-neon/15 text-neon-ink" }
      : st === "avail"
        ? { label: "Disponível", cls: "bg-gold/15 text-gold" }
        : { label: "Bloqueado", cls: "bg-muted text-muted-foreground" };
  return (
    <span
      className={cn(
        "w-fit rounded-md px-2.5 py-1 font-mono text-[9px] uppercase tracking-wide",
        m.cls,
      )}
    >
      {m.label}
    </span>
  );
}

function NoCardAtleta({
  no,
  selecionado,
  apagado,
  onClick,
  innerRef,
}: {
  no: No;
  selecionado: boolean;
  apagado: boolean;
  onClick: () => void;
  innerRef: (el: HTMLDivElement | null) => void;
}) {
  const fam = FAMILIA_SALTO_COR[no.familia] ?? "var(--eq-green)";
  const done = no.st === "done";
  const avail = no.st === "avail";
  const borda = selecionado
    ? "var(--eq-neon)"
    : done
      ? "var(--eq-green)"
      : avail
        ? "var(--eq-gold)"
        : `color-mix(in srgb, ${fam} 30%, var(--line))`;
  const fundo = done
    ? "color-mix(in srgb, var(--eq-green) 13%, var(--card))"
    : avail
      ? "color-mix(in srgb, var(--eq-gold) 9%, var(--card))"
      : "var(--card)";
  return (
    <div
      ref={innerRef}
      data-noid={no.id}
      onClick={onClick}
      className="relative cursor-pointer rounded-[14px] transition-all"
      style={{
        width: NODE_W,
        opacity: apagado ? 0.16 : no.st === "locked" ? 0.72 : 1,
        background: fundo,
        border: `1.5px solid ${borda}`,
        boxShadow: selecionado
          ? "0 0 0 2px var(--eq-green), 0 0 16px var(--eq-glow)"
          : "0 1px 3px rgba(0,0,0,.06)",
      }}
    >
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
        <div className="flex items-start gap-2">
          <span
            className={cn(
              "flex size-6 shrink-0 items-center justify-center rounded-[7px] border",
              done
                ? "border-neon bg-neon text-[#06120c]"
                : avail
                  ? "border-gold/50 bg-gold/10 text-gold"
                  : "border-line bg-muted text-muted-foreground",
            )}
          >
            {done ? (
              <Check className="size-3.5" strokeWidth={3} />
            ) : avail ? (
              <Unlock className="size-3" />
            ) : (
              <Lock className="size-3" />
            )}
          </span>
          <div className="min-w-0 flex-1">
            <span className="font-display text-[17px] leading-none">
              {no.codigoFIG}
            </span>
          </div>
          <span
            className="rounded-md px-1.5 py-0.5 font-mono text-[8px] font-semibold uppercase"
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
        <div className="mt-2 flex items-center gap-1.5">
          <span className="size-2 rounded-[3px]" style={{ background: fam }} />
          <span className="font-mono text-[8px] uppercase tracking-[0.6px] text-muted-foreground">
            {FAMILIA_SALTO_LABEL[no.familia]}
          </span>
        </div>
      </div>
    </div>
  );
}
