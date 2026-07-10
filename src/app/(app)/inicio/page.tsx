import Link from "next/link";
import { Star, Medal, Tent, Hourglass } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { hojeStr, fromDateStr, adicionarDias } from "@/lib/semana";
import { lerGrupos } from "../planeamento/grupos";
import {
  SobrecargaChart,
  type SobrecargaAtleta,
  type LimitesSobrecarga,
} from "../sobrecarga-chart";
import { EntrarSessao } from "../entrar-sessao";

// Página de agregados dependente de "hoje" — sempre renderizada no servidor.
export const dynamic = "force-dynamic";

const MESES = [
  "JAN", "FEV", "MAR", "ABR", "MAI", "JUN",
  "JUL", "AGO", "SET", "OUT", "NOV", "DEZ",
];
const DIAS = ["DOM", "SEG", "TER", "QUA", "QUI", "SEX", "SÁB"];

export default async function DashboardPage() {
  const hoje = hojeStr();
  const hojeDate = fromDateStr(hoje);
  const agora = new Date();
  const horaAgora = `${String(agora.getHours()).padStart(2, "0")}:${String(agora.getMinutes()).padStart(2, "0")}`;
  const dataLabel = `${DIAS[agora.getDay()]} · ${agora.getDate()} ${MESES[agora.getMonth()]} · ${horaAgora.replace(":", "H")}`;

  // Sobrecarga (ACWR): janelas móveis — aguda = últimos 7 dias, crónica =
  // últimos 28 dias. O rácio agudo:crónico usa a média semanal (28 dias ÷ 4),
  // por isso treino estável dá ≈1 (evita falsos alarmes no início do mês).
  const agudaIni = fromDateStr(adicionarDias(hoje, -6));
  const cronicaIni = fromDateStr(adicionarDias(hoje, -27));
  const amanha = fromDateStr(hoje);
  amanha.setUTCDate(amanha.getUTCDate() + 1);

  const [
    atletasAtivos,
    sessoesHoje,
    niveis,
    marcacoes,
    proximaComp,
    proximoEstagio,
    limites,
    regs,
    sessoesMes,
  ] = await Promise.all([
    prisma.atleta.findMany({
      where: { ativo: true },
      select: { id: true, nome: true },
      orderBy: { nome: "asc" },
    }),
    prisma.sessao.findMany({
      where: { data: hojeDate },
      orderBy: { horaInicio: "asc" },
      select: {
        id: true,
        nomeSessao: true,
        horaInicio: true,
        atletasIds: true,
        realizada: true,
      },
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
    prisma.competicao.findFirst({
      // Próxima prova futura OU prova de vários dias ainda a decorrer.
      where: {
        OR: [
          { dataInicio: { gte: hojeDate } },
          { dataInicio: { lte: hojeDate }, dataFim: { gte: hojeDate } },
        ],
      },
      orderBy: { dataInicio: "asc" },
      select: { id: true, nome: true, local: true, dataInicio: true },
    }),
    prisma.evento.findFirst({
      where: { tipo: "ESTAGIO", data: { gte: hojeDate } },
      orderBy: { data: "asc" },
      select: { id: true, titulo: true, data: true },
    }),
    prisma.competicao.findMany({
      where: { dataLimiteInscricao: { gte: hojeDate } },
      orderBy: { dataLimiteInscricao: "asc" },
      take: 5,
      select: { id: true, nome: true, dataLimiteInscricao: true },
    }),
    prisma.registoPassagem.findMany({
      where: { sessao: { data: { gte: cronicaIni, lt: amanha } } },
      select: {
        atletaId: true,
        vezes: true,
        saltos: true,
        serie: { select: { _count: { select: { saltos: true } } } },
        sessao: { select: { data: true } },
      },
    }),
    prisma.sessao.findMany({
      where: { data: { gte: cronicaIni, lt: amanha } },
      select: { data: true, atletasIds: true, blocos: true },
    }),
  ]);

  // --- Sobrecarga: saltos (RegistoPassagem) + volume físico (prep no plano) ---
  const sw: Record<string, number> = {}; // saltos semana
  const sm: Record<string, number> = {}; // saltos mês
  const vw: Record<string, number> = {}; // volume semana
  const vm: Record<string, number> = {}; // volume mês
  for (const r of regs) {
    const jsonLen = Array.isArray(r.saltos) ? (r.saltos as unknown[]).length : 0;
    const n = r.vezes * (jsonLen || r.serie?._count.saltos || 0);
    sm[r.atletaId] = (sm[r.atletaId] ?? 0) + n;
    if (r.sessao.data >= agudaIni) sw[r.atletaId] = (sw[r.atletaId] ?? 0) + n;
  }
  for (const s of sessoesMes) {
    const aids = (s.atletasIds ?? []) as unknown as string[];
    const grupos = lerGrupos(s.blocos, aids);
    for (const g of grupos) {
      const vol = g.prepFisica.reduce(
        (sum, ex) =>
          sum +
          ex.sets.reduce(
            (a, set) => a + (set.reps ?? 0) * (set.peso ?? 0),
            0,
          ),
        0,
      );
      if (vol === 0) continue;
      for (const aid of g.atletaIds) {
        vm[aid] = (vm[aid] ?? 0) + vol;
        if (s.data >= agudaIni) vw[aid] = (vw[aid] ?? 0) + vol;
      }
    }
  }
  const sobrecarga: SobrecargaAtleta[] = atletasAtivos.map((a) => {
    const saltosSemana = sw[a.id] ?? 0;
    const saltosMes = sm[a.id] ?? 0;
    // Sem treino nas 3 semanas ANTES da janela aguda não há base crónica —
    // o rácio daria ~4.0 (alarme falso no arranque/regresso de férias).
    const temBaseCronica = saltosMes - saltosSemana > 0;
    const racio = temBaseCronica ? saltosSemana / (saltosMes / 4) : null;
    return {
      nome: a.nome,
      saltosSemana,
      saltosMes,
      volumeSemana: Math.round(vw[a.id] ?? 0),
      volumeMes: Math.round(vm[a.id] ?? 0),
      racio: racio != null ? Math.round(racio * 100) / 100 : null,
    };
  });
  const limitesCfg = await prisma.configuracao.findUnique({
    where: { chave: "sobrecargaLimites" },
  });
  const limitesSobrecarga =
    (limitesCfg?.valor as LimitesSobrecarga | undefined) ?? undefined;

  // --- Perto de subir (nível interno) ---
  const marcadosPorAtleta = new Map<string, Set<string>>();
  for (const m of marcacoes) {
    const s = marcadosPorAtleta.get(m.atletaId) ?? new Set<string>();
    s.add(m.requisitoId);
    marcadosPorAtleta.set(m.atletaId, s);
  }
  const perto: { id: string; nome: string; nivel: number; pct: number }[] = [];
  for (const a of atletasAtivos) {
    const marc = marcadosPorAtleta.get(a.id) ?? new Set<string>();
    let nivelAtual = 0;
    for (const n of niveis) {
      const obrig = n.requisitos.filter((r) => r.obrigatorio);
      if (obrig.length === 0 || obrig.every((r) => marc.has(r.id)))
        nivelAtual = n.numero;
      else break;
    }
    for (const n of niveis) {
      const obrig = n.requisitos.filter((r) => r.obrigatorio);
      if (obrig.length === 0) continue;
      const feitos = obrig.filter((r) => marc.has(r.id)).length;
      if (feitos === obrig.length) continue;
      const faltam = obrig.length - feitos;
      if (faltam <= 2 && feitos > 0) {
        perto.push({
          id: a.id,
          nome: a.nome,
          nivel: nivelAtual,
          pct: Math.round((feitos / obrig.length) * 100),
        });
        break;
      }
    }
  }
  perto.sort((a, b) => b.pct - a.pct);

  const proximaIdx = sessoesHoje.findIndex(
    (s) => !s.realizada && (s.horaInicio ?? "99:99") > horaAgora,
  );
  function estadoSessao(
    s: (typeof sessoesHoje)[number],
    idx: number,
  ): { label: string; cor: string } {
    if (s.realizada) return { label: "REALIZADA", cor: "var(--eq-muted)" };
    if (idx === proximaIdx) return { label: "○ PRÓXIMA", cor: "var(--eq-gold)" };
    if ((s.horaInicio ?? "99:99") <= horaAgora)
      return { label: "● A DECORRER", cor: "var(--eq-neon)" };
    return { label: "· PLANEADA", cor: "var(--eq-muted)" };
  }

  const diasAte = (d: Date) =>
    Math.round((d.getTime() - hojeDate.getTime()) / 86400000);
  const fmtData = (d: Date) =>
    `${d.getUTCDate()} ${MESES[d.getUTCMonth()]}`;
  const rotuloDias = (d: Date) => {
    const n = diasAte(d);
    return n === 0 ? "hoje" : n === 1 ? "amanhã" : `em ${n} dias`;
  };

  return (
    <div className="flex max-w-[1240px] flex-col gap-[18px]">
      {/* ===== HERO ===== */}
      <div className="relative overflow-hidden rounded-[14px] bg-gradient-to-br from-[var(--eq-green)] to-[var(--eq-green-dark)] shadow-[0_0_26px_var(--eq-glow)]">
        <div className="h-2 bg-[repeating-linear-gradient(90deg,rgba(255,255,255,.9)_0_16px,transparent_16px_24px)] opacity-50" />
        <div className="flex flex-wrap items-center gap-5 px-6 py-[22px]">
          <div className="flex-1">
            <div className="font-mono text-[10.5px] tracking-[2px] text-white/70">
              {dataLabel}
            </div>
            <div className="font-display mt-2 text-[30px] leading-none text-white">
              {sessoesHoje.length}{" "}
              {sessoesHoje.length === 1 ? "SESSÃO" : "SESSÕES"} HOJE
            </div>
          </div>
          <EntrarSessao
            sessoes={sessoesHoje.map((s) => ({
              id: s.id,
              nomeSessao: s.nomeSessao,
              horaInicio: s.horaInicio,
              realizada: s.realizada,
            }))}
          />
        </div>
      </div>

      {/* ===== AVISOS: próxima prova / estágio / limites ===== */}
      <div className="grid gap-3.5 lg:grid-cols-3">
        <Aviso
          icon={<Medal className="size-[18px] text-gold" strokeWidth={1.8} />}
          titulo="PRÓXIMA PROVA"
          href={proximaComp ? `/competicoes/${proximaComp.id}` : "/competicoes"}
        >
          {proximaComp ? (
            <>
              <div className="text-[14px] font-bold">{proximaComp.nome}</div>
              <div className="mt-0.5 font-mono text-[10px] text-muted-foreground">
                {fmtData(proximaComp.dataInicio)} ·{" "}
                {diasAte(proximaComp.dataInicio) < 0
                  ? "A DECORRER"
                  : rotuloDias(proximaComp.dataInicio)}
                {proximaComp.local ? ` · ${proximaComp.local}` : ""}
              </div>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">Sem provas marcadas.</p>
          )}
        </Aviso>

        <Aviso
          icon={<Tent className="size-[18px] text-neon-ink" strokeWidth={1.8} />}
          titulo="PRÓXIMO ESTÁGIO"
          href="/planeamento?vista=ano"
        >
          {proximoEstagio ? (
            <>
              <div className="text-[14px] font-bold">{proximoEstagio.titulo}</div>
              <div className="mt-0.5 font-mono text-[10px] text-muted-foreground">
                {fmtData(proximoEstagio.data)} · {rotuloDias(proximoEstagio.data)}
              </div>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">Sem estágios marcados.</p>
          )}
        </Aviso>

        <Aviso
          icon={
            <Hourglass
              className="size-[18px] text-[var(--eq-danger)]"
              strokeWidth={1.8}
            />
          }
          titulo="LIMITES DE INSCRIÇÃO"
        >
          {limites.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhum a fechar.</p>
          ) : (
            <div className="space-y-1.5">
              {limites.map((c) => {
                const d = c.dataLimiteInscricao!;
                const n = diasAte(d);
                return (
                  <Link
                    key={c.id}
                    href={`/competicoes/${c.id}`}
                    className="flex items-center gap-2 text-[13px] hover:text-neon-ink"
                  >
                    <span
                      className={
                        n <= 3
                          ? "font-mono text-[10px] font-bold text-[var(--eq-danger)]"
                          : "font-mono text-[10px] text-gold"
                      }
                    >
                      {rotuloDias(d)}
                    </span>
                    <span className="min-w-0 flex-1 truncate">{c.nome}</span>
                  </Link>
                );
              })}
            </div>
          )}
        </Aviso>
      </div>

      {/* ===== SESSÕES HOJE | PERTO DE SUBIR ===== */}
      <div className="grid items-start gap-3.5 lg:grid-cols-[1.5fr_1fr]">
        <div className="overflow-hidden rounded-[14px] border border-line bg-card">
          <div className="flex items-center justify-between border-b border-line px-[18px] py-[15px]">
            <div className="font-black-eq text-[13px] tracking-wide">
              SESSÕES DE HOJE
            </div>
            <div className="font-mono text-[10px] text-muted-foreground">
              {DIAS[agora.getDay()]} · {agora.getDate()} {MESES[agora.getMonth()]}
            </div>
          </div>
          {sessoesHoje.length === 0 ? (
            <p className="px-[18px] py-6 text-sm text-muted-foreground">
              Sem sessões hoje.{" "}
              <Link href="/planeamento" className="text-neon-ink underline">
                Planear
              </Link>
            </p>
          ) : (
            sessoesHoje.map((s, idx) => {
              const est = estadoSessao(s, idx);
              const nAtl = ((s.atletasIds ?? []) as unknown as string[]).length;
              return (
                <Link
                  key={s.id}
                  href={`/sessao/${s.id}`}
                  className="flex items-center gap-[15px] border-b border-line px-[18px] py-[13px] transition-colors last:border-b-0 hover:bg-secondary"
                  style={{ borderLeft: `3px solid ${est.cor}` }}
                >
                  <div className="font-display w-14 text-[21px] text-[var(--eq-green)]">
                    {s.horaInicio ?? "—"}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[13.5px] font-bold uppercase">
                      {s.nomeSessao ?? "Treino"}
                    </div>
                    <div className="mt-0.5 font-mono text-[9.5px] text-muted-foreground">
                      {nAtl} {nAtl === 1 ? "ATLETA" : "ATLETAS"}
                    </div>
                  </div>
                  <div className="font-mono text-[9.5px]" style={{ color: est.cor }}>
                    {est.label}
                  </div>
                </Link>
              );
            })
          )}
        </div>

        <div className="overflow-hidden rounded-[14px] border border-line bg-card">
          <div className="flex items-center gap-2 border-b border-line px-[18px] py-[15px]">
            <Star className="size-[17px] text-gold" strokeWidth={1.8} />
            <div className="font-black-eq text-[13px] tracking-wide">
              PERTO DE SUBIR
            </div>
          </div>
          {perto.length === 0 ? (
            <p className="px-[18px] py-6 text-sm text-muted-foreground">
              Nada a assinalar de momento.
            </p>
          ) : (
            perto.slice(0, 5).map((p) => (
              <Link
                key={p.id}
                href={`/atletas/${p.id}`}
                className="flex items-center gap-3 border-b border-line px-[18px] py-3 transition-colors last:border-b-0 hover:bg-secondary"
              >
                <div className="font-display flex size-10 shrink-0 items-center justify-center rounded-[9px] bg-[repeating-linear-gradient(180deg,var(--eq-green)_0_6px,var(--eq-green-dark)_6px_12px)] text-[17px] text-white">
                  {p.nivel}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[13px] font-bold">{p.nome}</div>
                  <div className="mt-1.5 h-[5px] overflow-hidden rounded-[3px] bg-line">
                    <div
                      className="h-full bg-gradient-to-r from-neon to-gold"
                      style={{ width: `${p.pct}%` }}
                    />
                  </div>
                </div>
                <div className="font-display text-[16px] text-neon-ink">
                  {p.pct}%
                </div>
              </Link>
            ))
          )}
        </div>
      </div>

      {/* ===== SOBRECARGA ===== */}
      <SobrecargaChart atletas={sobrecarga} limites={limitesSobrecarga} />
    </div>
  );
}

function Aviso({
  icon,
  titulo,
  href,
  children,
}: {
  icon: React.ReactNode;
  titulo: string;
  href?: string;
  children: React.ReactNode;
}) {
  const inner = (
    <div className="h-full rounded-[14px] border border-line bg-card p-4">
      <div className="mb-2 flex items-center gap-2">
        {icon}
        <div className="font-black-eq text-[12px] tracking-wide">{titulo}</div>
      </div>
      {children}
    </div>
  );
  return href ? (
    <Link href={href} className="block transition-colors hover:opacity-90">
      {inner}
    </Link>
  ) : (
    inner
  );
}
