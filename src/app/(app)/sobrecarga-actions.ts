"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";

export type ActionResult = { ok: boolean; error?: string };

// Guarda os limites de sobrecarga (laranja/vermelho por métrica+período).
export async function guardarLimitesSobrecarga(
  limites: unknown,
): Promise<ActionResult> {
  if (typeof limites !== "object" || limites === null)
    return { ok: false, error: "Dados inválidos." };
  try {
    await prisma.configuracao.upsert({
      where: { chave: "sobrecargaLimites" },
      create: { chave: "sobrecargaLimites", valor: limites as never },
      update: { valor: limites as never },
    });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Erro ao guardar limites." };
  }
  revalidatePath("/inicio");
  return { ok: true };
}
