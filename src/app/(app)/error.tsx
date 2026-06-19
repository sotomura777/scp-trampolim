"use client";

import { Button } from "@/components/ui/button";

export default function Error({ reset }: { reset: () => void }) {
  return (
    <div className="flex min-h-[60svh] flex-col items-center justify-center gap-3 text-center">
      <h2 className="text-lg font-semibold">Algo correu mal</h2>
      <p className="max-w-md text-sm text-muted-foreground">
        Ocorreu um erro ao carregar esta página. Tenta novamente.
      </p>
      <Button onClick={reset}>Tentar de novo</Button>
    </div>
  );
}
