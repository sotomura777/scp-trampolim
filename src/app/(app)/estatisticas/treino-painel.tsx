"use client";

import { useState } from "react";
import {
  Footprints,
  Layers,
  Gauge,
  Sigma,
  CalendarDays,
  Trophy,
  Timer,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import type { StatsTreino, Medicao } from "@/lib/estatisticas-treino";

const PERIODOS = [
  { key: "semana", label: "Semana" },
  { key: "mes", label: "Mês" },
  { key: "ano", label: "Ano" },
] as const;
type PeriodoKey = (typeof PERIODOS)[number]["key"];

function round1(n: number) {
  return Math.round(n * 10) / 10;
}
function dataPt(s: string | null | undefined) {
  if (!s) return "—";
  const [y, m, d] = s.split("-");
  return `${d}/${m}/${y}`;
}
function metricLabel(m: string) {
  return m === "TOF" ? "ToF" : m === "CRONOMETRO" ? "Cronómetro" : m;
}

function Stat({
  icon: Icon,
  label,
  valor,
  sub,
}: {
  icon: typeof Footprints;
  label: string;
  valor: string | number;
  sub?: string;
}) {
  return (
    <div className="rounded-[14px] border border-line bg-card p-4">
      <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[2px] text-muted-foreground">
        <Icon className="size-3.5 text-neon-ink" /> {label}
      </div>
      <div className="font-display mt-2 text-[30px] leading-none">{valor}</div>
      {sub && (
        <div className="mt-1 font-mono text-[10px] text-muted-foreground">
          {sub}
        </div>
      )}
    </div>
  );
}

function Recorde({
  label,
  rec,
  unidade,
}: {
  label: string;
  rec: { data: string; valor: number } | null;
  unidade: string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-[12px] border border-line bg-card px-4 py-3">
      <Trophy className="size-4 shrink-0 text-gold" />
      <div className="min-w-0 flex-1">
        <div className="font-mono text-[9px] uppercase tracking-wide text-muted-foreground">
          {label}
        </div>
        <div className="text-[13px] font-semibold">
          {rec ? `${rec.valor} ${unidade}` : "—"}
        </div>
      </div>
      <div className="flex items-center gap-1 font-mono text-[10px] text-muted-foreground">
        <CalendarDays className="size-3" /> {dataPt(rec?.data)}
      </div>
    </div>
  );
}

export function TreinoPorPeriodo({ stats }: { stats: StatsTreino }) {
  const [periodo, setPeriodo] = useState<PeriodoKey>("semana");
  const s = stats[periodo];
  const saltosPorPassagem = s.passagens
    ? round1(s.saltos / s.passagens)
    : 0;
  const ddMedia = s.passagens ? round1(s.dificuldade / s.passagens) : 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-[9px] uppercase tracking-wide text-muted-foreground">
          Período:
        </span>
        {PERIODOS.map((p) => (
          <Button
            key={p.key}
            size="sm"
            variant={periodo === p.key ? "default" : "outline"}
            onClick={() => setPeriodo(p.key)}
          >
            {p.label}
          </Button>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Stat icon={Footprints} label="Saltos" valor={s.saltos} />
        <Stat icon={Layers} label="Passagens" valor={s.passagens} />
        <Stat
          icon={Sigma}
          label="Dificuldade total"
          valor={s.dificuldade.toFixed(1)}
        />
        <Stat
          icon={Footprints}
          label="Saltos / passagem"
          valor={saltosPorPassagem}
          sub="média"
        />
        <Stat
          icon={Gauge}
          label="DD média / passagem"
          valor={ddMedia.toFixed(1)}
          sub="dificuldade média"
        />
      </div>

      <div>
        <div className="mb-2 font-mono text-[9px] uppercase tracking-wide text-muted-foreground">
          Dias recorde (no período)
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <Recorde
            label="Mais saltos"
            rec={s.diaMaisSaltos}
            unidade="saltos"
          />
          <Recorde
            label="Mais dificuldade"
            rec={s.diaMaisDificuldade}
            unidade="DD"
          />
          <Recorde
            label="Mais passagens"
            rec={s.diaMaisPassagens}
            unidade="passagens"
          />
        </div>
      </div>
    </div>
  );
}

export function MedicoesRecordes({ medicoes }: { medicoes: Medicao[] }) {
  if (medicoes.length === 0) {
    return (
      <div className="rounded-[14px] border border-dashed border-line bg-card p-8 text-center text-sm text-muted-foreground">
        Sem passagens de medição registadas.
      </div>
    );
  }
  return (
    <div className="overflow-hidden rounded-[14px] border border-line bg-card">
      <div className="flex items-center gap-2 border-b border-line px-4 py-3">
        <Timer className="size-4 text-neon-ink" />
        <span className="font-black-eq text-[12.5px] tracking-wide">
          Passagens de medição — recorde e média
        </span>
      </div>
      <div className="divide-y divide-line">
        {medicoes.map((m) => (
          <div
            key={`${m.nome}|${m.metric}`}
            className="flex flex-wrap items-center gap-3 px-4 py-3"
          >
            <div className="min-w-0 flex-1">
              <div className="text-[13px] font-semibold">{m.nome}</div>
              <div className="font-mono text-[9px] uppercase tracking-wide text-muted-foreground">
                {metricLabel(m.metric)} · {m.registos} registo
                {m.registos === 1 ? "" : "s"}
              </div>
            </div>
            <div className="text-right">
              <div className="font-mono text-[8px] uppercase tracking-wide text-muted-foreground">
                Recorde
              </div>
              <div className="font-display text-[18px] leading-none text-gold">
                {m.recorde.toFixed(1)}
              </div>
            </div>
            <div className="w-px self-stretch bg-line" />
            <div className="text-right">
              <div className="font-mono text-[8px] uppercase tracking-wide text-muted-foreground">
                Média
              </div>
              <div className="font-display text-[18px] leading-none">
                {m.media.toFixed(1)}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
