import { cn } from "@/lib/utils";

/**
 * Placeholder textual do logótipo, conforme app-trampolim-plano.md §8.
 * O logótipo oficial do Sporting CP (SVG) deve substituir este componente
 * quando estiver autorizado pelo clube.
 */
export function Logo({
  className,
  showWordmark = true,
}: {
  className?: string;
  showWordmark?: boolean;
}) {
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-sporting-green font-bold text-sporting-white ring-1 ring-sporting-gold/60">
        SCP
      </span>
      {showWordmark && (
        <span className="text-base font-semibold leading-tight">
          SCP <span className="text-sporting-gold">Trampolim</span>
        </span>
      )}
    </div>
  );
}
