import { prisma } from "@/lib/prisma";
import {
  MINIMOS_APURAMENTO,
  MINIMOS_SUSPEITOS,
  REQUISITOS_F1_BASE,
  ELITE_INGRESSO,
} from "@/lib/fgp";

// Estruturas das referências editáveis (guardadas em Configuracao).
export type FgpMinimos = Record<string, Record<string, number>>; // `${esp}:${cat}` -> escalao -> valor
export type FgpRequisitosF1 = Record<string, string[]>; // escalao -> requisitos
export type FgpElite = Record<
  string,
  { ddMinF2: number; total: number; nota: string }
>; // `${escalao}:${genero}` -> req

export type FgpConfig = {
  minimos: FgpMinimos;
  requisitosF1: FgpRequisitosF1;
  requisitosF1Primeira: FgpRequisitosF1;
  elite: FgpElite;
};

export const FGP_DEFAULTS: FgpConfig = {
  minimos: MINIMOS_APURAMENTO as FgpMinimos,
  requisitosF1: REQUISITOS_F1_BASE,
  requisitosF1Primeira: {},
  elite: ELITE_INGRESSO,
};

// Lê a config editável da BD, com fallback aos valores por defeito.
// Os mínimos fazem MERGE por categoria: categorias ausentes na config
// guardada (ex.: TRI:NIVEL_1..4, que o ecrã de edição não mostra) caem nos
// defeitos em vez de desaparecerem.
export async function getFgpConfig(): Promise<FgpConfig> {
  const rows = await prisma.configuracao.findMany({
    where: {
      chave: {
        in: ["minimos", "requisitosF1", "requisitosF1Primeira", "elite"],
      },
    },
  });
  const map = new Map(rows.map((r) => [r.chave, r.valor]));
  const minimosGuardados = map.get("minimos") as FgpMinimos | undefined;
  return {
    minimos: { ...FGP_DEFAULTS.minimos, ...(minimosGuardados ?? {}) },
    requisitosF1:
      (map.get("requisitosF1") as FgpRequisitosF1) ?? FGP_DEFAULTS.requisitosF1,
    requisitosF1Primeira:
      (map.get("requisitosF1Primeira") as FgpRequisitosF1) ??
      FGP_DEFAULTS.requisitosF1Primeira,
    elite: (map.get("elite") as FgpElite) ?? FGP_DEFAULTS.elite,
  };
}

// Mínimo de apuramento a partir de uma config (editável).
export function minimoDe(
  minimos: FgpMinimos,
  especialidade: string,
  categoria: string,
  escalao: string,
): { valor: number; suspeito: boolean } | null {
  const valor = minimos[`${especialidade}:${categoria}`]?.[escalao];
  if (valor == null) return null;
  // "Suspeito" = possível gralha do manual FGP. O aviso desaparece assim que
  // o valor for corrigido na página Referência (deixa de ser o do manual).
  const valorManual = (MINIMOS_APURAMENTO as FgpMinimos)[
    `${especialidade}:${categoria}`
  ]?.[escalao];
  return {
    valor,
    suspeito:
      MINIMOS_SUSPEITOS.has(`${especialidade}:${categoria}:${escalao}`) &&
      valor === valorManual,
  };
}
