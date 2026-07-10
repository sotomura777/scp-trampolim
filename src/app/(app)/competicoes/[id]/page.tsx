import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getFgpConfig, minimoDe } from "@/lib/fgp-config";
import { escalaoNaEpoca, toDateStr } from "@/lib/semana";
import { CompeticaoDetalhe } from "./competicao-detalhe";

export default async function CompeticaoPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const comp = await prisma.competicao.findUnique({
    where: { id },
    include: {
      inscricoes: {
        include: {
          atleta: {
            select: {
              id: true,
              nome: true,
              escalao: true,
              divisao: true,
              genero: true,
              dataNascimento: true,
              numeroFiliado: true,
            },
          },
          exercicios: {
            orderBy: [{ fase: "asc" }, { ordem: "asc" }],
          },
          horarios: true,
        },
      },
    },
  });
  if (!comp) notFound();

  const inscritosIds = comp.inscricoes.map((i) => i.atletaId);
  const candidatosDb = await prisma.atleta.findMany({
    where: {
      ativo: true,
      id: { notIn: inscritosIds },
      ...(comp.divisaoAlvo ? { divisao: comp.divisaoAlvo } : {}),
    },
    orderBy: { nome: "asc" },
    select: { id: true, nome: true, dataNascimento: true },
  });
  // Filtro por escalão calculado à data da prova (não o campo gravado).
  const dataProvaStr = toDateStr(comp.dataInicio);
  const candidatos = candidatosDb
    .filter(
      (a) =>
        !comp.escalaoAlvo ||
        escalaoNaEpoca(toDateStr(a.dataNascimento), dataProvaStr) ===
          comp.escalaoAlvo,
    )
    .map((a) => ({ id: a.id, nome: a.nome }));

  const especialidade = comp.especialidade ?? "TRI";
  const { minimos, elite } = await getFgpConfig();
  // Mínimo de Elite (só TRI): a partir de Juvenil até Sénior.
  // Juvenil ainda não tem ingresso formal → mostra o alvo de Júnior.
  function minimoElite(escalao: string, genero: string | null): number | null {
    if (especialidade !== "TRI" || !genero) return null;
    const alvo = escalao === "JUVENIL" ? "JUNIOR" : escalao;
    if (alvo !== "JUNIOR" && alvo !== "SENIOR") return null;
    return elite[`${alvo}:${genero}`]?.total ?? null;
  }
  // Escalão à data da prova (regra FGP: idade no ano em que a época termina)
  // — não o escalão gravado na ficha, que pode estar desactualizado.
  const inscricoes = comp.inscricoes
    .map((i) => {
      const escalaoProva = escalaoNaEpoca(
        toDateStr(i.atleta.dataNascimento),
        dataProvaStr,
      );
      const min = minimoDe(
        minimos,
        especialidade,
        i.atleta.divisao,
        escalaoProva,
      );
      return {
        id: i.id,
        atletaNome: i.atleta.nome,
        escalao: escalaoProva,
        divisao: i.atleta.divisao,
        dataNascimento: i.atleta.dataNascimento.toISOString().slice(0, 10),
        numeroFiliado: i.atleta.numeroFiliado,
        escalaoSenior: escalaoProva === "SENIOR",
        exercicios: i.exercicios.map((e) => ({
          fase: e.fase,
          exercicio: e.exercicio,
          ordem: e.ordem,
          dd: e.dd,
          exec: e.exec,
          tof: e.tof,
          hd: e.hd,
          total: e.total,
        })),
        resultadoTotal: i.resultadoTotal,
        classificacao: i.classificacao,
        notas: i.notas,
        horarios: i.horarios.map((h) => ({
          fase: h.fase,
          grupo: h.grupo,
          dia: h.dia ? h.dia.toISOString().slice(0, 10) : null,
          horaAquecimento: h.horaAquecimento,
          horaProva: h.horaProva,
        })),
        minimo: min?.valor ?? null,
        minimoSuspeito: min?.suspeito ?? false,
        minimoElite: minimoElite(escalaoProva, i.atleta.genero),
      };
    })
    .sort((a, b) => {
      if (a.classificacao != null && b.classificacao != null)
        return a.classificacao - b.classificacao;
      if (a.classificacao != null) return -1;
      if (b.classificacao != null) return 1;
      return a.atletaNome.localeCompare(b.atletaNome);
    });

  return (
    <CompeticaoDetalhe
      id={comp.id}
      nome={comp.nome}
      local={comp.local}
      dataInicio={comp.dataInicio.toISOString().slice(0, 10)}
      dataFim={comp.dataFim ? comp.dataFim.toISOString().slice(0, 10) : null}
      escalaoAlvo={comp.escalaoAlvo}
      divisaoAlvo={comp.divisaoAlvo}
      especialidade={especialidade}
      emCurso={comp.emCurso}
      inscricoes={inscricoes}
      candidatos={candidatos}
    />
  );
}
