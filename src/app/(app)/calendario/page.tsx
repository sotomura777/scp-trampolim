import { redirect } from "next/navigation";

const RE = /^\d{4}-\d{2}-\d{2}$/;

// O calendário foi unificado no hub de Planeamento.
// Mantemos esta rota a redirecionar para não quebrar os links existentes
// (ex.: /referencia "Abrir calendário", calendário por atleta da ficha).
export default async function CalendarioPage({
  searchParams,
}: {
  searchParams: Promise<{ ref?: string; atleta?: string }>;
}) {
  const sp = await searchParams;
  const u = new URLSearchParams();
  u.set("vista", "mes");
  if (sp.ref && RE.test(sp.ref)) u.set("ref", sp.ref);
  if (sp.atleta) u.set("atleta", sp.atleta);
  redirect(`/planeamento?${u.toString()}`);
}
