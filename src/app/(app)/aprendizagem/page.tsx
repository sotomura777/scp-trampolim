import { Suspense } from "react";
import { prisma } from "@/lib/prisma";
import { AprendizagemClient } from "./aprendizagem-client";

export default async function AprendizagemPage() {
  const saltosRaw = await prisma.salto.findMany({
    orderBy: [{ grupo: "asc" }, { dd: "asc" }, { nome: "asc" }],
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
  });

  return (
    <Suspense>
      <AprendizagemClient saltos={saltosRaw} />
    </Suspense>
  );
}
