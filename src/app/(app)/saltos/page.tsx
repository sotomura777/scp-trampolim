import { prisma } from "@/lib/prisma";
import { SaltosClient } from "./saltos-client";

export default async function SaltosPage() {
  const saltos = await prisma.salto.findMany({
    orderBy: [{ grupo: "asc" }, { dd: "asc" }, { nome: "asc" }],
    select: {
      id: true,
      codigoFIG: true,
      nome: true,
      grupo: true,
      dd: true,
      quartosMortal: true,
      meiasPiruetas: true,
      posicaoSaida: true,
      posicaoRececao: true,
      posicaoCorpo: true,
      direcao: true,
    },
  });

  return <SaltosClient saltos={saltos} />;
}
