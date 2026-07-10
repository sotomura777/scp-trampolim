import { Suspense } from "react";
import { prisma } from "@/lib/prisma";
import { AprendizagemClient } from "./aprendizagem-client";

// Lista leve para pesquisa/navegação; o fluxo completo (etapas + blocos)
// carrega-se apenas para o salto selecionado (?salto=). Antes, o catálogo
// inteiro com todas as etapas e descrições ia para o browser a cada visita.
export default async function AprendizagemPage({
  searchParams,
}: {
  searchParams: Promise<{ salto?: string }>;
}) {
  const { salto } = await searchParams;

  const lista = await prisma.salto.findMany({
    orderBy: [{ grupo: "asc" }, { dd: "asc" }, { nome: "asc" }],
    select: {
      id: true,
      codigoFIG: true,
      nome: true,
      grupo: true,
      _count: { select: { etapas: true } },
    },
  });

  const selId =
    salto && lista.some((s) => s.id === salto)
      ? salto
      : (lista.find((s) => s._count.etapas > 0)?.id ?? null);

  const sel = selId
    ? await prisma.salto.findUnique({
        where: { id: selId },
        select: {
          id: true,
          codigoFIG: true,
          nome: true,
          grupo: true,
          notasAprendizagem: true,
          etapas: {
            orderBy: [{ secao: "asc" }, { ramo: "asc" }, { ordem: "asc" }],
            select: {
              id: true,
              secao: true,
              ramo: true,
              ordem: true,
              titulo: true,
              obrigatorio: true,
              blocos: {
                orderBy: { ordem: "asc" },
                select: {
                  id: true,
                  ordem: true,
                  categoria: true,
                  nome: true,
                  descricao: true,
                  criterio: true,
                  obrigatorio: true,
                },
              },
            },
          },
        },
      })
    : null;

  const saltos = lista.map((s) => ({
    id: s.id,
    codigoFIG: s.codigoFIG,
    nome: s.nome,
    grupo: s.grupo,
    temFluxo: s._count.etapas > 0,
  }));

  return (
    <Suspense>
      <AprendizagemClient saltos={saltos} sel={sel} />
    </Suspense>
  );
}
