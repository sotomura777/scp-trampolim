"use client";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import { PageHeader } from "@/components/page-header";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

type Serie = { label: string; n?: number; xp?: number; valor?: number };
type Treino = {
  mediaPassagens: number;
  nTreinos: number;
  saltosPorPassagem: Serie[];
  ddPorPassagem: Serie[];
};
type Tempos = { tofMedioPorSerie: Serie[] };

const VERDE = "#006633";
const DOURADO = "#d4af37";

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
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{titulo}</CardTitle>
      </CardHeader>
      <CardContent>
        {dados.length === 0 ? (
          <p className="text-sm text-muted-foreground">Sem dados ainda.</p>
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              {vertical ? (
                <BarChart data={dados} layout="vertical" margin={{ left: 24 }}>
                  <XAxis type="number" allowDecimals fontSize={12} />
                  <YAxis
                    type="category"
                    dataKey="label"
                    width={110}
                    fontSize={11}
                  />
                  <Tooltip />
                  <Bar dataKey={chave} radius={[0, 4, 4, 0]} fill={cor} />
                </BarChart>
              ) : (
                <BarChart data={dados}>
                  <XAxis dataKey="label" fontSize={11} interval={0} />
                  <YAxis allowDecimals fontSize={12} />
                  <Tooltip />
                  <Bar dataKey={chave} radius={[4, 4, 0, 0]}>
                    {dados.map((_, i) => (
                      <Cell key={i} fill={cor} />
                    ))}
                  </Bar>
                </BarChart>
              )}
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function EstatisticasClient({
  total,
  porNivel,
  porEscalao,
  porDivisao,
  topXp,
  xpMedioDivisao,
  treino,
  tempos,
}: {
  total: number;
  porNivel: Serie[];
  porEscalao: Serie[];
  porDivisao: Serie[];
  topXp: Serie[];
  xpMedioDivisao: Serie[];
  treino: Treino;
  tempos: Tempos;
}) {
  return (
    <div>
      <PageHeader
        title="Estatísticas"
        description={`${total} atletas ativos · cada categoria também é visível em cada atleta`}
      />
      <Tabs defaultValue="gerais">
        <TabsList>
          <TabsTrigger value="gerais">Gerais</TabsTrigger>
          <TabsTrigger value="treino">Treino</TabsTrigger>
          <TabsTrigger value="tempos">Tempos</TabsTrigger>
        </TabsList>

        <TabsContent value="gerais" className="mt-4">
          {total === 0 ? (
            <p className="text-sm text-muted-foreground">
              Sem atletas ativos.
            </p>
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              <GraficoBarras titulo="Atletas por nível atual" dados={porNivel} chave="n" cor={VERDE} />
              <GraficoBarras titulo="Atletas por escalão" dados={porEscalao} chave="n" cor={VERDE} />
              <GraficoBarras titulo="Atletas por divisão" dados={porDivisao} chave="n" cor={VERDE} />
              <GraficoBarras titulo="XP médio por divisão" dados={xpMedioDivisao} chave="xp" cor={DOURADO} />
              <div className="lg:col-span-2">
                <GraficoBarras titulo="Top atletas por XP" dados={topXp} chave="xp" cor={DOURADO} vertical />
              </div>
            </div>
          )}
        </TabsContent>

        <TabsContent value="treino" className="mt-4 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Média de passagens por treino
                </CardTitle>
              </CardHeader>
              <CardContent className="text-3xl font-bold text-sporting-green">
                {treino.mediaPassagens}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Treinos registados</CardTitle>
              </CardHeader>
              <CardContent className="text-3xl font-bold">
                {treino.nTreinos}
              </CardContent>
            </Card>
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <GraficoBarras titulo="Nº de saltos por passagem" dados={treino.saltosPorPassagem} chave="valor" cor={VERDE} />
            <GraficoBarras titulo="Dificuldade (DD) por passagem" dados={treino.ddPorPassagem} chave="valor" cor={DOURADO} />
          </div>
        </TabsContent>

        <TabsContent value="tempos" className="mt-4 space-y-4">
          <GraficoBarras titulo="ToF médio por série" dados={tempos.tofMedioPorSerie} chave="valor" cor={VERDE} />
          <p className="text-xs text-muted-foreground">
            A progressão dos tempos ao longo do tempo vê-se em cada atleta
            (ficha → Estatísticas → Tempos).
          </p>
        </TabsContent>
      </Tabs>
    </div>
  );
}
