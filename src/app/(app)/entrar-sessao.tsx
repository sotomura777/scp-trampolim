"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronDown } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export type SessaoHoje = {
  id: string;
  nomeSessao: string | null;
  horaInicio: string | null;
  realizada: boolean;
};

const PILL =
  "font-black-eq flex h-11 shrink-0 items-center gap-2.5 rounded-[10px] bg-[#06120c] px-[18px] text-[13px] tracking-wide text-neon shadow-[0_0_18px_rgba(0,0,0,.3)]";

const Ponto = () => (
  <span className="size-2 animate-eq-pulse rounded-full bg-neon shadow-[0_0_8px_var(--eq-neon)]" />
);

// Botão "Entrar" do hero. Com uma sessão entra direto; com várias abre um
// menu para escolher qual.
export function EntrarSessao({ sessoes }: { sessoes: SessaoHoje[] }) {
  const router = useRouter();

  if (sessoes.length === 0) {
    return (
      <Link href="/planeamento" className={PILL}>
        <Ponto /> PLANEAR
      </Link>
    );
  }

  if (sessoes.length === 1) {
    const s = sessoes[0];
    return (
      <Link href={`/sessao/${s.id}`} className={PILL}>
        <Ponto /> {s.horaInicio ? `ENTRAR · ${s.horaInicio}` : "ENTRAR"}
      </Link>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger className={PILL}>
        <Ponto /> ENTRAR <ChevronDown className="size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        {sessoes.map((s) => (
          <DropdownMenuItem
            key={s.id}
            onClick={() => router.push(`/sessao/${s.id}`)}
            className="flex items-center gap-3"
          >
            <span className="font-display w-12 shrink-0 text-[16px] text-[var(--eq-green)]">
              {s.horaInicio ?? "—"}
            </span>
            <span className="min-w-0 flex-1 truncate text-sm font-medium">
              {s.nomeSessao ?? "Treino"}
            </span>
            {s.realizada && (
              <span className="shrink-0 font-mono text-[9px] uppercase text-muted-foreground">
                feito
              </span>
            )}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
