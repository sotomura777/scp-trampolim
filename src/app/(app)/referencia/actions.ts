"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

const CHAVES_PERMITIDAS = [
  "minimos",
  "requisitosF1",
  "requisitosF1Primeira",
  "elite",
] as const;
export type ChaveConfig = (typeof CHAVES_PERMITIDAS)[number];

// Forma esperada de cada tabela de referência — um payload malformado
// ficava gravado e os consumidores passavam a devolver lixo em silêncio.
const SCHEMAS: Record<ChaveConfig, z.ZodType> = {
  // `${esp}:${cat}` -> escalao -> valor
  minimos: z.record(
    z.string().max(60),
    z.record(z.string().max(30), z.number().min(0).max(200)),
  ),
  // escalao -> lista de requisitos (texto)
  requisitosF1: z.record(z.string().max(30), z.array(z.string().max(300))),
  requisitosF1Primeira: z.record(
    z.string().max(30),
    z.array(z.string().max(300)),
  ),
  // `${escalao}:${genero}` -> requisitos de ingresso
  elite: z.record(
    z.string().max(60),
    z.object({
      ddMinF2: z.number().min(0).max(30),
      total: z.number().min(0).max(200),
      nota: z.string().max(300),
    }),
  ),
};

export type ActionResult = { ok: boolean; error?: string };

// Guarda uma das tabelas de referência editáveis em Configuracao.
export async function guardarConfig(
  chave: ChaveConfig,
  valor: unknown,
): Promise<ActionResult> {
  if (!CHAVES_PERMITIDAS.includes(chave)) {
    return { ok: false, error: "Chave de configuração inválida." };
  }
  const parsed = SCHEMAS[chave].safeParse(valor);
  if (!parsed.success) {
    return { ok: false, error: "Valor inválido para esta tabela." };
  }

  try {
    const json = valor as Prisma.InputJsonValue;
    await prisma.configuracao.upsert({
      where: { chave },
      create: { chave, valor: json },
      update: { valor: json },
    });
    revalidatePath("/referencia");
    return { ok: true };
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Não foi possível guardar." };
  }
}
