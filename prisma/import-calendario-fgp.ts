import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

// Calendário FGP 2026 — eventos relevantes para TRI/TRS/MT (secção 39 do doc).
// [mês(1-12), diaInicio, diaFim|null, título]
const EVENTOS: [number, number, number | null, string][] = [
  [1, 24, 25, "Taça de Portugal"],
  [2, 7, null, "Competição Inter Territorial"],
  [2, 21, null, "Taça de Portugal"],
  [3, 6, 7, "TM Maia"],
  [3, 14, null, "PQ; CNU"],
  [3, 14, 15, "TP 1ª; 2ª Divisão"],
  [3, 21, null, "CN 2D; I Open"],
  [3, 22, null, "Taça de Portugal"],
  [3, 27, 28, "TM Cantanhede / Open Cantanhede POR"],
  [4, 3, 5, "Campeonato Europeu — Portimão"],
  [4, 18, 19, "CN 1ª Divisão"],
  [5, 1, 2, "Gym for Life / CN Infantis"],
  [5, 9, 10, "TI Portimão"],
  [5, 16, 17, "TM Portimão"],
  [5, 23, 24, "CN 1ª Div / CN TRI/TRS"],
  [5, 30, 31, "CN"],
  [6, 4, null, "CN Infantis II Open / CN"],
  [6, 6, 7, "CN Infantis; Níveis / CN 1ª Div"],
  [6, 20, 21, "MGG / CN MT / CN Base"],
  [6, 27, 28, "CN Base"],
  [7, 4, 5, "TM Coimbra"],
  [8, 22, 30, "Jogos do Mediterrâneo (ITA)"],
  [9, 12, 13, "Campeonato do Mundo — Pamplona"],
  [11, 1, 15, "Jogos Olímpicos da Juventude — Dakar (SEN)"],
  [11, 1, 8, "CM Nanjing (CHN) / CMJ e CMGI Nanjing"],
  [12, 1, 8, "TP + CNU"],
  [12, 5, 6, "MZ Challenge"],
];

const utc = (m: number, d: number) => new Date(Date.UTC(2026, m - 1, d));

async function main() {
  // idempotente: remove só os oficiais de 2026 e reinsere
  const removidos = await prisma.evento.deleteMany({
    where: {
      tipo: "COMPETICAO_OFICIAL",
      data: { gte: utc(1, 1), lt: new Date(Date.UTC(2027, 0, 1)) },
    },
  });

  for (const [m, di, df, titulo] of EVENTOS) {
    await prisma.evento.create({
      data: {
        titulo,
        tipo: "COMPETICAO_OFICIAL",
        data: utc(m, di),
        dataFim: df ? utc(m, df) : null,
        cor: "#00794a",
        atletaId: null,
        notas: "Calendário oficial FGP 2026",
      },
    });
  }

  console.log(
    `Calendário FGP 2026: ${EVENTOS.length} eventos inseridos (removidos ${removidos.count} antigos).`,
  );
  await prisma.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
