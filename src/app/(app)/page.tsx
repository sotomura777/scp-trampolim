import Link from "next/link";
import {
  Trophy,
  Users,
  Medal,
  CalendarDays,
  AlertTriangle,
  Target,
  TrendingUp,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/page-header";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { hojeStr, fromDateStr, formatarData } from "@/lib/semana";

// Página de agregados dependente de "hoje" — sempre renderizada no servidor.
export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const hoje = hojeStr();
  const hojeDate = fromDateStr(hoje);

  const [
    niveisCount,
    atletas,
    proximas,
    proximasComp,
    faltasGroup,
    objetivosParados,
    niveis,
    marcacoes,
    atletasAtivos,
  ] = await Promise.all([
    prisma.nivel.count(),
    prisma.atleta.count(),
    prisma.sessao.findMany({
      where: { data: { gte: hojeDate } },
      orderBy: [{ data: "asc" }, { horaInicio: "asc" }],
      take: 6,
      select: {
        id: true,
        data: true,
        nomeSessao: true,
        horaInicio: true,
        atletasIds: true,
      },
    }),
    prisma.competicao.findMany({
      where: {
        OR: [{ dataFim: { gte: hojeDate } }, { dataInicio: { gte: hojeDate } }],
      },
      orderBy: { dataInicio: "asc" },
      take: 6,
      select: {
        id: true,
        nome: true,
        local: true,
        dataInicio: true,
        dataFim: true,
      },
    }),
    prisma.registoSessao.groupBy({
      by: ["atletaId"],
      where: { presenca: "FALTA" },
      _count: { _all: true },
    }),
    prisma.objetivo.findMany({
      where: { cumprido: false, prazo: { lt: hojeDate } },
      orderBy: { prazo: "asc" },
      take: 6,
      include: { atleta: { select: { id: true, nome: true } } },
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
    prisma.atleta.findMany({
      where: { ativo: true },
      select: { id: true, nome: true },
    }),
  ]);

  // Atletas com 3+ faltas
  const faltosos = faltasGroup
    .filter((f) => f._count._all >= 3)
    .sort((a, b) => b._count._all - a._count._all);
  const nomesFaltosos =
    faltosos.length > 0
      ? await prisma.atleta.findMany({
          where: { id: { in: faltosos.map((f) => f.atletaId) } },
          select: { id: true, nome: true },
        })
      : [];
  const nomeMap = new Map(nomesFaltosos.map((a) => [a.id, a.nome]));

  // Atletas perto de subir de nível (faltam 1-2 obrigatórios no próximo nível)
  const marcadosPorAtleta = new Map<string, Set<string>>();
  for (const m of marcacoes) {
    const s = marcadosPorAtleta.get(m.atletaId) ?? new Set<string>();
    s.add(m.requisitoId);
    marcadosPorAtleta.set(m.atletaId, s);
  }
  const perto: { id: string; nome: string; nivel: number; faltam: number }[] = [];
  for (const a of atletasAtivos) {
    const marc = marcadosPorAtleta.get(a.id) ?? new Set<string>();
    for (const n of niveis) {
      const obrig = n.requisitos.filter((r) => r.obrigatorio);
      if (obrig.length === 0) continue; // nível sem obrigatórios não bloqueia
      const feitos = obrig.filter((r) => marc.has(r.id)).length;
      if (feitos === obrig.length) continue; // conquistado, ver próximo
      const faltam = obrig.length - feitos;
      if (faltam <= 2 && feitos > 0)
        perto.push({ id: a.id, nome: a.nome, nivel: n.numero, faltam });
      break;
    }
  }
  perto.sort((a, b) => a.faltam - b.faltam);

  const cards = [
    { href: "/atletas", label: "Atletas", value: atletas, icon: Users },
    { href: "/niveis", label: "Níveis", value: niveisCount, icon: Trophy },
  ];

  return (
    <div>
      <PageHeader
        title="Início"
        description="Gestão de treinos de trampolim — Sporting CP"
      >
        <Link
          href="/estatisticas"
          className="text-sm text-sporting-green hover:underline"
        >
          Ver estatísticas →
        </Link>
      </PageHeader>

      {/* Contagens */}
      <div className="mb-6 grid grid-cols-2 gap-3 sm:max-w-md">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <Link key={c.label} href={c.href}>
              <Card className="transition-colors hover:border-sporting-green">
                <CardContent className="flex items-center justify-between p-4">
                  <div>
                    <div className="text-2xl font-semibold tabular-nums">
                      {c.value}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {c.label}
                    </div>
                  </div>
                  <Icon className="size-5 text-sporting-green" />
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Próximas competições */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Medal className="size-4 text-sporting-gold" />
              Próximas competições
            </CardTitle>
            <CardDescription>
              Clica para ver no calendário
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {proximasComp.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Sem competições marcadas.{" "}
                <Link href="/competicoes" className="text-sporting-green underline">
                  Criar
                </Link>
              </p>
            ) : (
              proximasComp.map((c) => (
                <Link
                  key={c.id}
                  href={`/calendario?ref=${c.dataInicio.toISOString().slice(0, 10)}`}
                  className="flex items-center justify-between gap-2 rounded-md border px-3 py-2 text-sm hover:bg-accent"
                >
                  <span className="min-w-0 flex-1 truncate font-medium">
                    {c.nome}
                  </span>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {c.local} ·{" "}
                    {formatarData(c.dataInicio.toISOString().slice(0, 10))}
                  </span>
                </Link>
              ))
            )}
          </CardContent>
        </Card>

        {/* Próximas sessões */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <CalendarDays className="size-4 text-sporting-green" />
              Próximas sessões
            </CardTitle>
            <CardDescription>Treinos planeados a partir de hoje</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {proximas.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Sem sessões planeadas.{" "}
                <Link href="/planeamento" className="text-sporting-green underline">
                  Planear
                </Link>
              </p>
            ) : (
              proximas.map((s) => (
                <Link
                  key={s.id}
                  href={`/sessao/${s.id}`}
                  className="flex items-center justify-between rounded-md border px-3 py-2 text-sm hover:bg-accent"
                >
                  <span className="font-medium">{s.nomeSessao}</span>
                  <span className="text-muted-foreground">
                    {formatarData(s.data.toISOString().slice(0, 10))}
                    {s.horaInicio ? ` · ${s.horaInicio}` : ""} ·{" "}
                    {((s.atletasIds ?? []) as unknown as string[]).length} atl.
                  </span>
                </Link>
              ))
            )}
          </CardContent>
        </Card>

        {/* Perto de subir de nível */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <TrendingUp className="size-4 text-sporting-green" />
              Perto de subir de nível
            </CardTitle>
            <CardDescription>Faltam 1–2 requisitos obrigatórios</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {perto.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Nada a assinalar de momento.
              </p>
            ) : (
              perto.slice(0, 6).map((p) => (
                <Link
                  key={p.id}
                  href={`/atletas/${p.id}`}
                  className="flex items-center justify-between rounded-md border px-3 py-2 text-sm hover:bg-accent"
                >
                  <span className="font-medium">{p.nome}</span>
                  <Badge variant="secondary">
                    Nível {p.nivel} · faltam {p.faltam}
                  </Badge>
                </Link>
              ))
            )}
          </CardContent>
        </Card>

        {/* Faltas */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <AlertTriangle className="size-4 text-destructive" />
              Atletas com 3+ faltas
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {faltosos.length === 0 ? (
              <p className="text-sm text-muted-foreground">Sem registos de faltas.</p>
            ) : (
              faltosos.slice(0, 6).map((f) => (
                <Link
                  key={f.atletaId}
                  href={`/atletas/${f.atletaId}`}
                  className="flex items-center justify-between rounded-md border px-3 py-2 text-sm hover:bg-accent"
                >
                  <span className="font-medium">
                    {nomeMap.get(f.atletaId) ?? "—"}
                  </span>
                  <Badge variant="outline">{f._count._all} faltas</Badge>
                </Link>
              ))
            )}
          </CardContent>
        </Card>

        {/* Objetivos parados */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Target className="size-4 text-sporting-gold" />
              Objetivos com prazo ultrapassado
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {objetivosParados.length === 0 ? (
              <p className="text-sm text-muted-foreground">Sem objetivos em atraso.</p>
            ) : (
              objetivosParados.map((o) => (
                <Link
                  key={o.id}
                  href={`/atletas/${o.atleta.id}`}
                  className="flex items-center justify-between gap-2 rounded-md border px-3 py-2 text-sm hover:bg-accent"
                >
                  <span className="min-w-0 flex-1 truncate">
                    <span className="font-medium">{o.atleta.nome}</span>
                    <span className="text-muted-foreground"> — {o.descricao}</span>
                  </span>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {o.prazo ? formatarData(o.prazo.toISOString().slice(0, 10)) : ""}
                  </span>
                </Link>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
