// Regras FGP 25-26 (TRI/TRS) — dados oficiais do documento, para validações/avisos.
// Fonte: FGP-TRA-25-26-info-completa.md (secções 9, 13, 14, 19).

// --- Requisitos F1 da Divisão Base por escalão (secção 14) ----------------
export const REQUISITOS_F1_BASE: Record<string, string[]> = {
  INFANTIL: [
    "1 salto com receção dorsal ou ventral",
    "1 salto com rotação longitudinal de mínimo 360°",
    "1 salto com receção sentado",
  ],
  INICIADO: [
    "2 saltos com mínimo 270° de rotação transversal (um à frente e outro atrás)",
    "¼ de mortal atrás com 180° de rotação longitudinal para receção ventral",
    "¼ de mortal atrás (receção dorsal)",
  ],
  JUVENIL: [
    "4 saltos com mínimo 270° de rotação transversal, 1 deles com receção ventral ou dorsal",
  ],
  JUNIOR: [
    "¾ Mortal para receção dorsal ou ventral",
    "Mortal Atrás Encarpado",
    "Mortal Atrás Empranchado",
    "Barani Encarpado",
  ],
  SENIOR: [
    "¾ Mortal para receção ventral ou dorsal",
    "Mortal Atrás Encarpado",
    "Mortal Atrás Empranchado",
    "Barani Empranchado",
  ],
};

// Todos os escalões: a F1 Base tem de ter 10 elementos diferentes.
export const REQUISITO_F1_COMUM = "10 elementos diferentes";

// --- Níveis 1-4: DD máxima da F2 + requisito F1 (secção 13) ----------------
export const NIVEL_DD_MAX_F2: Record<string, number> = {
  NIVEL_1: 2.0,
  NIVEL_2: 3.5,
  NIVEL_3: 5.0,
  NIVEL_4: 6.5,
};
export const REQUISITO_F1_NIVEIS = "10 saltos diferentes (ToF não é avaliado)";

// --- Mínimos de apuramento (nota final do CT, secção 19) ------------------
// chave: `${especialidade}:${categoria}` -> { escalao: minimo }
type MinTabela = Record<string, Partial<Record<string, number>>>;
export const MINIMOS_APURAMENTO: MinTabela = {
  "TRI:BASE": {
    INFANTIL: 40.0,
    INICIADO: 50.0,
    JUVENIL: 50.5,
    JUNIOR: 51.0,
    SENIOR: 53.5,
  },
  "TRI:PRIMEIRA_DIVISAO": {
    INICIADO: 51.0,
    JUVENIL: 52.0,
    JUNIOR: 52.4,
    SENIOR: 57.5,
  },
  "TRI:NIVEL_1": { INICIADO: 45.0, JUVENIL: 45.0, JUNIOR: 45.0, SENIOR: 45.0 },
  "TRI:NIVEL_2": { INICIADO: 46.5, JUVENIL: 46.5, JUNIOR: 46.5, SENIOR: 46.5 },
  "TRI:NIVEL_3": { INICIADO: 48.0, JUVENIL: 48.0, JUNIOR: 48.0, SENIOR: 48.0 },
  "TRI:NIVEL_4": { INICIADO: 49.5, JUVENIL: 49.5, JUNIOR: 49.5, SENIOR: 49.5 },
  "TRS:BASE": {
    INFANTIL: 30.5,
    INICIADO: 63.0,
    JUVENIL: 63.5,
    JUNIOR: 64.5,
    SENIOR: 65.5,
  },
  "TRS:PRIMEIRA_DIVISAO": {
    INICIADO: 64.0,
    JUVENIL: 65.0,
    JUNIOR: 65.5,
    SENIOR: 35.0, // ⚠️ anomalia no manual (parece gralha) — confirmar com DTN
  },
};

// Mínimos cuja origem é uma possível gralha no manual oficial.
export const MINIMOS_SUSPEITOS = new Set(["TRS:PRIMEIRA_DIVISAO:SENIOR"]);

export function minimoApuramento(
  especialidade: string,
  categoria: string,
  escalao: string,
): { valor: number; suspeito: boolean } | null {
  const tab = MINIMOS_APURAMENTO[`${especialidade}:${categoria}`];
  const valor = tab?.[escalao];
  if (valor == null) return null;
  return {
    valor,
    suspeito: MINIMOS_SUSPEITOS.has(`${especialidade}:${categoria}:${escalao}`),
  };
}

// --- Ingresso em Elite (só TRI, secção 9) ---------------------------------
// chave: `${escalao}:${genero}` -> requisitos
export const ELITE_INGRESSO: Record<
  string,
  { ddMinF2: number; total: number; nota: string }
> = {
  "JUNIOR:FEMININO": { ddMinF2: 8.0, total: 87.0, nota: "F1 Jun FIG + F2" },
  "JUNIOR:MASCULINO": { ddMinF2: 10.5, total: 91.5, nota: "F1 Jun FIG + F2" },
  "SENIOR:FEMININO": { ddMinF2: 10.3, total: 48.0, nota: "Um exercício" },
  "SENIOR:MASCULINO": { ddMinF2: 13.5, total: 53.5, nota: "Um exercício" },
};

export function eliteIngresso(escalao: string, genero: string | null) {
  if (!genero) return null;
  return ELITE_INGRESSO[`${escalao}:${genero}`] ?? null;
}
