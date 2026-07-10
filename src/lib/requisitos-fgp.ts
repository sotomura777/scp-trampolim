// Validador estruturado dos requisitos do 1º exercício (F1) da FGP.
// Baseado nos atributos do salto: quartos de mortal (1 = 90° de rotação
// transversal/mortal), meias piruetas (1 = 180° de rotação longitudinal),
// posição de saída/receção (Pés/Sentado/Ventral/Dorsal), posição do corpo
// (Grupado/Carpado/Empranchado) e direção da rotação (Frente/Atrás/Lateral).
//
// Só a Divisão Base está estruturada (regras conhecidas). Para a 1ª Divisão,
// o painel cai para a checklist de referência em texto (config editável).

export type SaltoFgp = {
  quartosMortal: number;
  meiasPiruetas: number;
  posicaoSaida: string;
  posicaoRececao: string;
  posicaoCorpo: string;
  direcao: string;
};

export type RequisitoFgp = { ok: boolean; label: string };
export type ResultadoFgp = {
  estruturado: boolean; // false => usar checklist de referência em texto
  aviso?: string;
  requisitos: RequisitoFgp[];
  cumpre: boolean;
};

const transv = (s: SaltoFgp) => s.quartosMortal * 90; // graus de mortal
const longi = (s: SaltoFgp) => s.meiasPiruetas * 180; // graus de pirueta
const rececao = (s: SaltoFgp, ...vals: string[]) =>
  vals.includes(s.posicaoRececao);
const dir = (s: SaltoFgp, d: string) => s.direcao === d;
const corpo = (s: SaltoFgp, c: string) => s.posicaoCorpo === c;

// Regra FGP: os requisitos têm de ser realizados por saltos SEPARADOS
// ("exceto se mencionado"). Cada regra declara os "lugares" (slots) que
// consome — um predicado por salto necessário — e a validação atribui um
// salto distinto a cada lugar. Regras com `partilha` avaliam sobre a série
// toda (casos em que o manual permite partilhar, ex.: "1 desses...").
type Pred = (s: SaltoFgp) => boolean;
type RegraDef = {
  label: string | ((ss: SaltoFgp[]) => string);
  slots: Pred[];
  partilha?: (ss: SaltoFgp[]) => boolean;
};

const REGRAS_BASE: Record<string, RegraDef[]> = {
  INFANTIL: [
    {
      label: "1 salto com receção dorsal ou ventral",
      slots: [(s) => rececao(s, "Dorsal", "Ventral")],
    },
    {
      label: "1 salto com ≥360° de rotação longitudinal (pirueta)",
      slots: [(s) => longi(s) >= 360],
    },
    {
      label: "1 salto com receção sentado",
      slots: [(s) => rececao(s, "Sentado")],
    },
  ],
  INICIADO: [
    {
      label: "2 saltos com ≥270° transversal (um à frente, outro atrás)",
      slots: [
        (s) => transv(s) >= 270 && dir(s, "Frente"),
        (s) => transv(s) >= 270 && dir(s, "Atras"),
      ],
    },
    {
      label: "¼ mortal atrás com 180° de pirueta, receção ventral",
      slots: [
        (s) =>
          s.quartosMortal === 1 &&
          dir(s, "Atras") &&
          longi(s) >= 180 &&
          rececao(s, "Ventral"),
      ],
    },
    {
      label: "¼ mortal atrás (receção dorsal)",
      slots: [
        (s) => s.quartosMortal === 1 && dir(s, "Atras") && rececao(s, "Dorsal"),
      ],
    },
  ],
  JUVENIL: [
    {
      label: (ss) => {
        const n = ss.filter((s) => transv(s) >= 270).length;
        return `4 saltos com ≥270° de rotação transversal (tens ${n})`;
      },
      slots: [
        (s) => transv(s) >= 270,
        (s) => transv(s) >= 270,
        (s) => transv(s) >= 270,
        (s) => transv(s) >= 270,
      ],
    },
    {
      // "1 desses" — partilha explícita com os 4 do requisito anterior.
      label: "1 desses com receção ventral ou dorsal",
      slots: [],
      partilha: (ss) =>
        ss.some((s) => transv(s) >= 270 && rececao(s, "Ventral", "Dorsal")),
    },
  ],
  JUNIOR: [
    {
      label: "¾ mortal para receção dorsal ou ventral",
      slots: [(s) => s.quartosMortal === 3 && rececao(s, "Dorsal", "Ventral")],
    },
    {
      label: "Mortal atrás encarpado",
      slots: [
        (s) => s.quartosMortal === 4 && dir(s, "Atras") && corpo(s, "Carpado"),
      ],
    },
    {
      label: "Mortal atrás empranchado",
      slots: [
        (s) =>
          s.quartosMortal === 4 && dir(s, "Atras") && corpo(s, "Empranchado"),
      ],
    },
    {
      label: "Barani encarpado",
      slots: [
        (s) =>
          s.quartosMortal === 4 &&
          dir(s, "Frente") &&
          s.meiasPiruetas === 1 &&
          corpo(s, "Carpado"),
      ],
    },
  ],
  SENIOR: [
    {
      label: "¾ mortal para receção ventral ou dorsal",
      slots: [(s) => s.quartosMortal === 3 && rececao(s, "Ventral", "Dorsal")],
    },
    {
      label: "Mortal atrás encarpado",
      slots: [
        (s) => s.quartosMortal === 4 && dir(s, "Atras") && corpo(s, "Carpado"),
      ],
    },
    {
      label: "Mortal atrás empranchado",
      slots: [
        (s) =>
          s.quartosMortal === 4 && dir(s, "Atras") && corpo(s, "Empranchado"),
      ],
    },
    {
      label: "Barani empranchado",
      slots: [
        (s) =>
          s.quartosMortal === 4 &&
          dir(s, "Frente") &&
          s.meiasPiruetas === 1 &&
          corpo(s, "Empranchado"),
      ],
    },
  ],
};

// Atribui um salto DISTINTO a cada lugar (emparelhamento máximo, algoritmo
// de Kuhn com caminhos aumentantes — série tem ≤12 saltos, é instantâneo).
function atribuirDistintos(saltos: SaltoFgp[], slots: Pred[]): boolean[] {
  const donoDoSalto = new Array<number>(saltos.length).fill(-1);
  const slotOk = new Array<boolean>(slots.length).fill(false);
  function tenta(i: number, visto: boolean[]): boolean {
    for (let j = 0; j < saltos.length; j++) {
      if (visto[j] || !slots[i](saltos[j])) continue;
      visto[j] = true;
      if (donoDoSalto[j] === -1 || tenta(donoDoSalto[j], visto)) {
        donoDoSalto[j] = i;
        return true;
      }
    }
    return false;
  }
  for (let i = 0; i < slots.length; i++)
    slotOk[i] = tenta(i, new Array<boolean>(saltos.length).fill(false));
  return slotOk;
}

export function validarF1Fgp(
  saltos: SaltoFgp[],
  escalao: string | null,
  divisao: string,
): ResultadoFgp {
  if (!escalao) {
    return {
      estruturado: false,
      cumpre: false,
      requisitos: [],
      aviso: "Escolhe o escalão para validar o 1º exercício.",
    };
  }
  if (divisao !== "BASE") {
    return {
      estruturado: false,
      cumpre: false,
      requisitos: [],
      aviso:
        "1ª Divisão: requisitos não estruturados — ver checklist de referência.",
    };
  }
  const regras = REGRAS_BASE[escalao];
  if (!regras) {
    return {
      estruturado: false,
      cumpre: false,
      requisitos: [],
      aviso: "Escalão sem requisitos estruturados — ver referência.",
    };
  }
  // Junta os lugares de todas as regras e atribui saltos distintos.
  const todosSlots: Pred[] = [];
  const idxPorRegra = regras.map((r) =>
    r.slots.map((p) => todosSlots.push(p) - 1),
  );
  const slotOk = atribuirDistintos(saltos, todosSlots);
  const requisitos = regras.map((r, k) => ({
    ok:
      idxPorRegra[k].every((i) => slotOk[i]) &&
      (r.partilha ? r.partilha(saltos) : true),
    label: typeof r.label === "function" ? r.label(saltos) : r.label,
  }));
  return {
    estruturado: true,
    cumpre: requisitos.every((r) => r.ok),
    requisitos,
  };
}
