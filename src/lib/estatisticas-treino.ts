// Cálculo de estatísticas de treino (partilhado: por atleta e global).
// Baseado nos RegistoPassagem (saltos/passagens/DD por dia) e TempoPassagem
// (passagens de medição: recorde + média, ToF e cronómetro).

export type RegistoRow = {
  data: Date;
  saltos: number; // saltos feitos nessa passagem (já × vezes)
  passagens: number; // nº de passagens (vezes)
  dd: number; // dificuldade somada (já × vezes)
};
export type TempoRow = { nome: string; metric: string; valor: number };

export type DiaRecorde = { data: string; valor: number } | null;
export type StatsPeriodo = {
  saltos: number;
  passagens: number;
  dificuldade: number;
  diaMaisSaltos: DiaRecorde;
  diaMaisDificuldade: DiaRecorde;
  diaMaisPassagens: DiaRecorde;
};
export type Medicao = {
  nome: string;
  metric: string; // "TOF" | "CRONOMETRO"
  recorde: number; // melhor (máximo)
  media: number;
  registos: number;
};
export type StatsTreino = {
  semana: StatsPeriodo;
  mes: StatsPeriodo;
  ano: StatsPeriodo;
  medicoes: Medicao[];
};

const round1 = (n: number) => Math.round(n * 10) / 10;
const ymd = (d: Date) => d.toISOString().slice(0, 10);

function inicioSemana(d: Date): Date {
  // segunda-feira da semana atual (UTC)
  const dia = d.getUTCDay(); // 0=domingo
  const diff = dia === 0 ? 6 : dia - 1;
  return new Date(
    Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - diff),
  );
}
function inicioMes(d: Date): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));
}
function inicioAno(d: Date): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
}

function periodo(rows: RegistoRow[], desde: Date): StatsPeriodo {
  let saltos = 0;
  let passagens = 0;
  let dd = 0;
  const porDia = new Map<string, { s: number; p: number; d: number }>();
  for (const r of rows) {
    if (r.data < desde) continue;
    saltos += r.saltos;
    passagens += r.passagens;
    dd += r.dd;
    const k = ymd(r.data);
    const a = porDia.get(k) ?? { s: 0, p: 0, d: 0 };
    a.s += r.saltos;
    a.p += r.passagens;
    a.d += r.dd;
    porDia.set(k, a);
  }
  const maxPor = (sel: (v: { s: number; p: number; d: number }) => number) => {
    let best: DiaRecorde = null;
    for (const [k, v] of porDia) {
      const val = round1(sel(v));
      if (val > 0 && (!best || val > best.valor)) best = { data: k, valor: val };
    }
    return best;
  };
  return {
    saltos,
    passagens,
    dificuldade: round1(dd),
    diaMaisSaltos: maxPor((v) => v.s),
    diaMaisDificuldade: maxPor((v) => v.d),
    diaMaisPassagens: maxPor((v) => v.p),
  };
}

export function calcularStatsTreino(
  rows: RegistoRow[],
  tempos: TempoRow[],
  hoje: Date,
): StatsTreino {
  const m = new Map<string, number[]>();
  for (const t of tempos) {
    const key = `${t.nome}|${t.metric}`;
    const arr = m.get(key) ?? [];
    arr.push(t.valor);
    m.set(key, arr);
  }
  const medicoes: Medicao[] = [...m.entries()]
    .map(([key, vals]) => {
      const sep = key.lastIndexOf("|");
      const nome = key.slice(0, sep);
      const metric = key.slice(sep + 1);
      const soma = vals.reduce((a, b) => a + b, 0);
      return {
        nome,
        metric,
        recorde: round1(Math.max(...vals)),
        media: round1(soma / vals.length),
        registos: vals.length,
      };
    })
    .sort((a, b) => a.nome.localeCompare(b.nome));

  return {
    semana: periodo(rows, inicioSemana(hoje)),
    mes: periodo(rows, inicioMes(hoje)),
    ano: periodo(rows, inicioAno(hoje)),
    medicoes,
  };
}
