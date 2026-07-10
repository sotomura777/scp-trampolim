"use client";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ResponsiveContainer,
} from "recharts";
import {
  Users,
  Dumbbell,
  Footprints,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { StatsTreino } from "@/lib/estatisticas-treino";
import { TreinoPorPeriodo, MedicoesRecordes } from "./treino-painel";

type Serie = { label: string; n?: number; xp?: number; valor?: number };

const VERDE = "#10b981";
const DOURADO = "#f5a524";
const TICK = "#94a3b8";

const tooltipStyle = {
  background: "var(--card)",
  border: "1px solid var(--line)",
  borderRadius: 10,
  fontSize: 12,
  boxShadow: "0 8px 24px rgba(0,0,0,.12)",
  padding: "8px 10px",
} as const;

function gradId(chave: string, cor: string) {
  return `grad-${chave}-${cor.replace("#", "")}`;
}

// --- Stat tile ---------------------------------------------------------
function Kpi({
  icon: Icon,
  label,
  valor,
  sub,
  hero,
}: {
  icon: LucideIcon;
  label: string;
  valor: string | number;
  sub?: string;
  hero?: boolean;
}) {
  if (hero) {
    return (
      <div className="relative overflow-hidden rounded-[14px] bg-gradient-to-br from-[var(--eq-green)] to-[var(--eq-green-dark)] p-4 shadow-[0_0_26px_var(--eq-glow)]">
        <div className="eq-hoop absolute inset-x-0 top-0 h-1" />
        <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[2px] text-white/70">
          <Icon className="size-3.5" /> {label}
        </div>
        <div className="font-display mt-2 text-[34px] leading-none text-white">
          {valor}
        </div>
        {sub && (
          <div className="mt-1 truncate font-mono text-[10px] text-white/65">
            {sub}
          </div>
        )}
      </div>
    );
  }
  return (
    <div className="relative overflow-hidden rounded-[14px] border border-line bg-card p-4">
      <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[2px] text-muted-foreground">
        <Icon className="size-3.5 text-neon-ink" /> {label}
      </div>
      <div className="font-display mt-2 text-[34px] leading-none">{valor}</div>
      {sub && (
        <div className="mt-1 truncate font-mono text-[10px] text-muted-foreground">
          {sub}
        </div>
      )}
    </div>
  );
}

function ChartCard({
  titulo,
  cor = VERDE,
  children,
}: {
  titulo: string;
  cor?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="overflow-hidden rounded-[14px] border border-line bg-card">
      <div className="flex items-center gap-2 border-b border-line px-4 py-3">
        <span
          className="size-1.5 rounded-full"
          style={{ background: cor, boxShadow: `0 0 8px ${cor}` }}
        />
        <span className="font-black-eq text-[12.5px] tracking-wide">
          {titulo}
        </span>
      </div>
      <div className="p-3">{children}</div>
    </div>
  );
}

function GraficoBarras({
  titulo,
  dados,
  chave,
  cor,
  vertical = false,
}: {
  titulo: string;
  dados: Serie[];
  chave: "n" | "xp" | "valor";
  cor: string;
  vertical?: boolean;
}) {
  const id = gradId(chave + (vertical ? "v" : "h"), cor);
  return (
    <ChartCard titulo={titulo} cor={cor}>
      {dados.length === 0 ? (
        <p className="px-1 py-10 text-center text-sm text-muted-foreground">
          Sem dados ainda.
        </p>
      ) : (
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            {vertical ? (
              <BarChart
                data={dados}
                layout="vertical"
                margin={{ left: 6, right: 14, top: 4, bottom: 4 }}
              >
                <defs>
                  <linearGradient id={id} x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor={cor} stopOpacity={0.45} />
                    <stop offset="100%" stopColor={cor} stopOpacity={1} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  horizontal={false}
                  stroke="var(--line)"
                  strokeDasharray="3 3"
                />
                <XAxis
                  type="number"
                  allowDecimals
                  tick={{ fontSize: 10, fill: TICK }}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="label"
                  width={112}
                  tick={{ fontSize: 11, fill: TICK }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  labelStyle={{ color: TICK, fontSize: 11 }}
                  cursor={{ fill: `${cor}14` }}
                />
                <Bar
                  dataKey={chave}
                  radius={[0, 6, 6, 0]}
                  fill={`url(#${id})`}
                  maxBarSize={26}
                />
              </BarChart>
            ) : (
              <BarChart data={dados} margin={{ top: 8, right: 8, bottom: 4 }}>
                <defs>
                  <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={cor} stopOpacity={1} />
                    <stop offset="100%" stopColor={cor} stopOpacity={0.35} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  vertical={false}
                  stroke="var(--line)"
                  strokeDasharray="3 3"
                />
                <XAxis
                  dataKey="label"
                  interval={0}
                  tick={{ fontSize: 10, fill: TICK }}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  allowDecimals
                  tick={{ fontSize: 10, fill: TICK }}
                  tickLine={false}
                  axisLine={false}
                  width={32}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  labelStyle={{ color: TICK, fontSize: 11 }}
                  cursor={{ fill: `${cor}14` }}
                />
                <Bar
                  dataKey={chave}
                  radius={[6, 6, 0, 0]}
                  fill={`url(#${id})`}
                  maxBarSize={48}
                />
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>
      )}
    </ChartCard>
  );
}

export function EstatisticasClient({
  total,
  porNivel,
  porEscalao,
  porDivisao,
  topXp,
  xpMedioDivisao,
  nTreinos,
  mediaPassagens,
  statsTreino,
}: {
  total: number;
  porNivel: Serie[];
  porEscalao: Serie[];
  porDivisao: Serie[];
  topXp: Serie[];
  xpMedioDivisao: Serie[];
  nTreinos: number;
  mediaPassagens: number;
  statsTreino: StatsTreino;
}) {
  const lider = topXp[0];
  return (
    <div>
      <PageHeader
        title="Estatísticas"
        description={`${total} atletas ativos · cada categoria também é visível em cada atleta`}
      />

      {/* KPIs */}
      <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi
          hero
          icon={Users}
          label="Atletas ativos"
          valor={total}
          sub="no plantel"
        />
        <Kpi
          icon={Dumbbell}
          label="Treinos registados"
          valor={nTreinos}
        />
        <Kpi
          icon={Footprints}
          label="Passagens / treino"
          valor={mediaPassagens}
          sub="média"
        />
        <Kpi
          icon={Zap}
          label="Líder de XP"
          valor={lider ? lider.xp ?? 0 : 0}
          sub={lider?.label ?? "—"}
        />
      </div>

      <Tabs defaultValue="gerais">
        <TabsList>
          <TabsTrigger value="gerais">Gerais</TabsTrigger>
          <TabsTrigger value="treino">Treino</TabsTrigger>
          <TabsTrigger value="tempos">Tempos</TabsTrigger>
        </TabsList>

        <TabsContent value="gerais" className="mt-4">
          {total === 0 ? (
            <p className="text-sm text-muted-foreground">Sem atletas ativos.</p>
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              <GraficoBarras
                titulo="Atletas por nível atual"
                dados={porNivel}
                chave="n"
                cor={VERDE}
              />
              <GraficoBarras
                titulo="Atletas por escalão"
                dados={porEscalao}
                chave="n"
                cor={VERDE}
              />
              <GraficoBarras
                titulo="Atletas por divisão"
                dados={porDivisao}
                chave="n"
                cor={VERDE}
              />
              <GraficoBarras
                titulo="XP médio por divisão"
                dados={xpMedioDivisao}
                chave="xp"
                cor={DOURADO}
              />
              <div className="lg:col-span-2">
                <GraficoBarras
                  titulo="Top atletas por XP"
                  dados={topXp}
                  chave="xp"
                  cor={DOURADO}
                  vertical
                />
              </div>
            </div>
          )}
        </TabsContent>

        <TabsContent value="treino" className="mt-4 space-y-4">
          <TreinoPorPeriodo stats={statsTreino} />
        </TabsContent>

        <TabsContent value="tempos" className="mt-4 space-y-4">
          <MedicoesRecordes medicoes={statsTreino.medicoes} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
