// Validador do 1º exercício (requisitos especiais FIG Junior/WAGC 2025-2028).
// Baseado nos atributos do salto: quartos de mortal (1=90°), meias piruetas
// (1=180°), posição de saída e de receção (Pés/Sentado/Ventral/Dorsal).

export type SaltoFig = {
  quartosMortal: number;
  meiasPiruetas: number;
  posicaoSaida: string;
  posicaoRececao: string;
};

export type RequisitoFig = { ok: boolean; label: string };
export type ResultadoFig = {
  aplicavel: boolean;
  aviso?: string;
  requisitos: RequisitoFig[];
  cumpre: boolean;
};

const grausMortal = (s: SaltoFig) => s.quartosMortal * 90;
const grausPirueta = (s: SaltoFig) => s.meiasPiruetas * 180;
const caiVentral = (s: SaltoFig) => s.posicaoRececao === "Ventral";
const caiDorsal = (s: SaltoFig) => s.posicaoRececao === "Dorsal";
const caiFrenteOuCostas = (s: SaltoFig) => caiVentral(s) || caiDorsal(s);
const saiFrenteOuCostas = (s: SaltoFig) =>
  s.posicaoSaida === "Ventral" || s.posicaoSaida === "Dorsal";

export function validarPrimeiroExercicioFig(
  saltos: SaltoFig[],
  ag: string | null,
): ResultadoFig {
  if (!ag) {
    return {
      aplicavel: false,
      cumpre: false,
      requisitos: [],
      aviso: "Escolhe o escalão FIG para validar o 1º exercício.",
    };
  }
  if (ag === "SENIOR") {
    return {
      aplicavel: false,
      cumpre: false,
      requisitos: [],
      aviso:
        "Categoria absoluta (Sénior) — sem requisitos especiais do 1º exercício.",
    };
  }

  const reqs: RequisitoFig[] = [];
  const menos270 = saltos.filter((s) => grausMortal(s) < 270).length;

  if (ag === "AG1") {
    reqs.push({
      ok: saltos.some(caiVentral),
      label: "1 elemento a cair de frente (ventral)",
    });
    reqs.push({
      ok: saltos.some(caiDorsal),
      label: "1 elemento a cair de costas (dorsal)",
    });
    reqs.push({
      ok: saltos.some((s) => grausPirueta(s) >= 360 && grausMortal(s) >= 360),
      label: "1 elemento com ≥360° de pirueta e ≥360° de mortal",
    });
    reqs.push({
      ok: menos270 <= 2,
      label: `No máximo 2 elementos com <270° de mortal (tens ${menos270})`,
    });
  } else if (ag === "AG2" || ag === "JUNIOR") {
    reqs.push({
      ok: saltos.some(caiFrenteOuCostas),
      label: "1 elemento para frente ou costas",
    });
    reqs.push({
      ok: saltos.some(saiFrenteOuCostas),
      label: "1 elemento de frente ou costas",
    });
    reqs.push({
      ok: saltos.some((s) => grausMortal(s) >= 720),
      label: "1 duplo mortal (à frente ou atrás, com ou sem pirueta)",
    });
    reqs.push({
      ok: saltos.some((s) => grausPirueta(s) >= 540 && grausMortal(s) <= 450),
      label: "1 elemento com ≥540° de pirueta e ≤450° de mortal",
    });
    reqs.push({
      ok: menos270 <= 1,
      label: `No máximo 1 elemento com <270° de mortal (tens ${menos270})`,
    });
  } else if (ag === "AG3") {
    reqs.push({
      ok: saltos.some(caiFrenteOuCostas),
      label: "1 elemento para frente ou costas",
    });
    reqs.push({
      ok: saltos.some(saiFrenteOuCostas),
      label: "1 elemento de frente ou costas",
    });
    reqs.push({
      ok: saltos.length > 0 && saltos.every((s) => grausMortal(s) >= 270),
      label: "Todos os elementos com ≥270° de mortal",
    });
  } else {
    return {
      aplicavel: false,
      cumpre: false,
      requisitos: [],
      aviso: "Escalão sem requisitos definidos.",
    };
  }

  return {
    aplicavel: true,
    cumpre: reqs.every((r) => r.ok),
    requisitos: reqs,
  };
}
