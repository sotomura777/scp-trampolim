import { prisma } from "@/lib/prisma";
import { escalaoNaEpoca, hojeStr } from "@/lib/semana";
import { AtletasClient } from "./atletas-client";

export default async function AtletasPage() {
  const [atletas, treinadores, niveis, marcacoes, conquistas] = await Promise.all([
    prisma.atleta.findMany({
      orderBy: [{ ativo: "desc" }, { nome: "asc" }],
      select: {
        id: true,
        nome: true,
        numeroFiliado: true,
        email: true,
        dataNascimento: true,
        genero: true,
        escalao: true,
        escalaoFig: true,
        divisao: true,
        ativo: true,
        foto: true,
        contacto: true,
        treinadorPrincipalId: true,
      },
    }),
    prisma.user.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
    prisma.nivel.findMany({
      orderBy: { numero: "asc" },
      select: {
        numero: true,
        requisitos: { select: { id: true, obrigatorio: true } },
      },
    }),
    prisma.marcacaoRequisito.findMany({
      select: { atletaId: true, requisitoId: true },
    }),
    prisma.nivelConquistado.findMany({
      select: { atletaId: true, nivel: { select: { numero: true } } },
    }),
  ]);

  // Nível congelado: o mais alto alguma vez conquistado (não regride).
  const congeladoPorAtleta = new Map<string, number>();
  for (const c of conquistas) {
    const atual = congeladoPorAtleta.get(c.atletaId) ?? -1;
    if (c.nivel.numero > atual)
      congeladoPorAtleta.set(c.atletaId, c.nivel.numero);
  }

  const marcadosPorAtleta = new Map<string, Set<string>>();
  for (const m of marcacoes) {
    const s = marcadosPorAtleta.get(m.atletaId) ?? new Set<string>();
    s.add(m.requisitoId);
    marcadosPorAtleta.set(m.atletaId, s);
  }

  function nivelEpct(marc: Set<string>): { nivel: number; pct: number } {
    let nivel = 0;
    let pct = 100;
    for (const n of niveis) {
      const obrig = n.requisitos.filter((r) => r.obrigatorio);
      if (obrig.length === 0) {
        nivel = n.numero;
        continue;
      }
      const feitos = obrig.filter((r) => marc.has(r.id)).length;
      if (feitos === obrig.length) {
        nivel = n.numero;
        continue;
      }
      pct = Math.round((feitos / obrig.length) * 100);
      break;
    }
    return { nivel, pct };
  }

  const dto = atletas.map((a) => {
    const { nivel, pct } = nivelEpct(marcadosPorAtleta.get(a.id) ?? new Set());
    const dataNascimento = a.dataNascimento.toISOString().slice(0, 10);
    return {
      ...a,
      dataNascimento,
      // Escalão sempre pela idade, regra FGP: idade no ano em que a época termina.
      escalao: escalaoNaEpoca(dataNascimento, hojeStr()),
      nivel: Math.max(nivel, congeladoPorAtleta.get(a.id) ?? 0),
      pct,
    };
  });

  return <AtletasClient atletas={dto} treinadores={treinadores} />;
}
