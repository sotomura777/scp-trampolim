import { prisma } from "@/lib/prisma";
import { AtletasClient } from "./atletas-client";

export default async function AtletasPage() {
  const [atletas, treinadores] = await Promise.all([
    prisma.atleta.findMany({
      orderBy: [{ ativo: "desc" }, { nome: "asc" }],
      select: {
        id: true,
        nome: true,
        dataNascimento: true,
        escalao: true,
        divisao: true,
        ativo: true,
        foto: true,
        contactoEnc: true,
        treinadorPrincipalId: true,
      },
    }),
    prisma.user.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
  ]);

  const dto = atletas.map((a) => ({
    ...a,
    dataNascimento: a.dataNascimento.toISOString().slice(0, 10),
  }));

  return <AtletasClient atletas={dto} treinadores={treinadores} />;
}
