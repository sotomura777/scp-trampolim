import { prisma } from "@/lib/prisma";
import { PlanosClient } from "./planos-client";

export default async function PlanosPage() {
  const [planos, saltos, passagensRaw, medicoesRaw, exercicios] =
    await Promise.all([
      prisma.plano.findMany({
        orderBy: [{ tipo: "asc" }, { nome: "asc" }],
        select: { id: true, nome: true, tipo: true, itens: true },
      }),
      prisma.salto.findMany({
        orderBy: [{ dd: "asc" }, { nome: "asc" }],
        select: { id: true, codigoFIG: true, nome: true, dd: true },
      }),
      prisma.passagem.findMany({
        where: { tipo: { not: "MEDICAO" } },
        orderBy: { nome: "asc" },
        select: {
          id: true,
          nome: true,
          saltos: {
            orderBy: { ordem: "asc" },
            select: { salto: { select: { codigoFIG: true } } },
          },
        },
      }),
      prisma.passagem.findMany({
        where: { tipo: "MEDICAO" },
        orderBy: { nome: "asc" },
        select: {
          id: true,
          nome: true,
          saltos: {
            orderBy: { ordem: "asc" },
            select: { salto: { select: { codigoFIG: true } } },
          },
        },
      }),
      prisma.exercicio.findMany({
        orderBy: { nome: "asc" },
        select: {
          id: true,
          nome: true,
          categoria: true,
          series: true,
          reps: true,
          peso: true,
        },
      }),
    ]);

  const mapPass = (
    ps: { id: string; nome: string; saltos: { salto: { codigoFIG: string } }[] }[],
  ) =>
    ps.map((p) => ({
      id: p.id,
      nome: p.nome,
      saltos: p.saltos.map((s) => s.salto.codigoFIG),
    }));

  return (
    <PlanosClient
      planos={planos.map((p) => ({
        id: p.id,
        nome: p.nome,
        tipo: p.tipo,
        itens: Array.isArray(p.itens) ? (p.itens as unknown[]) : [],
      }))}
      saltos={saltos}
      passagens={mapPass(passagensRaw)}
      medicoes={mapPass(medicoesRaw)}
      exercicios={exercicios}
    />
  );
}
