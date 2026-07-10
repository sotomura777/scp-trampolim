"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import {
  escalaoPorData,
  escalaoFigSugerido,
  epocaAtual,
} from "@/lib/semana";

const escaloDe = (d: Date) => escalaoPorData(d.toISOString().slice(0, 10));

// Validação da foto: tem de ser uma imagem (data URL base64 ou URL http) e não
// pode exceder o limite de tamanho. Protege contra conteúdo arbitrário/abuso,
// já que o redimensionamento só acontece do lado do cliente.
const fotoValor = z
  .string()
  .max(2_000_000, "Imagem demasiado grande.")
  .refine(
    (v) =>
      v === "" ||
      /^data:image\/(jpeg|jpg|png|webp|gif);base64,/i.test(v) ||
      /^https?:\/\//i.test(v),
    "Formato de imagem inválido (tem de ser uma imagem).",
  );

const divisoes = ["BASE", "PRIMEIRA_DIVISAO", "ELITE"] as const;
const generos = ["MASCULINO", "FEMININO"] as const;
const escaloesFig = ["AG1", "AG2", "JUNIOR", "AG3", "SENIOR"] as const;

// Escalão é calculado automaticamente pela data de nascimento (idade no ano civil).
const atletaSchema = z
  .object({
    nome: z.string().trim().min(1, "Nome obrigatório").max(120),
    numeroFiliado: z.string().trim().max(40).nullable().optional(),
    email: z.string().trim().max(200).nullable().optional(),
    dataNascimento: z.coerce.date({ message: "Data de nascimento inválida" }),
    genero: z.enum(generos).nullable().optional(),
    divisao: z.enum(divisoes, { message: "Categoria inválida" }),
    escalaoFig: z.enum(escaloesFig).nullable().optional(),
    treinadorPrincipalId: z.string().nullable().optional(),
    foto: fotoValor.nullable().optional(), // data URL (base64) ou URL
    contacto: z.string().trim().max(300).nullable().optional(),
    ativo: z.boolean().optional(),
  })
  .superRefine((v, ctx) => {
    // Elite só a partir de Júnior (escalão calculado pela idade)
    const escalao = escaloDe(v.dataNascimento);
    if (v.divisao === "ELITE" && escalao !== "JUNIOR" && escalao !== "SENIOR") {
      ctx.addIssue({
        code: "custom",
        message: "Elite só está disponível a partir de Júnior (pela idade).",
        path: ["divisao"],
      });
    }
  });

export type ActionResult = { ok: boolean; error?: string };

function montar(d: z.infer<typeof atletaSchema>) {
  return {
    nome: d.nome,
    numeroFiliado: d.numeroFiliado || null,
    email: d.email || null,
    dataNascimento: d.dataNascimento,
    genero: d.genero ?? null,
    escalao: escaloDe(d.dataNascimento),
    escalaoFig:
      d.escalaoFig ??
      escalaoFigSugerido(d.dataNascimento.toISOString().slice(0, 10)),
    divisao: d.divisao,
    treinadorPrincipalId: d.treinadorPrincipalId || null,
    foto: d.foto || null,
    contacto: d.contacto || null,
    ativo: d.ativo ?? true,
  };
}

// Regista a categoria da época atual no histórico (CategoriaAtleta).
async function registarCategoriaEpoca(atletaId: string, categoria: string) {
  const epoca = epocaAtual();
  await prisma.categoriaAtleta.upsert({
    where: { atletaId_epoca: { atletaId, epoca } },
    create: { atletaId, epoca, categoria: categoria as never },
    update: { categoria: categoria as never },
  });
}

export async function criarAtleta(data: unknown): Promise<ActionResult> {
  const parsed = atletaSchema.safeParse(data);
  if (!parsed.success)
    return { ok: false, error: parsed.error.issues[0]?.message };
  try {
    const dados = montar(parsed.data);
    const novo = await prisma.atleta.create({ data: dados });
    await registarCategoriaEpoca(novo.id, dados.divisao);
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Ocorreu um erro. Tenta novamente." };
  }
  revalidatePath("/atletas");
  return { ok: true };
}

export async function atualizarAtleta(
  id: string,
  data: unknown,
): Promise<ActionResult> {
  const parsed = atletaSchema.safeParse(data);
  if (!parsed.success)
    return { ok: false, error: parsed.error.issues[0]?.message };
  try {
    const dados = montar(parsed.data);
    await prisma.atleta.update({ where: { id }, data: dados });
    // Nota: a categoria por época NÃO é tocada aqui — define-se
    // explicitamente na tab Categorias da ficha (histórico por época).
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Ocorreu um erro. Tenta novamente." };
  }
  revalidatePath("/atletas");
  return { ok: true };
}

// Atualiza só a foto (upload direto ao clicar no avatar).
export async function definirFotoAtleta(
  id: string,
  foto: string | null,
): Promise<ActionResult> {
  if (foto !== null) {
    const parsed = fotoValor.safeParse(foto);
    if (!parsed.success)
      return { ok: false, error: parsed.error.issues[0]?.message };
  }
  try {
    await prisma.atleta.update({ where: { id }, data: { foto } });
  } catch (e) {
    console.error("definirFotoAtleta:", e);
    return { ok: false, error: "Erro ao guardar a foto." };
  }
  revalidatePath("/atletas");
  revalidatePath(`/atletas/${id}`);
  return { ok: true };
}

// Eliminar apaga TODO o histórico em cascata (registos de treino, provas,
// lesões, níveis). Com histórico, o servidor exige o nome escrito
// (confirmação forte); a alternativa reversível é marcar como inativo.
export type EliminarAtletaResult = ActionResult & {
  precisaConfirmacao?: boolean;
  resumo?: string;
};

export async function eliminarAtleta(
  id: string,
  confirmacaoNome?: string,
): Promise<EliminarAtletaResult> {
  try {
    const atleta = await prisma.atleta.findUnique({
      where: { id },
      select: { nome: true },
    });
    if (!atleta) return { ok: false, error: "Atleta não encontrado." };

    const [treinos, passagens, provas, lesoes] = await Promise.all([
      prisma.registoSessao.count({ where: { atletaId: id } }),
      prisma.registoPassagem.count({ where: { atletaId: id } }),
      prisma.inscricaoCompeticao.count({ where: { atletaId: id } }),
      prisma.lesao.count({ where: { atletaId: id } }),
    ]);
    const temHistorico = treinos + passagens + provas + lesoes > 0;

    if (temHistorico && confirmacaoNome?.trim() !== atleta.nome) {
      const partes = [
        treinos && `${treinos} treino(s) registado(s)`,
        passagens && `${passagens} passagem(ns)`,
        provas && `${provas} inscrição(ões) em provas`,
        lesoes && `${lesoes} lesão(ões)`,
      ].filter(Boolean);
      return {
        ok: false,
        precisaConfirmacao: true,
        resumo: partes.join(", "),
      };
    }

    await prisma.atleta.delete({ where: { id } });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Ocorreu um erro. Tenta novamente." };
  }
  revalidatePath("/atletas");
  return { ok: true };
}
