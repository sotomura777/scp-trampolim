import { prisma } from "@/lib/prisma";
import { PlanosClient } from "./planos-client";

export default async function PlanosPage() {
  const [planos, series, passagens] = await Promise.all([
    prisma.plano.findMany({
      orderBy: [{ favorito: "desc" }, { tipo: "asc" }, { nome: "asc" }],
    }),
    prisma.serie.findMany({
      orderBy: { nome: "asc" },
      select: { id: true, nome: true, ddTotal: true },
    }),
    prisma.passagem.findMany({
      orderBy: { nome: "asc" },
      select: { id: true, nome: true, ddTotal: true },
    }),
  ]);

  const planosDto = planos.map((p) => ({
    id: p.id,
    tipo: p.tipo,
    nome: p.nome,
    descricao: p.descricao,
    duracaoMin: p.duracaoMin,
    favorito: p.favorito,
    tags: p.tags,
    itens: (p.itens ?? []) as unknown as PlanoItem[],
  }));

  return (
    <PlanosClient planos={planosDto} series={series} passagens={passagens} />
  );
}

export type PlanoItem =
  | { kind: "serie" | "passagem"; refId: string; nome: string; vezes: number; notas?: string }
  | { kind: "texto"; texto: string; detalhe?: string };
