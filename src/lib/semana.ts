// Helpers de semana/datas em UTC (para evitar saltos de fuso horário).
// As datas são tratadas como strings "YYYY-MM-DD".

export const DIAS_SEMANA = [
  "Segunda",
  "Terça",
  "Quarta",
  "Quinta",
  "Sexta",
  "Sábado",
  "Domingo",
];
export const DIAS_CURTOS = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];

export const MESES = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];

/** Converte Date para "YYYY-MM-DD" (em UTC). */
export function toDateStr(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/** "YYYY-MM-DD" -> Date à meia-noite UTC. */
export function fromDateStr(s: string): Date {
  return new Date(s + "T00:00:00.000Z");
}

/** Segunda-feira da semana que contém a data. */
export function segundaDaSemana(dateStr: string): string {
  const d = fromDateStr(dateStr);
  const dow = (d.getUTCDay() + 6) % 7; // 0 = segunda
  d.setUTCDate(d.getUTCDate() - dow);
  return toDateStr(d);
}

export function adicionarDias(dateStr: string, n: number): string {
  const d = fromDateStr(dateStr);
  d.setUTCDate(d.getUTCDate() + n);
  return toDateStr(d);
}

/** Dia da semana 0..6 (0 = segunda). */
export function diaSemanaIndex(dateStr: string): number {
  return (fromDateStr(dateStr).getUTCDay() + 6) % 7;
}

/** Formata "YYYY-MM-DD" como "12 jun 2026". */
export function formatarData(dateStr: string): string {
  if (!dateStr) return "";
  const d = fromDateStr(dateStr);
  if (Number.isNaN(d.getTime())) return "";
  const mes = MESES[d.getUTCMonth()].slice(0, 3).toLowerCase();
  return `${d.getUTCDate()} ${mes} ${d.getUTCFullYear()}`;
}

export function hojeStr(): string {
  return toDateStr(new Date());
}
