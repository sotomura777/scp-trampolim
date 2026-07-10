import Image from "next/image";
import { cn } from "@/lib/utils";

/**
 * Logótipo SCP Trampolim: crest oficial (autorizado pelo clube) + wordmark em Anton.
 * O crest está em public/scp-crest.svg.
 */
export function Logo({
  className,
  showWordmark = true,
}: {
  className?: string;
  showWordmark?: boolean;
}) {
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <span className="flex size-[42px] shrink-0 items-center justify-center rounded-[9px] border border-line bg-[var(--eq-crest-badge)]">
        <Image src="/scp-crest.svg" alt="Sporting CP" width={30} height={30} />
      </span>
      {showWordmark && (
        <span className="min-w-0 leading-tight">
          <span className="font-display block whitespace-nowrap text-[17px] tracking-wide">
            SCP <span className="text-neon">TRAMPOLIM</span>
          </span>
          <span className="mt-1 block font-mono text-[8.5px] tracking-[2.5px] text-muted-foreground">
            GESTÃO DE TREINO
          </span>
        </span>
      )}
    </div>
  );
}
