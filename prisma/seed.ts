import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}
function pick<T>(arr: T[]): T {
  return arr[randInt(0, arr.length - 1)];
}
function chance(p: number): boolean {
  return Math.random() < p;
}
function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

/** Interpola a cor do badge: verde Sporting (nível 0) -> dourado (nível 10). */
function corNivel(numero: number): string {
  const t = numero / 10;
  const from = { r: 0x00, g: 0x66, b: 0x33 };
  const to = { r: 0xd4, g: 0xaf, b: 0x37 };
  const r = Math.round(from.r + t * (to.r - from.r));
  const g = Math.round(from.g + t * (to.g - from.g));
  const b = Math.round(from.b + t * (to.b - from.b));
  const hex = (v: number) => v.toString(16).padStart(2, "0");
  return `#${hex(r)}${hex(g)}${hex(b)}`;
}

// 30 saltos de exemplo (notação ao estilo do código FIG de trampolim).
const SALTOS: {
  codigoFIG: string;
  nome: string;
  grupo: string;
  dd: number;
  categoria: string;
}[] = [
  { codigoFIG: "STR", nome: "Salto direito", grupo: "Saltos de base", dd: 0.0, categoria: "Pés" },
  { codigoFIG: "TUC", nome: "Salto engrupado", grupo: "Saltos de base", dd: 0.0, categoria: "Pés" },
  { codigoFIG: "PIK", nome: "Salto carpado", grupo: "Saltos de base", dd: 0.0, categoria: "Pés" },
  { codigoFIG: "STD", nome: "Salto afastado", grupo: "Saltos de base", dd: 0.0, categoria: "Pés" },
  { codigoFIG: "12", nome: "Meia pirueta", grupo: "Piruetas", dd: 0.1, categoria: "Pés" },
  { codigoFIG: "10", nome: "Pirueta completa (em pé)", grupo: "Piruetas", dd: 0.1, categoria: "Pés" },
  { codigoFIG: "SEA", nome: "Queda sentado", grupo: "Quedas", dd: 0.0, categoria: "Sentado" },
  { codigoFIG: "SWH", nome: "Swivel hips", grupo: "Quedas", dd: 0.1, categoria: "Sentado" },
  { codigoFIG: "BAC", nome: "Queda de costas", grupo: "Quedas", dd: 0.0, categoria: "Costas" },
  { codigoFIG: "FRO", nome: "Queda de ventre", grupo: "Quedas", dd: 0.0, categoria: "Ventre" },
  { codigoFIG: "12-SEA", nome: "Meia pirueta para sentado", grupo: "Quedas", dd: 0.1, categoria: "Sentado" },
  { codigoFIG: "CODY", nome: "Cody engrupado", grupo: "Mortais atrás", dd: 0.5, categoria: "Pés" },
  { codigoFIG: "40o", nome: "Mortal atrás engrupado", grupo: "Mortais atrás", dd: 0.5, categoria: "Pés" },
  { codigoFIG: "40<", nome: "Mortal atrás carpado", grupo: "Mortais atrás", dd: 0.5, categoria: "Pés" },
  { codigoFIG: "40/", nome: "Mortal atrás esticado", grupo: "Mortais atrás", dd: 0.5, categoria: "Pés" },
  { codigoFIG: "41/", nome: "Mortal atrás c/ meia pirueta", grupo: "Mortais atrás", dd: 0.6, categoria: "Pés" },
  { codigoFIG: "42/", nome: "Mortal atrás c/ pirueta (Full)", grupo: "Mortais atrás", dd: 0.6, categoria: "Pés" },
  { codigoFIG: "43/", nome: "Rudolph", grupo: "Piruetas", dd: 0.7, categoria: "Pés" },
  { codigoFIG: "45/", nome: "Randolph", grupo: "Piruetas", dd: 0.9, categoria: "Pés" },
  { codigoFIG: "41o", nome: "Barani engrupado", grupo: "Mortais à frente", dd: 0.5, categoria: "Pés" },
  { codigoFIG: "41<", nome: "Barani carpado", grupo: "Mortais à frente", dd: 0.6, categoria: "Pés" },
  { codigoFIG: "40o-F", nome: "Mortal à frente engrupado", grupo: "Mortais à frente", dd: 0.5, categoria: "Pés" },
  { codigoFIG: "50o", nome: "Ball-out engrupado", grupo: "Mortais à frente", dd: 0.6, categoria: "Pés" },
  { codigoFIG: "51o", nome: "Ball-out barani", grupo: "Mortais à frente", dd: 0.7, categoria: "Pés" },
  { codigoFIG: "800o", nome: "Duplo mortal atrás engrupado", grupo: "Mortais duplos", dd: 1.0, categoria: "Pés" },
  { codigoFIG: "800<", nome: "Duplo mortal atrás carpado", grupo: "Mortais duplos", dd: 1.2, categoria: "Pés" },
  { codigoFIG: "801<", nome: "Barani-out carpado (fliffis)", grupo: "Mortais duplos", dd: 1.5, categoria: "Pés" },
  { codigoFIG: "811o", nome: "Fliffis engrupado", grupo: "Mortais duplos", dd: 1.4, categoria: "Pés" },
  { codigoFIG: "813o", nome: "Fliffis Rudy", grupo: "Mortais duplos", dd: 1.6, categoria: "Pés" },
  { codigoFIG: "822/", nome: "Full-in full-out esticado", grupo: "Mortais duplos", dd: 1.8, categoria: "Pés" },
];

// Passagens (sequências de saltos) — definidas por códigos FIG.
const PASSAGENS: { nome: string; codes: string[] }[] = [
  { nome: "Passagem base", codes: ["STR", "TUC", "PIK", "STD", "SEA", "BAC"] },
  { nome: "Passagem mortais atrás", codes: ["40o", "40<", "40/", "41/", "42/"] },
  { nome: "Passagem barani + ball-out", codes: ["41o", "41<", "50o", "51o"] },
  { nome: "Passagem duplos", codes: ["800o", "800<", "811o"] },
  { nome: "Passagem mista", codes: ["CODY", "40o", "41o", "43/", "45/"] },
];

// Séries (sequências de saltos) com tipo.
const SERIES: { nome: string; tipo: string; codes: string[] }[] = [
  { nome: "Série obrigatória base", tipo: "OBRIGATORIA", codes: ["40/", "41/", "42/", "40o", "41o"] },
  { nome: "Série voluntária", tipo: "VOLUNTARIA", codes: ["43/", "45/", "800o", "811o"] },
  { nome: "Série de treino", tipo: "TREINO", codes: ["TUC", "PIK", "40o", "41o", "SEA", "BAC"] },
];

// ---------------------------------------------------------------------------
// Seed
// ---------------------------------------------------------------------------

async function main() {
  console.log("A iniciar seed...");

  // Reset (ordem filhos -> pais).
  await prisma.marcacaoRequisito.deleteMany();
  await prisma.requisitoNivel.deleteMany();
  await prisma.saltoSerie.deleteMany();
  await prisma.passagemSalto.deleteMany();
  await prisma.saltoAprendizagem.deleteMany();
  await prisma.serie.deleteMany();
  await prisma.passagem.deleteMany();
  await prisma.plano.deleteMany();
  await prisma.objetivo.deleteMany();
  await prisma.problemaTecnico.deleteMany();
  await prisma.notaAtleta.deleteMany();
  await prisma.registoSessao.deleteMany();
  await prisma.inscricaoCompeticao.deleteMany();
  await prisma.sessao.deleteMany();
  await prisma.sessaoTemplate.deleteMany();
  await prisma.competicao.deleteMany();
  await prisma.atleta.deleteMany();
  await prisma.grupoOpcionais.deleteMany();
  await prisma.nivel.deleteMany();
  await prisma.salto.deleteMany();
  await prisma.user.deleteMany();

  // --- Utilizadores (sem autenticação nesta fase) ---
  await prisma.user.create({
    data: { email: "admin@scptrampolim.pt", name: "Admin SCP", role: "ADMIN" },
  });
  await prisma.user.create({
    data: {
      email: "treinador@scptrampolim.pt",
      name: "Treinador SCP",
      role: "TREINADOR",
    },
  });
  console.log("OK: 2 utilizadores (admin + treinador)");

  // --- Saltos ---
  await prisma.salto.createMany({ data: SALTOS });
  const saltos = await prisma.salto.findMany();
  const byCodigo = new Map(saltos.map((s) => [s.codigoFIG, s]));
  console.log(`OK: ${saltos.length} saltos`);

  const ddDe = (codes: string[]) =>
    round1(codes.reduce((s, c) => s + (byCodigo.get(c)?.dd ?? 0), 0));
  const nestedSaltos = (codes: string[]) => ({
    create: codes.map((c, ordem) => ({ saltoId: byCodigo.get(c)!.id, ordem })),
  });

  // --- Passagens ---
  const passagens: { id: string; nome: string }[] = [];
  for (const p of PASSAGENS) {
    const created = await prisma.passagem.create({
      data: { nome: p.nome, ddTotal: ddDe(p.codes), saltos: nestedSaltos(p.codes) },
    });
    passagens.push({ id: created.id, nome: created.nome });
  }
  console.log(`OK: ${passagens.length} passagens`);

  // --- Séries ---
  const series: { id: string; nome: string }[] = [];
  for (const s of SERIES) {
    const created = await prisma.serie.create({
      data: {
        nome: s.nome,
        tipo: s.tipo as never,
        ddTotal: ddDe(s.codes),
        saltos: nestedSaltos(s.codes),
      },
    });
    series.push({ id: created.id, nome: created.nome });
  }
  console.log(`OK: ${series.length} séries`);

  // --- Planos ---
  const refItem = (
    kind: "serie" | "passagem",
    ref: { id: string; nome: string },
    vezes: number,
  ) => ({ kind, refId: ref.id, nome: ref.nome, vezes, notas: "" });
  const textoItem = (texto: string, detalhe = "") => ({
    kind: "texto" as const,
    texto,
    detalhe,
  });

  const planos = [
    {
      tipo: "TRAMPOLIM",
      nome: "Plano trampolim — base",
      descricao: "Sessão de trampolim para escalões base.",
      duracaoMin: 60,
      favorito: true,
      tags: "base,trampolim",
      itens: [
        refItem("passagem", passagens[0], 2),
        refItem("serie", series[2], 3),
        refItem("serie", series[0], 2),
      ],
    },
    {
      tipo: "TRAMPOLIM",
      nome: "Plano trampolim — avançado",
      descricao: "Sessão com duplos e séries voluntárias.",
      duracaoMin: 75,
      favorito: false,
      tags: "avancado,duplos",
      itens: [
        refItem("passagem", passagens[3], 2),
        refItem("passagem", passagens[4], 2),
        refItem("serie", series[1], 3),
      ],
    },
    {
      tipo: "AQUECIMENTO",
      nome: "Aquecimento geral",
      descricao: "Aquecimento padrão de início de treino.",
      duracaoMin: 15,
      favorito: true,
      tags: "geral",
      itens: [
        textoItem("Corrida contínua", "5 min"),
        textoItem("Mobilidade articular (tornozelos, ancas, ombros)", "5 min"),
        textoItem("Saltos básicos no trampolim", "5 min"),
      ],
    },
    {
      tipo: "PREP_FISICA",
      nome: "Core e impulsão",
      descricao: "Reforço de core e potência de impulsão.",
      duracaoMin: 25,
      favorito: false,
      tags: "core,forca",
      itens: [
        textoItem("Prancha frontal", "3x 40s"),
        textoItem("Prancha lateral", "3x 30s/lado"),
        textoItem("Agachamento com salto", "4x 10"),
      ],
    },
    {
      tipo: "PASSAGEM_TECNICA",
      nome: "Correção de posições",
      descricao: "Trabalho técnico de formas no ar.",
      duracaoMin: 15,
      favorito: false,
      tags: "tecnica,posicao",
      itens: [
        textoItem("Engrupado e carpado no chão", "10 reps"),
        textoItem("Queda de costas controlada", "8 reps"),
      ],
    },
    {
      tipo: "ALONGAMENTO",
      nome: "Alongamento final",
      descricao: "Retorno à calma e flexibilidade.",
      duracaoMin: 10,
      favorito: false,
      tags: "final,flexibilidade",
      itens: [
        textoItem("Alongamento de isquiotibiais", "2x 30s"),
        textoItem("Alongamento de ombros", "2x 30s"),
      ],
    },
  ];

  for (const p of planos) {
    const { itens, tipo, ...resto } = p;
    await prisma.plano.create({
      data: { ...resto, tipo: tipo as never, itens: itens as never },
    });
  }
  console.log(`OK: ${planos.length} planos`);

  // --- Níveis 0..10 com 3-6 requisitos aleatórios ---
  let totalReq = 0;
  for (let numero = 0; numero <= 10; numero++) {
    const nReq = randInt(3, 6);
    const maxIdx = Math.min(
      saltos.length - 1,
      Math.floor(((numero + 1) / 11) * saltos.length) + 4,
    );
    const saltosOrd = [...saltos].sort((a, b) => a.dd - b.dd);
    const elegiveis = saltosOrd.slice(0, maxIdx + 1);

    const requisitos = Array.from({ length: nReq }, (_, i) => {
      const obrigatorio = i === 0 ? true : chance(0.5);
      if (chance(0.6)) {
        const salto = pick(elegiveis);
        return {
          tipo: "SALTO",
          obrigatorio,
          saltoId: salto.id,
          descricao: `Executar ${salto.nome} (${salto.codigoFIG})`,
          xp: 10 + randInt(0, 15),
        };
      }
      const numSaltos = randInt(5, 10);
      const ddMin = round1(0.5 + numero * 0.4);
      return {
        tipo: "SERIE_DD",
        obrigatorio,
        ddMinima: ddMin,
        numSaltosSerie: numSaltos,
        descricao: `Série de ${numSaltos} saltos com DD mínima de ${ddMin.toFixed(1)}`,
        xp: 20 + randInt(0, 20),
      };
    });

    await prisma.nivel.create({
      data: {
        numero,
        nome: `Nível ${numero}`,
        descricao: `Requisitos técnicos do nível ${numero}.`,
        cor: corNivel(numero),
        requisitos: { create: requisitos as never },
      },
    });
    totalReq += requisitos.length;
  }
  console.log(`OK: 11 níveis (0-10) com ${totalReq} requisitos no total`);

  console.log("Seed concluído.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
