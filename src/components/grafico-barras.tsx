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

export function GraficoBarras({
  dados,
  cor = "#006633",
  altura = "h-56",
  inteiros = false,
}: {
  dados: { label: string; valor: number; cor?: string }[];
  cor?: string;
  altura?: string;
  inteiros?: boolean;
}) {
  if (dados.length === 0)
    return <p className="text-sm text-muted-foreground">Sem dados.</p>;
  return (
    <div className={`${altura} w-full`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={dados}>
          <XAxis dataKey="label" fontSize={11} interval={0} />
          <YAxis fontSize={11} width={32} allowDecimals={!inteiros} />
          <Tooltip />
          <Bar dataKey="valor" radius={[4, 4, 0, 0]}>
            {dados.map((d, i) => (
              <Cell key={i} fill={d.cor ?? cor} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
