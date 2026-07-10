"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  CalendarDays,
  Users,
  Rows3,
  ListOrdered,
  Footprints,
  ClipboardList,
  Trophy,
  Medal,
  BarChart3,
  Users2,
  BookOpen,
  Route,
  Network,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

type Item = { href: string; label: string; icon: LucideIcon; live?: boolean };
type Grupo = { titulo: string; itens: Item[] };

const grupos: Grupo[] = [
  {
    titulo: "OPERAÇÃO",
    itens: [
      { href: "/inicio", label: "Início", icon: LayoutDashboard },
      { href: "/planeamento", label: "Planeamento", icon: CalendarDays },
      { href: "/competicoes", label: "Competições", icon: Medal },
      { href: "/atletas", label: "Atletas", icon: Users },
      { href: "/equipas", label: "Equipas e pares", icon: Users2 },
    ],
  },
  {
    titulo: "CATÁLOGO",
    itens: [
      { href: "/saltos", label: "Saltos", icon: Rows3 },
      { href: "/aprendizagem", label: "Aprendizagem de saltos", icon: Route },
      { href: "/arvore", label: "Árvore de saltos", icon: Network },
      { href: "/series", label: "Séries", icon: ListOrdered },
      { href: "/passagens", label: "Passagens", icon: Footprints },
      { href: "/planos", label: "Planos", icon: ClipboardList },
      { href: "/niveis", label: "Níveis", icon: Trophy },
    ],
  },
  {
    titulo: "ANÁLISE",
    itens: [
      { href: "/estatisticas", label: "Estatísticas", icon: BarChart3 },
      { href: "/referencia", label: "Referência", icon: BookOpen },
    ],
  },
];

export function SidebarNav() {
  const pathname = usePathname();

  return (
    <nav className="flex flex-col gap-1">
      {grupos.map((g) => (
        <div key={g.titulo} className="mb-1">
          <div className="px-3 py-2 font-mono text-[8.5px] tracking-[2px] text-muted-foreground">
            {g.titulo}
          </div>
          {g.itens.map((item) => {
            const active =
              item.href === "/inicio"
                ? pathname === "/inicio"
                : pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "relative flex items-center gap-3 rounded-[9px] px-3 py-2.5 text-sm font-semibold text-sidebar-foreground/85 transition-colors",
                  "hover:bg-[color-mix(in_srgb,var(--eq-neon)_9%,transparent)] hover:text-sidebar-foreground",
                  active &&
                    "bg-[color-mix(in_srgb,var(--eq-neon)_11%,transparent)] text-sidebar-foreground",
                )}
              >
                {active && (
                  <span className="absolute left-0 top-1/2 h-[18px] w-[3px] -translate-y-1/2 rounded-full bg-neon shadow-[0_0_6px_var(--eq-glow)]" />
                )}
                <Icon className="size-[19px] shrink-0" strokeWidth={1.7} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}
