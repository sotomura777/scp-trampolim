"use client";

import { useMemo } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import {
  MESES,
  DIAS_CURTOS,
  segundaDaSemana,
  adicionarDias,
  fromDateStr,
  toDateStr,
  hojeStr,
} from "@/lib/semana";

type SessaoLite = {
  id: string;
  data: string;
  nomeSessao: string;
  horaInicio: string | null;
  atletasIds: string[];
};
type AtletaOpt = { id: string; nome: string };
type PeriodoLite = {
  id: string;
  nome: string;
  dataInicio: string;
  dataFim: string;
  cor: string | null;
};
type CompLite = {
  id: string;
  nome: string;
  dataInicio: string;
  dataFim: string;
};
type EventoLite = {
  id: string;
  titulo: string;
  tipo: string;
  atletaId: string | null;
  dataInicio: string;
  dataFim: string;
};

function addMeses(refStr: string, delta: number): string {
  const d = fromDateStr(refStr.slice(0, 7) + "-01");
  d.setUTCMonth(d.getUTCMonth() + delta);
  return toDateStr(d);
}
function pad2(n: number) {
  return String(n).padStart(2, "0");
}

export function CalendarioClient({
  vista,
  dataRef,
  atleta,
  sessoes,
  atletas,
  periodos,
  competicoes,
  eventos,
}: {
  vista: "mes" | "ano";
  dataRef: string;
  atleta: string;
  sessoes: SessaoLite[];
  atletas: AtletaOpt[];
  periodos: PeriodoLite[];
  competicoes: CompLite[];
  eventos: EventoLite[];
}) {
  const router = useRouter();
  const hoje = hojeStr();
  const ref = dataRef;

  function corDoDia(dia: string): string | null {
    for (const p of periodos) {
      if (dia >= p.dataInicio && dia <= p.dataFim) return p.cor ?? "#006633";
    }
    return null;
  }
  function compsDoDia(dia: string): CompLite[] {
    return competicoes.filter((c) => dia >= c.dataInicio && dia <= c.dataFim);
  }
  function eventosDoDia(dia: string): EventoLite[] {
    return eventos.filter(
      (e) =>
        dia >= e.dataInicio &&
        dia <= e.dataFim &&
        (atleta === "equipa" || e.atletaId === null || e.atletaId === atleta),
    );
  }

  const porDia = useMemo(() => {
    const vis =
      atleta === "equipa"
        ? sessoes
        : sessoes.filter((s) => s.atletasIds.includes(atleta));
    const m = new Map<string, SessaoLite[]>();
    for (const s of vis) {
      const arr = m.get(s.data);
      if (arr) arr.push(s);
      else m.set(s.data, [s]);
    }
    return m;
  }, [sessoes, atleta]);

  function navega(part: Partial<{ vista: string; ref: string; atleta: string }>) {
    const u = new URLSearchParams();
    u.set("vista", part.vista ?? vista);
    u.set("ref", part.ref ?? ref);
    u.set("atleta", part.atleta ?? atleta);
    router.push(`/calendario?${u.toString()}`);
  }
  function abrirDia(dia: string) {
    router.push(`/planeamento?semana=${segundaDaSemana(dia)}&dia=${dia}`);
  }

  const ano = Number(ref.slice(0, 4));
  const mesNum = Number(ref.slice(5, 7));

  return (
    <div>
      <PageHeader
        title="Calendário"
        description="Vista por mês ou ano — equipa ou por atleta"
      />

      {/* Controlos */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="flex rounded-md border p-0.5">
          <Button
            variant={vista === "mes" ? "default" : "ghost"}
            size="sm"
            onClick={() => navega({ vista: "mes" })}
          >
            Mês
          </Button>
          <Button
            variant={vista === "ano" ? "default" : "ghost"}
            size="sm"
            onClick={() => navega({ vista: "ano" })}
          >
            Ano
          </Button>
        </div>

        <div className="flex items-center gap-1">
          <Button
            variant="outline"
            size="icon"
            onClick={() =>
              navega({
                ref: vista === "ano" ? addMeses(ref, -12) : addMeses(ref, -1),
              })
            }
          >
            <ChevronLeft className="size-4" />
          </Button>
          <Button variant="outline" size="sm" onClick={() => navega({ ref: hoje })}>
            Hoje
          </Button>
          <Button
            variant="outline"
            size="icon"
            onClick={() =>
              navega({
                ref: vista === "ano" ? addMeses(ref, 12) : addMeses(ref, 1),
              })
            }
          >
            <ChevronRight className="size-4" />
          </Button>
        </div>

        <span className="ml-1 text-lg font-semibold">
          {vista === "ano" ? ano : `${MESES[mesNum - 1]} ${ano}`}
        </span>

        <div className="ml-auto">
          <Select
            value={atleta}
            onValueChange={(v) => navega({ atleta: v ?? "equipa" })}
          >
            <SelectTrigger className="w-52">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="equipa">Equipa (todos)</SelectItem>
              {atletas.map((a) => (
                <SelectItem key={a.id} value={a.id}>
                  {a.nome}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Legenda dos períodos */}
      {periodos.length > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-3">
          {periodos.map((p) => (
            <span key={p.id} className="flex items-center gap-1.5 text-xs">
              <span
                className="size-3 rounded-full"
                style={{ backgroundColor: p.cor ?? "#006633" }}
              />
              {p.nome}
            </span>
          ))}
        </div>
      )}

      {vista === "mes" ? (
        <VistaMes
          ano={ano}
          mesNum={mesNum}
          hoje={hoje}
          porDia={porDia}
          corDoDia={corDoDia}
          compsDoDia={compsDoDia}
          eventosDoDia={eventosDoDia}
          abrirDia={abrirDia}
        />
      ) : (
        <VistaAno
          ano={ano}
          hoje={hoje}
          porDia={porDia}
          corDoDia={corDoDia}
          compsDoDia={compsDoDia}
          eventosDoDia={eventosDoDia}
          abrirDia={abrirDia}
          abrirMes={(m) => navega({ vista: "mes", ref: `${ano}-${pad2(m)}-01` })}
        />
      )}
    </div>
  );
}

function VistaMes({
  ano,
  mesNum,
  hoje,
  porDia,
  corDoDia,
  compsDoDia,
  eventosDoDia,
  abrirDia,
}: {
  ano: number;
  mesNum: number;
  hoje: string;
  porDia: Map<string, SessaoLite[]>;
  corDoDia: (d: string) => string | null;
  compsDoDia: (d: string) => CompLite[];
  eventosDoDia: (d: string) => EventoLite[];
  abrirDia: (d: string) => void;
}) {
  const primeiro = `${ano}-${pad2(mesNum)}-01`;
  const gridStart = segundaDaSemana(primeiro);
  let dias = Array.from({ length: 42 }, (_, i) => adicionarDias(gridStart, i));
  // remover última semana se totalmente fora do mês
  if (dias.slice(35).every((d) => Number(d.slice(5, 7)) !== mesNum)) {
    dias = dias.slice(0, 35);
  }

  return (
    <div className="overflow-hidden rounded-lg border">
      <div className="grid grid-cols-7 border-b bg-muted/50 text-center text-xs font-medium">
        {DIAS_CURTOS.map((d) => (
          <div key={d} className="py-2">
            {d}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {dias.map((dia) => {
          const inMonth = Number(dia.slice(5, 7)) === mesNum;
          const grupos = porDia.get(dia) ?? [];
          const eHoje = dia === hoje;
          const cor = corDoDia(dia);
          const comps = compsDoDia(dia);
          return (
            <button
              key={dia}
              onClick={() => abrirDia(dia)}
              style={cor ? { borderTop: `3px solid ${cor}` } : undefined}
              className={cn(
                "min-h-24 border-b border-r p-1 text-left align-top transition-colors hover:bg-accent",
                !inMonth && "bg-muted/30 text-muted-foreground",
              )}
            >
              <div
                className={cn(
                  "mb-1 inline-flex size-6 items-center justify-center rounded-full text-xs",
                  eHoje && "bg-sporting-green font-semibold text-white",
                )}
              >
                {Number(dia.slice(8, 10))}
              </div>
              <div className="space-y-0.5">
                {grupos.slice(0, 3).map((g) => (
                  <div
                    key={g.id}
                    className="truncate rounded bg-sporting-green/10 px-1 py-0.5 text-[11px] text-sporting-green-dark"
                    title={g.nomeSessao}
                  >
                    {g.horaInicio ? `${g.horaInicio} ` : ""}
                    {g.nomeSessao}
                  </div>
                ))}
                {grupos.length > 3 && (
                  <div className="px-1 text-[10px] text-muted-foreground">
                    +{grupos.length - 3} mais
                  </div>
                )}
                {comps.map((c) => (
                  <div
                    key={c.id}
                    className="truncate rounded bg-sporting-gold/25 px-1 py-0.5 text-[11px] font-medium text-sporting-green-dark"
                    title={c.nome}
                  >
                    {c.nome}
                  </div>
                ))}
                {eventosDoDia(dia).map((e) => (
                  <div
                    key={e.id}
                    className="truncate rounded bg-violet-500/15 px-1 py-0.5 text-[11px] font-medium text-violet-700"
                    title={e.titulo}
                  >
                    {e.titulo}
                  </div>
                ))}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function VistaAno({
  ano,
  hoje,
  porDia,
  corDoDia,
  compsDoDia,
  eventosDoDia,
  abrirDia,
  abrirMes,
}: {
  ano: number;
  hoje: string;
  porDia: Map<string, SessaoLite[]>;
  corDoDia: (d: string) => string | null;
  compsDoDia: (d: string) => CompLite[];
  eventosDoDia: (d: string) => EventoLite[];
  abrirDia: (d: string) => void;
  abrirMes: (m: number) => void;
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {Array.from({ length: 12 }, (_, idx) => {
        const m = idx + 1;
        const primeiro = `${ano}-${pad2(m)}-01`;
        const gridStart = segundaDaSemana(primeiro);
        const dias = Array.from({ length: 42 }, (_, i) =>
          adicionarDias(gridStart, i),
        );
        return (
          <div key={m} className="rounded-lg border p-2">
            <button
              onClick={() => abrirMes(m)}
              className="mb-1 w-full text-left text-sm font-semibold hover:text-sporting-green"
            >
              {MESES[idx]}
            </button>
            <div className="grid grid-cols-7 gap-0.5 text-center text-[10px] text-muted-foreground">
              {DIAS_CURTOS.map((d) => (
                <div key={d}>{d[0]}</div>
              ))}
              {dias.map((dia) => {
                const inMonth = Number(dia.slice(5, 7)) === m;
                if (!inMonth) return <div key={dia} />;
                const tem = (porDia.get(dia)?.length ?? 0) > 0;
                const eHoje = dia === hoje;
                const cor = corDoDia(dia);
                const temComp = compsDoDia(dia).length > 0;
                const temEvento = eventosDoDia(dia).length > 0;
                return (
                  <button
                    key={dia}
                    onClick={() => abrirDia(dia)}
                    style={cor ? { borderBottom: `2px solid ${cor}` } : undefined}
                    className={cn(
                      "flex aspect-square items-center justify-center rounded text-[10px] hover:bg-accent",
                      tem && "bg-sporting-green/15 font-semibold text-sporting-green-dark",
                      temEvento && "bg-violet-500/20 font-semibold",
                      temComp && "bg-sporting-gold/30 font-semibold",
                      eHoje && "ring-1 ring-sporting-green",
                    )}
                    title={
                      temComp
                        ? compsDoDia(dia).map((c) => c.nome).join(", ")
                        : tem
                          ? `${porDia.get(dia)!.length} grupo(s)`
                          : undefined
                    }
                  >
                    {Number(dia.slice(8, 10))}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
