import { prisma } from "@/lib/prisma";
import { EquipasClient } from "./equipas-client";

export const dynamic = "force-dynamic";

export default async function EquipasPage() {
  const [atletas, equipas, pares, saltos] = await Promise.all([
    prisma.atleta.findMany({
      where: { ativo: true },
      orderBy: { nome: "asc" },
      select: { id: true, nome: true, escalao: true, genero: true },
    }),
    prisma.equipa.findMany({
      orderBy: [{ epoca: "desc" }, { nome: "asc" }],
      select: {
        id: true,
        nome: true,
        especialidade: true,
        genero: true,
        escalao: true,
        categoria: true,
        epoca: true,
        tipo: true,
        membros: { select: { atletaId: true } },
      },
    }),
    prisma.par.findMany({
      orderBy: [{ epoca: "desc" }, { criadoEm: "desc" }],
      select: {
        id: true,
        epoca: true,
        escalao: true,
        categoria: true,
        atletaAId: true,
        atletaA: { select: { nome: true, escalao: true } },
        atletaBId: true,
        atletaB: { select: { nome: true, escalao: true } },
        parceiroExterno: true,
        clubeExterno: true,
        notas: true,
        series: {
          orderBy: { parSlot: "asc" },
          select: {
            parSlot: true,
            nome: true,
            ddTotal: true,
            saltos: {
              orderBy: { ordem: "asc" },
              select: {
                saltoId: true,
                salto: { select: { codigoFIG: true, nome: true, dd: true } },
              },
            },
          },
        },
      },
    }),
    prisma.salto.findMany({
      orderBy: [{ dd: "asc" }, { nome: "asc" }],
      select: { id: true, codigoFIG: true, nome: true, dd: true },
    }),
  ]);

  const equipasDto = equipas.map((e) => ({
    id: e.id,
    nome: e.nome,
    especialidade: e.especialidade as string,
    genero: e.genero as string | null,
    escalao: e.escalao as string | null,
    categoria: e.categoria as string | null,
    epoca: e.epoca,
    tipo: e.tipo as string,
    membrosIds: e.membros.map((m) => m.atletaId),
  }));

  const paresDto = pares.map((p) => ({
    id: p.id,
    epoca: p.epoca,
    escalao: p.escalao as string | null,
    categoria: p.categoria as string | null,
    atletaAId: p.atletaAId,
    atletaANome: p.atletaA.nome,
    atletaAEscalao: p.atletaA.escalao as string | null,
    atletaBId: p.atletaBId,
    atletaBNome: p.atletaB?.nome ?? null,
    atletaBEscalao: (p.atletaB?.escalao as string | null) ?? null,
    parceiroExterno: p.parceiroExterno,
    clubeExterno: p.clubeExterno,
    notas: p.notas,
    series: p.series.map((s) => ({
      slot: s.parSlot ?? 0,
      nome: s.nome,
      ddTotal: s.ddTotal,
      saltos: s.saltos.map((x) => ({
        saltoId: x.saltoId,
        codigoFIG: x.salto.codigoFIG,
        nome: x.salto.nome,
        dd: x.salto.dd,
      })),
    })),
  }));

  return (
    <EquipasClient
      atletas={atletas}
      equipas={equipasDto}
      pares={paresDto}
      saltos={saltos}
    />
  );
}
