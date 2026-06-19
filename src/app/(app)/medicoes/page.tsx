import { prisma } from "@/lib/prisma";
import { MedicoesClient } from "./medicoes-client";

export default async function MedicoesPage() {
  const categorias = await prisma.categoriaMedicao.findMany({
    orderBy: [{ ativo: "desc" }, { ordem: "asc" }, { nome: "asc" }],
  });
  return (
    <MedicoesClient
      categorias={categorias.map((c) => ({
        id: c.id,
        nome: c.nome,
        tipo: c.tipo,
        ordem: c.ordem,
        ativo: c.ativo,
      }))}
    />
  );
}
