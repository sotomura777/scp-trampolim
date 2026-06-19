"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  CalendarDays,
  CalendarRange,
  CalendarClock,
  Users,
  Rows3,
  ListOrdered,
  Footprints,
  ClipboardList,
  Trophy,
  Medal,
  Gauge,
  BarChart3,
} from "lucide-react";
import { cn } from "@/lib/utils";

const items = [
  { href: "/", label: "Início", icon: LayoutDashboard },
  { href: "/planeamento", label: "Planeamento", icon: CalendarDays },
  { href: "/calendario", label: "Calendário", icon: CalendarRange },
  { href: "/competicoes", label: "Competições", icon: Medal },
  { href: "/periodos", label: "Períodos", icon: CalendarClock },
  { href: "/atletas", label: "Atletas", icon: Users },
  { href: "/saltos", label: "Saltos", icon: Rows3 },
  { href: "/series", label: "Séries", icon: ListOrdered },
  { href: "/passagens", label: "Passagens", icon: Footprints },
  { href: "/planos", label: "Planos", icon: ClipboardList },
  { href: "/niveis", label: "Níveis", icon: Trophy },
  { href: "/medicoes", label: "Medições", icon: Gauge },
  { href: "/estatisticas", label: "Estatísticas", icon: BarChart3 },
];

export function SidebarNav() {
  const pathname = usePathname();

  return (
    <nav className="flex flex-col gap-1">
      {items.map((item) => {
        const active =
          item.href === "/"
            ? pathname === "/"
            : pathname.startsWith(item.href);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-sidebar-foreground/80 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
              active && "bg-sidebar-accent text-sidebar-accent-foreground",
            )}
          >
            <Icon className="size-4 shrink-0" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
