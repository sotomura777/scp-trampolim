import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import {
  MINIMOS_APURAMENTO,
  REQUISITOS_F1_BASE,
  ELITE_INGRESSO,
} from "../src/lib/fgp";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

async function main() {
  const itens: [string, unknown][] = [
    ["minimos", MINIMOS_APURAMENTO],
    ["requisitosF1", REQUISITOS_F1_BASE],
    ["elite", ELITE_INGRESSO],
  ];
  for (const [chave, valor] of itens) {
    await prisma.configuracao.upsert({
      where: { chave },
      create: { chave, valor: valor as never },
      update: {}, // não sobrepor valores já editados pelo utilizador
    });
  }
  console.log("Configuração FGP semeada (sem sobrepor edições):", itens.map((i) => i[0]).join(", "));
  await prisma.$disconnect();
}
main().catch((e) => { console.error(e); process.exit(1); });
