"use client";

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";

export type PontoMedicao = {
  data: string;
  valor: number;
  categoria: string;
  tipo: string;
};

const CORES = [
  "#006633",
  "#d4af37",
  "#0a8048",
  "#8b5cf6",
  "#b8902a",
  "#1aa05e",
  "#7c3aed",
];

export function GraficoProgressao({ pontos }: { pontos: PontoMedicao[] }) {
  const categorias = [...new Set(pontos.map((p) => p.categoria))];
  const datas = [...new Set(pontos.map((p) => p.data))].sort();

  // pivot: cada linha = uma data, colunas = categorias
  const dados = datas.map((d) => {
    const row: Record<string, string | number | null> = { data: d.slice(5) };
    for (const c of categorias) {
      const p = pontos.find((x) => x.data === d && x.categoria === c);
      row[c] = p ? p.valor : null;
    }
    return row;
  });

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={dados}>
          <XAxis dataKey="data" fontSize={11} />
          <YAxis fontSize={11} width={36} />
          <Tooltip />
          <Legend />
          {categorias.map((c, i) => (
            <Line
              key={c}
              type="monotone"
              dataKey={c}
              stroke={CORES[i % CORES.length]}
              strokeWidth={2}
              connectNulls
              dot={{ r: 3 }}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
