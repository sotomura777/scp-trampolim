import "dotenv/config";
import { readFileSync } from "node:fs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

const CSV =
  process.argv[2] ??
  "/Users/pedroferreira/Desktop/Tabelas_Dificuldade(TableTR).csv";

// Mapeamento das 6 categorias FIG -> grupo em PT
const GRUPO: Record<string, string> = {
  "0 to 450": "0 a 450°",
  "Doubles back": "Duplos atrás",
  "Doubles front": "Duplos à frente",
  "Triples Back and Quads Front": "Triplos atrás / Quád. à frente",
  "Triples Front": "Triplos à frente",
  "Quads Back": "Quádruplos atrás",
};

async function main() {
  const linhas = readFileSync(CSV, "utf8").split(/\r?\n/);
  type Row = {
    codigoFIG: string;
    nome: string;
    grupo: string;
    dd: number;
  };
  const porCodigo = new Map<string, Row>();
  const colisoes: string[] = [];

  for (let i = 2; i < linhas.length; i++) {
    const c = linhas[i].split(";");
    const categoriaFIG = (c[0] ?? "").trim();
    const nome = (c[1] ?? "").trim();
    const codigo = (c[17] ?? "").trim();
    const ddStr = (c[18] ?? "").trim().replace(",", ".");
    if (!codigo || !categoriaFIG || !GRUPO[categoriaFIG]) continue;
    const dd = parseFloat(ddStr);
    if (Number.isNaN(dd)) continue;
    const row: Row = {
      codigoFIG: codigo,
      nome: nome || codigo,
      grupo: GRUPO[categoriaFIG],
      dd,
    };
    if (porCodigo.has(codigo))
      colisoes.push(`${codigo} (${porCodigo.get(codigo)!.nome} / ${nome})`);
    porCodigo.set(codigo, row); // último vence
  }

  let criados = 0;
  let atualizados = 0;
  for (const row of porCodigo.values()) {
    const existente = await prisma.salto.findUnique({
      where: { codigoFIG: row.codigoFIG },
      select: { id: true },
    });
    await prisma.salto.upsert({
      where: { codigoFIG: row.codigoFIG },
      create: row,
      update: { nome: row.nome, grupo: row.grupo, dd: row.dd },
    });
    if (existente) atualizados++;
    else criados++;
  }

  console.log(`Saltos FIG importados: ${porCodigo.size} únicos`);
  console.log(`  criados: ${criados} · atualizados: ${atualizados}`);
  console.log(`Colisões de código (último venceu): ${colisoes.length}`);
  for (const x of colisoes) console.log(`  - ${x}`);
  await prisma.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
