import { PageHeader } from "@/components/page-header";
import { getFgpConfig } from "@/lib/fgp-config";

import { ReferenciaClient } from "./referencia-client";

export const metadata = {
  title: "Referência",
};

// Carrega da BD (com fallback aos defaults) e passa ao client.
export const dynamic = "force-dynamic";

export default async function ReferenciaPage() {
  const config = await getFgpConfig();

  return (
    <div className="max-w-[1240px]">
      <PageHeader
        title="Referência"
        description="Informação oficial FGP Trampolins · editável e guardada"
      />
      <ReferenciaClient
        minimos={config.minimos}
        requisitosF1={config.requisitosF1}
        requisitosF1Primeira={config.requisitosF1Primeira}
        elite={config.elite}
      />
    </div>
  );
}
