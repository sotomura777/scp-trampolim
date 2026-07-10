import Link from "next/link";
import { Radio, ChevronRight, Trophy } from "lucide-react";
import { prisma } from "@/lib/prisma";

// Banner global: aparece em todas as páginas enquanto houver treinos ou
// competições em direto.
export async function LiveBanner() {
  const [sessoes, competicoes] = await Promise.all([
    prisma.sessao.findMany({
      where: { emCurso: true },
      orderBy: { data: "desc" },
      select: { id: true, nomeSessao: true, horaInicio: true },
    }),
    prisma.competicao.findMany({
      where: { emCurso: true },
      orderBy: { dataInicio: "desc" },
      select: { id: true, nome: true, local: true },
    }),
  ]);
  if (sessoes.length === 0 && competicoes.length === 0) return null;

  return (
    <div className="sticky top-0 z-30 flex flex-col gap-1.5 border-b border-sporting-green/40 bg-sporting-green px-4 py-2 text-white sm:flex-row sm:items-center sm:gap-3">
      <span className="flex shrink-0 items-center gap-2 text-xs font-semibold uppercase tracking-wide">
        <Radio className="size-4 animate-pulse" />
        Em direto
      </span>
      <div className="flex flex-wrap items-center gap-2">
        {sessoes.map((s) => (
          <Link
            key={s.id}
            href={`/sessao/${s.id}`}
            className="group flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-sm font-medium hover:bg-white/25"
          >
            <span className="truncate">{s.nomeSessao ?? "Treino"}</span>
            {s.horaInicio && (
              <span className="text-xs text-white/70">{s.horaInicio}</span>
            )}
            <ChevronRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
          </Link>
        ))}
        {competicoes.map((c) => (
          <Link
            key={c.id}
            href={`/competicoes/${c.id}`}
            className="group flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-sm font-medium hover:bg-white/25"
          >
            <Trophy className="size-3.5 shrink-0 text-white/80" />
            <span className="truncate">{c.nome}</span>
            <ChevronRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
          </Link>
        ))}
      </div>
    </div>
  );
}
