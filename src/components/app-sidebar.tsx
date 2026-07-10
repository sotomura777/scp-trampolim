"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Menu, UserRound, PanelLeftClose } from "lucide-react";
import { Logo } from "@/components/logo";
import { SidebarNav } from "@/components/sidebar-nav";

export function AppSidebar() {
  const pathname = usePathname();
  // Colapsa automaticamente nas páginas que precisam de espaço (fluxogramas).
  const auto =
    pathname.startsWith("/aprendizagem") || pathname.startsWith("/arvore");
  const [expanded, setExpanded] = useState(!auto);
  useEffect(() => {
    setExpanded(!auto);
  }, [auto]);

  if (!expanded) {
    return (
      <aside className="sticky top-0 hidden h-svh w-[52px] shrink-0 flex-col items-center gap-2 border-r border-line bg-gradient-to-b from-[var(--eq-sidebar1)] to-[var(--eq-sidebar2)] py-3 text-sidebar-foreground md:flex">
        <div className="eq-hoop absolute inset-x-0 top-0 h-1.5" />
        <button
          onClick={() => setExpanded(true)}
          className="mt-1 rounded-lg p-2 hover:bg-[color-mix(in_srgb,var(--eq-neon)_12%,transparent)]"
          aria-label="Abrir menu"
        >
          <Menu className="size-5" />
        </button>
      </aside>
    );
  }

  return (
    <aside className="sticky top-0 hidden h-svh w-[236px] shrink-0 flex-col border-r border-line bg-gradient-to-b from-[var(--eq-sidebar1)] to-[var(--eq-sidebar2)] text-sidebar-foreground md:flex">
      <div className="eq-hoop h-1.5" />
      <div className="flex items-center gap-3 border-b border-line px-[18px] py-4">
        <Logo />
        {auto && (
          <button
            onClick={() => setExpanded(false)}
            className="ml-auto rounded-md p-1 text-muted-foreground hover:bg-[color-mix(in_srgb,var(--eq-neon)_12%,transparent)]"
            aria-label="Fechar menu"
          >
            <PanelLeftClose className="size-4" />
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-3.5">
        <SidebarNav />
      </div>

      <div className="flex items-center gap-2.5 border-t border-line p-3.5">
        <span className="flex size-[34px] shrink-0 items-center justify-center rounded-lg border border-line bg-[repeating-linear-gradient(180deg,var(--eq-green)_0_5px,var(--eq-green-dark)_5px_10px)]">
          <UserRound className="size-[17px] text-neon" strokeWidth={1.8} />
        </span>
        <div className="min-w-0 leading-tight">
          <div className="text-[12.5px] font-semibold">Equipa técnica</div>
          <div className="font-mono text-[9px] tracking-wide text-muted-foreground">
            4 TREINADORES
          </div>
        </div>
      </div>
    </aside>
  );
}
