"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { Moon, Sun } from "lucide-react";

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const [montado, setMontado] = useState(false);
  useEffect(() => setMontado(true), []);

  const escuro = resolvedTheme === "dark";

  return (
    <button
      type="button"
      title="Tema"
      aria-label="Alternar tema claro/escuro"
      onClick={() => setTheme(escuro ? "light" : "dark")}
      className="flex size-[38px] shrink-0 items-center justify-center rounded-[9px] border border-line bg-card text-foreground transition-colors hover:bg-secondary"
    >
      {montado && escuro ? (
        <Sun className="size-[17px]" />
      ) : (
        <Moon className="size-[17px]" />
      )}
    </button>
  );
}
