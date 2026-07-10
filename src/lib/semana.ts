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

// "Hoje" = dia civil em Portugal, no formato "YYYY-MM-DD".
// Fixado a Europe/Lisbon para dar o mesmo dia no browser e no servidor
// (um deploy em UTC dava o dia de "ontem" entre as 00:00 e a 01:00 de verão).
export function hojeStr(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Lisbon",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

// Idade no ano civil (até 31 dez) — usada para o escalão FGP.
export function idadeAnoCivil(dataNascimento: string, ref: Date = new Date()): number {
  const ano = parseInt(dataNascimento.slice(0, 4), 10);
  return ref.getUTCFullYear() - ano;
}

// Escalão FGP a partir da data de nascimento (idade no ano civil).
// Infantis 9-10 · Iniciados 11-12 · Juvenis 13-14 · Juniores 15-16 · Seniores 17+
export function escalaoPorData(
  dataNascimento: string,
  ref: Date = new Date(),
): "INFANTIL" | "INICIADO" | "JUVENIL" | "JUNIOR" | "SENIOR" {
  const idade = idadeAnoCivil(dataNascimento, ref);
  if (idade <= 10) return "INFANTIL";
  if (idade <= 12) return "INICIADO";
  if (idade <= 14) return "JUVENIL";
  if (idade <= 16) return "JUNIOR";
  return "SENIOR";
}

// Escalão FGP na época que contém dataRef: a FGP usa a idade no ano em que
// a época termina. Ex.: prova em out 2026 (época 26/27) -> idade em 2027;
// prova em mar 2026 (época 25/26) -> idade em 2026.
export function escalaoNaEpoca(
  dataNascimento: string,
  dataRef: string,
): "INFANTIL" | "INICIADO" | "JUVENIL" | "JUNIOR" | "SENIOR" {
  const ano = parseInt(dataRef.slice(0, 4), 10);
  const mes = parseInt(dataRef.slice(5, 7), 10);
  const fimEpoca = mes >= 9 ? ano + 1 : ano;
  return escalaoPorData(dataNascimento, fromDateStr(`${fimEpoca}-12-31`));
}

// Escalão FIG sugerido pela idade (AG1 11-12, AG2 13-14, Junior 15-16,
// AG3 17-21, Senior 22+). Aos 17-21 pode ser AG3 ou Senior (escolha manual).
export function escalaoFigSugerido(
  dataNascimento: string,
  ref: Date = new Date(),
): "AG1" | "AG2" | "JUNIOR" | "AG3" | "SENIOR" | null {
  const idade = idadeAnoCivil(dataNascimento, ref);
  if (idade <= 10) return null;
  if (idade <= 12) return "AG1";
  if (idade <= 14) return "AG2";
  if (idade <= 16) return "JUNIOR";
  if (idade <= 21) return "AG3";
  return "SENIOR";
}

// Época desportiva no formato "AAAA/AA" (começa em setembro).
// Ex.: junho de 2026 -> "2025/26"; outubro de 2026 -> "2026/27".
export function epocaAtual(d: Date = new Date()): string {
  const ano = d.getUTCFullYear();
  const mes = d.getUTCMonth() + 1; // 1-12
  const inicio = mes >= 9 ? ano : ano - 1;
  return `${inicio}/${String((inicio + 1) % 100).padStart(2, "0")}`;
}

// Lista de épocas para seletores (atual + algumas anteriores/seguintes).
export function epocasOpcoes(d: Date = new Date()): string[] {
  const atualInicio = parseInt(epocaAtual(d).slice(0, 4), 10);
  const arr: string[] = [];
  for (let y = atualInicio + 1; y >= atualInicio - 4; y--)
    arr.push(`${y}/${String((y + 1) % 100).padStart(2, "0")}`);
  return arr;
}
