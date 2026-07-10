export const TIPO_SERIE_LABEL: Record<string, string> = {
  OBRIGATORIA: "Obrigatória",
  VOLUNTARIA: "Voluntária",
  TREINO: "Treino",
  COMPETICAO: "Competição",
};

export const ESCALAO_LABEL: Record<string, string> = {
  INFANTIL: "Infantil",
  INICIADO: "Iniciado",
  JUVENIL: "Juvenil",
  JUNIOR: "Júnior",
  SENIOR: "Sénior",
};

export const DIVISAO_LABEL: Record<string, string> = {
  BASE: "Base",
  PRIMEIRA_DIVISAO: "1ª Divisão",
  ELITE: "Elite",
};

export const GENERO_LABEL: Record<string, string> = {
  MASCULINO: "Masculino",
  FEMININO: "Feminino",
};

export const ESPECIALIDADE_LABEL: Record<string, string> = {
  TRI: "Trampolim Individual",
  TRS: "Trampolim Sincronizado",
};

export const ESPECIALIDADE_CURTA: Record<string, string> = {
  TRI: "TRI",
  TRS: "TRS",
};

// Categoria de competição (FGP). Níveis 1-4 só em TRI.
export const CATEGORIA_COMP_LABEL: Record<string, string> = {
  NIVEL_1: "Nível 1",
  NIVEL_2: "Nível 2",
  NIVEL_3: "Nível 3",
  NIVEL_4: "Nível 4",
  BASE: "Base",
  PRIMEIRA_DIVISAO: "1ª Divisão",
  ELITE: "Elite",
};

export const EQUIPA_TIPO_LABEL: Record<string, string> = {
  CN: "Campeonato Nacional (3-4)",
  TACA_PORTUGAL: "Taça de Portugal (5)",
};

export const TIPO_PLANO_LABEL: Record<string, string> = {
  TRAMPOLIM: "Trampolim",
  AQUECIMENTO: "Aquecimento",
  PREP_FISICA: "Prep. física",
  PASSAGEM_TECNICA: "Passagem técnica",
  ALONGAMENTO: "Alongamento",
};

export const TIPO_REQUISITO_LABEL: Record<string, string> = {
  SALTO: "Salto",
  SERIE_DD: "Série (DD)",
  CUMPRIR_N_DE_LISTA: "N de uma lista",
};

export const TIPO_MEDICAO_LABEL: Record<string, string> = {
  TOF: "Tempo de voo (ToF)",
  CRONOMETRO: "Cronómetro",
};

export const CATEGORIAS_SALTO = [
  // Grupos da base "Trampoline Skills" (Verticais / À frente / Atrás)
  "Verticais",
  "À frente",
  "Atrás",
];

// Campo livre "categoria / posição de entrada" do salto (String, com acentos).
export const POSICOES_SALTO = ["Pés", "Sentado", "Ventral", "Dorsal"];

// --- Enums do salto: valor guardado = identificador; label = texto a mostrar.
// Posição de saída/receção.
export const POSICAO_SALTO_LABEL: Record<string, string> = {
  Pes: "Pés",
  Sentado: "Sentado",
  Ventral: "Ventral",
  Dorsal: "Dorsal",
};
export const POSICOES_SAIDA_RECECAO = Object.keys(POSICAO_SALTO_LABEL);

// Posição do salto (forma no ar). Valor guardado (enum) -> etiqueta mostrada.
export const POSICAO_CORPO_LABEL: Record<string, string> = {
  Livre: "—",
  Grupado: "Engrupado",
  Carpado: "Encarpado",
  Empranchado: "Empranchado",
};
export const POSICOES_CORPO = Object.keys(POSICAO_CORPO_LABEL);

// Direção da rotação transversal (mortal).
export const DIRECAO_LABEL: Record<string, string> = {
  Nenhuma: "Nenhuma",
  Frente: "Frente",
  Atras: "Atrás",
  Lateral: "Lateral",
};
export const DIRECOES_SALTO = Object.keys(DIRECAO_LABEL);

export const TIPO_PASSAGEM_LABEL: Record<string, string> = {
  TECNICA: "Técnica",
  RESISTENCIA: "Resistência",
  PARTE_SERIE: "Parte de série",
  MEDICAO: "Medição",
  OUTRAS: "Outras",
};

export const ESTADO_SALTO_LABEL: Record<string, string> = {
  A_INICIAR: "A iniciar",
  EM_CONSOLIDACAO: "Em consolidação",
  PRONTO: "Pronto",
  REVISITAR: "Revisitar",
};

// Tipos de passo na progressão de aprendizagem
export const TIPO_ETAPA_LABEL: Record<string, string> = {
  DRILL: "Drill",
  EDUCATIVO: "Educativo",
  EXERCICIO: "Exercício",
  PROGRESSAO: "Progressão",
  SALTO_COMPLETO: "Salto completo",
};
export const TIPOS_ETAPA = [
  "DRILL",
  "EDUCATIVO",
  "EXERCICIO",
  "PROGRESSAO",
  "SALTO_COMPLETO",
] as const;

// Estado de cada passo do progresso do atleta
export const ESTADO_PASSO_LABEL: Record<string, string> = {
  A_TREINAR: "A treinar",
  DOMINADO: "Dominado",
  REVISITAR: "Revisitar",
};

// Categorias de bloco (caixinha) na aprendizagem de saltos
export const CATEGORIA_BLOCO_LABEL: Record<string, string> = {
  PROGRESSAO: "Progressão",
  DRILL: "Drill",
  REQUISITO: "Requisito",
  FISICO: "Físico",
};
export const CATEGORIAS_BLOCO = [
  "PROGRESSAO",
  "DRILL",
  "REQUISITO",
  "FISICO",
] as const;
// Cores por categoria (tokens do tema "Equipamento")
export const CATEGORIA_BLOCO_COR: Record<string, string> = {
  PROGRESSAO: "var(--eq-green)",
  DRILL: "var(--eq-gold)",
  REQUISITO: "#2A6FDB",
  FISICO: "#C2410C",
};

// Famílias de salto (árvore de progressão)
export const FAMILIA_SALTO_LABEL: Record<string, string> = {
  FRENTE: "À frente",
  ATRAS: "Atrás",
  PIRUETAS: "Piruetas",
  MULTIPLOS: "Múltiplos",
};
export const FAMILIAS_SALTO = ["FRENTE", "ATRAS", "PIRUETAS", "MULTIPLOS"] as const;
export const FAMILIA_SALTO_COR: Record<string, string> = {
  FRENTE: "#2A6FDB",
  ATRAS: "#C2410C",
  PIRUETAS: "var(--eq-gold)",
  MULTIPLOS: "var(--eq-green)",
};

export const PRIORIDADE_LABEL: Record<number, string> = {
  1: "Alta",
  2: "Média",
  3: "Baixa",
};

// Lesão e recuperação
export const GRAVIDADE_LESAO_LABEL: Record<string, string> = {
  LEVE: "Leve",
  MODERADA: "Moderada",
  GRAVE: "Grave",
};
export const GRAVIDADES_LESAO = ["LEVE", "MODERADA", "GRAVE"] as const;
export const GRAVIDADE_LESAO_COR: Record<string, string> = {
  LEVE: "#16a34a",
  MODERADA: "#f59e0b",
  GRAVE: "#dc2626",
};
export const ESTADO_LESAO_LABEL: Record<string, string> = {
  ATIVA: "Em recuperação",
  RECUPERADO: "Recuperado",
};
export const ESTADO_FASE_LABEL: Record<string, string> = {
  NAO_INICIADA: "Por iniciar",
  EM_CURSO: "Em curso",
  CONCLUIDA: "Concluída",
};
export const ESTADOS_FASE = ["NAO_INICIADA", "EM_CURSO", "CONCLUIDA"] as const;
export const RESPONSAVEL_PLANO_LABEL: Record<string, string> = {
  FISIO: "Fisioterapeuta",
  PREPARADOR: "Preparador físico",
};

// Escalão FIG (provas internacionais)
export const ESCALAO_FIG_LABEL: Record<string, string> = {
  AG1: "AG1 (11–12)",
  AG2: "AG2 (13–14)",
  JUNIOR: "Junior (15–16)",
  AG3: "AG3 (17–21)",
  SENIOR: "Sénior",
};
export const ESCALOES_FIG = ["AG1", "AG2", "JUNIOR", "AG3", "SENIOR"] as const;
