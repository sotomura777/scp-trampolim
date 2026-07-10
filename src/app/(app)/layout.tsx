import Link from "next/link";
import { Plus, Search } from "lucide-react";
import { Logo } from "@/components/logo";
import { AppSidebar } from "@/components/app-sidebar";
import { MobileNav } from "@/components/mobile-nav";
import { ThemeToggle } from "@/components/theme-toggle";
import { LiveBanner } from "./live-banner";

export default function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-svh w-full">
      {/* ============ SIDEBAR ============ */}
      <AppSidebar />

      {/* ============ MAIN ============ */}
      <div className="flex min-w-0 flex-1 flex-col">
        <LiveBanner />
        {/* Topbar (desktop) */}
        <header className="sticky top-0 z-10 hidden h-16 shrink-0 items-center gap-4 border-b border-line bg-[var(--card)]/85 px-6 backdrop-blur-md md:flex">
          <div className="ml-auto flex items-center gap-2.5">
            <div className="flex h-[38px] min-w-[200px] items-center gap-2 rounded-[9px] border border-line bg-card px-3.5 text-muted-foreground">
              <Search className="size-[15px]" strokeWidth={1.8} />
              <span className="text-[12.5px]">Procurar…</span>
            </div>
            <ThemeToggle />
            <Link
              href="/planeamento"
              className="font-black-eq flex h-[38px] shrink-0 items-center gap-1.5 rounded-[9px] bg-gradient-to-r from-neon to-[var(--eq-green)] px-4 text-[12px] tracking-wide text-[#06120c] shadow-[0_0_16px_var(--eq-glow)]"
            >
              <Plus className="size-4" strokeWidth={2.5} /> NOVA SESSÃO
            </Link>
          </div>
        </header>

        {/* Topbar (mobile) */}
        <header className="flex items-center gap-2 border-b border-line bg-card px-4 py-3 md:hidden">
          <MobileNav />
          <Logo showWordmark={false} />
          <div className="ml-auto">
            <ThemeToggle />
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
