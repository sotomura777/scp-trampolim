"use client";

import { useState, useTransition } from "react";
import dynamic from "next/dynamic";
import { toast } from "sonner";
import { SlidersHorizontal } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { guardarLimitesSobrecarga } from "./sobrecarga-actions";

const GraficoBarras = dynamic(
  () => import("@/components/grafico-barras").then((m) => m.GraficoBarras),
  { ssr: false, loading: () => <p className="text-sm text-muted-foreground">A carregar…</p> },
);

export type SobrecargaAtleta = {
  nome: string;
  saltosSemana: number;
  saltosMes: number;
  volumeSemana: number;
  volumeMes: number;
  racio: number | null;
};

type Periodo = "semana" | "mes";
type Metrica = "carga" | "saltos" | "racio";
type Par = { laranja: number | null; vermelho: number | null };
export type LimitesSobrecarga = Record<string, Par>;

const VERDE = "#006633";
const GOLD = "#d4af37";
const LARANJA = "#f59e0b";
const VERMELHO = "#dc2626";

const PAR_VAZIO: Par = { laranja: null, vermelho: null };

// Valores-padrão sugeridos (o treinador pode ajustar). O rácio agudo:crónico
// segue a referência habitual (1.3 atenção, 1.5 excesso); os de saltos/carga
// são pontos de partida.
const DEFAULT_LIMITES: LimitesSobrecarga = {
  cargaSemana: { laranja: 500, vermelho: 800 },
  cargaMes: { laranja: 2000, vermelho: 3200 },
  saltosSemana: { laranja: 400, vermelho: 600 },
  saltosMes: { laranja: 1600, vermelho: 2400 },
  racio: { laranja: 1.3, vermelho: 1.5 },
};

// Todas as opções de limites (métrica × período).
const LIMITE_DEFS: { chave: string; label: string }[] = [
  { chave: "cargaSemana", label: "Saltos + prep · semana" },
  { chave: "cargaMes", label: "Saltos + prep · mês" },
  { chave: "saltosSemana", label: "Só saltos · semana" },
  { chave: "saltosMes", label: "Só saltos · mês" },
  { chave: "racio", label: "Rácio agudo:crónico" },
];

// chave de limite para a métrica/período atuais
function chaveLimite(metrica: Metrica, periodo: Periodo): string {
  if (metrica === "racio") return "racio";
  return metrica + (periodo === "semana" ? "Semana" : "Mes");
}

function corDaBarra(valor: number, par: Par, base: string): string {
  if (par.vermelho != null && valor >= par.vermelho) return VERMELHO;
  if (par.laranja != null && valor >= par.laranja) return LARANJA;
  return base;
}

export function SobrecargaChart({
  atletas,
  limites: limitesIniciais,
}: {
  atletas: SobrecargaAtleta[];
  limites?: LimitesSobrecarga;
}) {
  const [periodo, setPeriodo] = useState<Periodo>("semana");
  const [metrica, setMetrica] = useState<Metrica>("carga");
  const [limites, setLimites] = useState<LimitesSobrecarga>(
    limitesIniciais ?? {},
  );
  const [pending, startTransition] = useTransition();

  // diálogo de limites (todas as opções)
  const [dialog, setDialog] = useState(false);
  const [form, setForm] = useState<
    Record<string, { laranja: string; vermelho: string }>
  >({});

  const chave = chaveLimite(metrica, periodo);
  const par = limites[chave] ?? DEFAULT_LIMITES[chave] ?? PAR_VAZIO;
  const base = metrica === "racio" ? GOLD : VERDE;

  const dados = atletas
    .map((a) => {
      let valor: number;
      if (metrica === "racio") {
        valor = a.racio ?? 0;
      } else {
        const saltos = periodo === "semana" ? a.saltosSemana : a.saltosMes;
        const vol = periodo === "semana" ? a.volumeSemana : a.volumeMes;
        valor = metrica === "carga" ? saltos + vol : saltos;
      }
      valor = Math.round(valor * 10) / 10;
      return { label: a.nome, valor, cor: corDaBarra(valor, par, base) };
    })
    .sort((a, b) => b.valor - a.valor);

  const temDados = dados.some((d) => d.valor > 0);

  const btn = (ativo: boolean) =>
    cn(
      "rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors",
      ativo
        ? "bg-neon text-[#06120c]"
        : "border border-line text-muted-foreground hover:bg-accent",
    );

  function abrirDialog() {
    const f: Record<string, { laranja: string; vermelho: string }> = {};
    for (const d of LIMITE_DEFS) {
      const p = limites[d.chave] ?? DEFAULT_LIMITES[d.chave] ?? PAR_VAZIO;
      f[d.chave] = {
        laranja: p.laranja != null ? String(p.laranja) : "",
        vermelho: p.vermelho != null ? String(p.vermelho) : "",
      };
    }
    setForm(f);
    setDialog(true);
  }
  function setCampo(
    chaveLim: string,
    campo: "laranja" | "vermelho",
    val: string,
  ) {
    setForm((p) => ({
      ...p,
      [chaveLim]: { ...(p[chaveLim] ?? { laranja: "", vermelho: "" }), [campo]: val },
    }));
  }
  function guardar() {
    const novo: LimitesSobrecarga = { ...limites };
    for (const d of LIMITE_DEFS) {
      const v = form[d.chave] ?? { laranja: "", vermelho: "" };
      novo[d.chave] = {
        laranja: v.laranja.trim() === "" ? null : Number(v.laranja),
        vermelho: v.vermelho.trim() === "" ? null : Number(v.vermelho),
      };
    }
    setLimites(novo);
    setDialog(false);
    startTransition(async () => {
      const res = await guardarLimitesSobrecarga(novo);
      if (res.ok) toast.success("Limites guardados.");
      else toast.error(res.error ?? "Erro.");
    });
  }

  return (
    <div className="overflow-hidden rounded-[14px] border border-line bg-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-[18px] py-[15px]">
        <div className="font-black-eq text-[13px] tracking-wide">
          SOBRECARGA DOS ATLETAS
        </div>
        <div className="flex flex-wrap gap-3">
          <div className="flex gap-1">
            <button
              className={btn(metrica === "carga")}
              onClick={() => setMetrica("carga")}
            >
              Saltos + prep
            </button>
            <button
              className={btn(metrica === "saltos")}
              onClick={() => setMetrica("saltos")}
            >
              Só saltos
            </button>
            <button
              className={btn(metrica === "racio")}
              onClick={() => setMetrica("racio")}
            >
              Rácio
            </button>
          </div>
          {metrica !== "racio" && (
            <div className="flex gap-1">
              <button
                className={btn(periodo === "semana")}
                onClick={() => setPeriodo("semana")}
              >
                Semana
              </button>
              <button
                className={btn(periodo === "mes")}
                onClick={() => setPeriodo("mes")}
              >
                Mês
              </button>
            </div>
          )}
          <button
            className="flex items-center gap-1 rounded-md border border-line px-2.5 py-1 text-[11px] font-medium text-muted-foreground hover:bg-accent"
            onClick={abrirDialog}
          >
            <SlidersHorizontal className="size-3.5" /> Limites
          </button>
        </div>
      </div>
      <div className="p-4">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <p className="font-mono text-[10px] text-muted-foreground">
            {metrica === "racio"
              ? "Rácio agudo:crónico (saltos da semana ÷ média semanal do mês). > 1.5 = carga acima do habitual."
              : metrica === "carga"
                ? `Saltos + volume físico (Σ reps×peso) · ${periodo === "semana" ? "esta semana" : "este mês"}`
                : `Nº de saltos · ${periodo === "semana" ? "esta semana" : "este mês"}`}
          </p>
          {(par.laranja != null || par.vermelho != null) && (
            <p className="flex items-center gap-2 font-mono text-[10px]">
              {par.laranja != null && (
                <span className="flex items-center gap-1">
                  <span
                    className="size-2.5 rounded-sm"
                    style={{ background: LARANJA }}
                  />
                  ≥ {par.laranja}
                </span>
              )}
              {par.vermelho != null && (
                <span className="flex items-center gap-1">
                  <span
                    className="size-2.5 rounded-sm"
                    style={{ background: VERMELHO }}
                  />
                  ≥ {par.vermelho}
                </span>
              )}
            </p>
          )}
        </div>
        {temDados ? (
          <GraficoBarras dados={dados} cor={base} inteiros={metrica !== "racio"} />
        ) : (
          <p className="py-6 text-center text-sm text-muted-foreground">
            Sem dados de treino no período.
          </p>
        )}
      </div>

      <Dialog open={dialog} onOpenChange={setDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Limites de sobrecarga</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Define a partir de que valor a barra fica{" "}
            <span style={{ color: LARANJA }} className="font-medium">
              laranja
            </span>{" "}
            (atenção) e{" "}
            <span style={{ color: VERMELHO }} className="font-medium">
              vermelha
            </span>{" "}
            (excesso). Deixa em branco para não assinalar.
          </p>
          <div className="space-y-3">
            <div className="grid grid-cols-[1fr_auto_auto] items-center gap-2 font-mono text-[10px] uppercase tracking-wide text-muted-foreground">
              <span />
              <span className="w-24 text-center">Laranja ≥</span>
              <span className="w-24 text-center">Vermelho ≥</span>
            </div>
            {LIMITE_DEFS.map((d) => {
              const v = form[d.chave] ?? { laranja: "", vermelho: "" };
              return (
                <div
                  key={d.chave}
                  className="grid grid-cols-[1fr_auto_auto] items-center gap-2"
                >
                  <Label className="text-sm font-normal">{d.label}</Label>
                  <Input
                    type="number"
                    inputMode="decimal"
                    className="w-24"
                    value={v.laranja}
                    onChange={(e) => setCampo(d.chave, "laranja", e.target.value)}
                  />
                  <Input
                    type="number"
                    inputMode="decimal"
                    className="w-24"
                    value={v.vermelho}
                    onChange={(e) =>
                      setCampo(d.chave, "vermelho", e.target.value)
                    }
                  />
                </div>
              );
            })}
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
              Guardar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
