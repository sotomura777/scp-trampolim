"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, MapPin, Users } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatarData, hojeStr } from "@/lib/semana";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ESCALAO_LABEL, DIVISAO_LABEL } from "@/lib/labels";
import {
  criarCompeticao,
  atualizarCompeticao,
  eliminarCompeticao,
} from "./actions";

type Comp = {
  id: string;
  nome: string;
  local: string;
  dataInicio: string;
  dataFim: string | null;
  dataLimiteInscricao: string | null;
  especialidade: string | null;
  escalaoAlvo: string | null;
  divisaoAlvo: string | null;
  inscritos: number;
};

const MESES = [
  "JAN", "FEV", "MAR", "ABR", "MAI", "JUN",
  "JUL", "AGO", "SET", "OUT", "NOV", "DEZ",
];

const NENHUM = "NENHUM";
const VAZIO = {
  nome: "",
  local: "",
  dataInicio: "",
  dataFim: "",
  dataLimiteInscricao: "",
  especialidade: "TRI",
  escalaoAlvo: NENHUM,
  divisaoAlvo: NENHUM,
};

export function CompeticoesClient({ competicoes }: { competicoes: Comp[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [dialog, setDialog] = useState(false);
  const [aEditar, setAEditar] = useState<Comp | null>(null);
  const [form, setForm] = useState<typeof VAZIO>(VAZIO);

  function abrirNovo() {
    setAEditar(null);
    setForm(VAZIO);
    setDialog(true);
  }
  function abrirEdicao(c: Comp) {
    setAEditar(c);
    setForm({
      nome: c.nome,
      local: c.local,
      dataInicio: c.dataInicio,
      dataFim: c.dataFim ?? "",
      dataLimiteInscricao: c.dataLimiteInscricao ?? "",
      especialidade: c.especialidade ?? "TRI",
      escalaoAlvo: c.escalaoAlvo ?? NENHUM,
      divisaoAlvo: c.divisaoAlvo ?? NENHUM,
    });
    setDialog(true);
  }
  function guardar() {
    const payload = {
      nome: form.nome,
      local: form.local,
      dataInicio: form.dataInicio,
      dataFim: form.dataFim || null,
      dataLimiteInscricao: form.dataLimiteInscricao || null,
      especialidade: form.especialidade,
      escalaoAlvo: form.escalaoAlvo === NENHUM ? null : form.escalaoAlvo,
      divisaoAlvo: form.divisaoAlvo === NENHUM ? null : form.divisaoAlvo,
    };
    startTransition(async () => {
      const res = aEditar
        ? await atualizarCompeticao(aEditar.id, payload)
        : await criarCompeticao(payload);
      if (res.ok) {
        toast.success(aEditar ? "Competição atualizada." : "Competição criada.");
        setDialog(false);
        router.refresh();
      } else toast.error(res.error ?? "Erro.");
    });
  }
  function eliminar(c: Comp) {
    if (!confirm(`Eliminar "${c.nome}" e as suas inscrições?`)) return;
    startTransition(async () => {
      const res = await eliminarCompeticao(c.id);
      if (res.ok) {
        toast.success("Competição eliminada.");
        router.refresh();
      } else toast.error(res.error ?? "Erro.");
    });
  }

  const hoje = hojeStr(); // dia civil em Portugal (não UTC)
  const proxima =
    competicoes
      .filter((c) => c.dataInicio >= hoje)
      .sort((a, b) => a.dataInicio.localeCompare(b.dataInicio))[0] ?? null;

  return (
    <div className="flex max-w-[1240px] flex-col gap-4">
      <PageHeader title="Competições" description="competições / calendário e resultados">
        <Button onClick={abrirNovo}>
          <Plus className="size-4" />
          Nova competição
        </Button>
      </PageHeader>

      {/* ===== HERO · PRÓXIMA PROVA ===== */}
      {proxima && (
        <Link
          href={`/competicoes/${proxima.id}`}
          className="relative block overflow-hidden rounded-[14px] bg-gradient-to-br from-[var(--eq-green)] to-[var(--eq-green-dark)] shadow-[0_0_26px_var(--eq-glow)]"
        >
          <div className="h-2 bg-[repeating-linear-gradient(90deg,rgba(255,255,255,.9)_0_16px,transparent_16px_24px)] opacity-50" />
          <div className="flex flex-wrap items-center gap-5 px-6 py-[22px]">
            <div className="min-w-0 flex-1">
              <div className="font-mono text-[10.5px] uppercase tracking-[2px] text-white/70">
                PRÓXIMA · {formatarData(proxima.dataInicio)}
                {proxima.dataFim ? ` – ${formatarData(proxima.dataFim)}` : ""} ·{" "}
                {proxima.local}
              </div>
              <div className="font-display mt-2 text-[30px] uppercase leading-none text-white">
                {proxima.nome}
              </div>
            </div>
            <div className="shrink-0 text-right">
              <div className="font-mono text-[9px] tracking-[2px] text-white/70">
                INSCRITOS
              </div>
              <div className="font-display text-[38px] leading-none text-white">
                {proxima.inscritos}
              </div>
            </div>
          </div>
        </Link>
      )}

      {/* ===== LISTA DE PROVAS ===== */}
      {competicoes.length === 0 ? (
        <div className="rounded-[14px] border border-line bg-card py-12 text-center text-sm text-muted-foreground">
          Ainda não há competições.
        </div>
      ) : (
        <div className="overflow-hidden rounded-[14px] border border-line bg-card">
          <div className="flex items-center justify-between border-b border-line px-[18px] py-[15px]">
            <div className="font-black-eq text-[13px] tracking-wide">
              TODAS AS PROVAS
            </div>
            <div className="font-mono text-[10px] text-muted-foreground">
              {competicoes.length} {competicoes.length === 1 ? "PROVA" : "PROVAS"}
            </div>
          </div>
          {competicoes.map((c) => {
            const futura = c.dataInicio >= hoje;
            const cor = futura ? "var(--eq-green)" : "var(--eq-muted)";
            const dia = c.dataInicio.slice(8, 10);
            const mes = MESES[parseInt(c.dataInicio.slice(5, 7), 10) - 1];
            return (
              <div
                key={c.id}
                className="flex items-center gap-[15px] border-b border-line px-[18px] py-[13px] transition-colors last:border-b-0 hover:bg-secondary"
                style={{ borderLeft: `3px solid ${cor}` }}
              >
                <Link
                  href={`/competicoes/${c.id}`}
                  className="flex min-w-0 flex-1 items-center gap-[15px]"
                >
                  <div className="w-12 shrink-0 text-center">
                    <div className="font-display text-[22px] leading-none text-[var(--eq-green)]">
                      {dia}
                    </div>
                    <div className="font-mono text-[9px] text-muted-foreground">
                      {mes}
                    </div>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[13.5px] font-bold uppercase">
                      {c.nome}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-3 font-mono text-[9.5px] text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <MapPin className="size-3" /> {c.local}
                      </span>
                      <span>
                        {formatarData(c.dataInicio)}
                        {c.dataFim ? ` – ${formatarData(c.dataFim)}` : ""}
                      </span>
                      <span className="flex items-center gap-1">
                        <Users className="size-3" /> {c.inscritos} INSCRITOS
                      </span>
                    </div>
                  </div>
                </Link>
                {c.escalaoAlvo && (
                  <span className="hidden rounded-md border border-line px-2 py-1 font-mono text-[9px] uppercase tracking-wide text-muted-foreground sm:inline">
                    {ESCALAO_LABEL[c.escalaoAlvo]}
                  </span>
                )}
                {c.divisaoAlvo && (
                  <span className="hidden rounded-md border border-line px-2 py-1 font-mono text-[9px] uppercase tracking-wide text-muted-foreground sm:inline">
                    {DIVISAO_LABEL[c.divisaoAlvo]}
                  </span>
                )}
                <button
                  onClick={() => abrirEdicao(c)}
                  aria-label="Editar"
                  className="flex size-8 shrink-0 items-center justify-center rounded-md bg-secondary text-muted-foreground transition-colors hover:text-foreground"
                >
                  <Pencil className="size-4" />
                </button>
                <button
                  onClick={() => eliminar(c)}
                  aria-label="Eliminar"
                  className="flex size-8 shrink-0 items-center justify-center rounded-md bg-secondary text-destructive transition-colors hover:bg-destructive/10"
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      <Dialog open={dialog} onOpenChange={setDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {aEditar ? "Editar competição" : "Nova competição"}
            </DialogTitle>
            <DialogDescription>Dados da prova.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="c-nome">Nome</Label>
              <Input
                id="c-nome"
                value={form.nome}
                onChange={(e) => setForm({ ...form, nome: e.target.value })}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="c-local">Local</Label>
              <Input
                id="c-local"
                value={form.local}
                onChange={(e) => setForm({ ...form, local: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="c-ini">Início</Label>
                <Input
                  id="c-ini"
                  type="date"
                  value={form.dataInicio}
                  onChange={(e) =>
                    setForm({ ...form, dataInicio: e.target.value })
                  }
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="c-fim">Fim (opcional)</Label>
                <Input
                  id="c-fim"
                  type="date"
                  value={form.dataFim}
                  onChange={(e) => setForm({ ...form, dataFim: e.target.value })}
                />
              </div>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="c-lim">Limite de inscrição (opcional)</Label>
              <Input
                id="c-lim"
                type="date"
                value={form.dataLimiteInscricao}
                onChange={(e) =>
                  setForm({ ...form, dataLimiteInscricao: e.target.value })
                }
              />
            </div>
            <div className="grid gap-2">
              <Label>Especialidade</Label>
              <Select
                value={form.especialidade}
                onValueChange={(v) =>
                  setForm({ ...form, especialidade: v ?? "TRI" })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="TRI">Trampolim Individual (TRI)</SelectItem>
                  <SelectItem value="TRS">
                    Trampolim Sincronizado (TRS)
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label>Escalão alvo</Label>
                <Select
                  value={form.escalaoAlvo}
                  onValueChange={(v) =>
                    setForm({ ...form, escalaoAlvo: v ?? NENHUM })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NENHUM}>—</SelectItem>
                    {Object.entries(ESCALAO_LABEL).map(([v, l]) => (
                      <SelectItem key={v} value={v}>
                        {l}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label>Divisão alvo</Label>
                <Select
                  value={form.divisaoAlvo}
                  onValueChange={(v) =>
                    setForm({ ...form, divisaoAlvo: v ?? NENHUM })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NENHUM}>—</SelectItem>
                    {Object.entries(DIVISAO_LABEL).map(([v, l]) => (
                      <SelectItem key={v} value={v}>
                        {l}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDialog(false)}
              disabled={pending}
            >
              Cancelar
            </Button>
            <Button onClick={guardar} disabled={pending}>
              {pending ? "A guardar..." : "Guardar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
