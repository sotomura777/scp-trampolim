import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-[60svh] flex-col items-center justify-center gap-3 text-center">
      <h2 className="text-lg font-semibold">Não encontrado</h2>
      <p className="text-sm text-muted-foreground">
        A página ou o registo que procuras não existe.
      </p>
      <Link
        href="/inicio"
        className="rounded-md bg-sporting-green px-4 py-2 text-sm font-medium text-white hover:bg-sporting-green-dark"
      >
        Voltar ao início
      </Link>
    </div>
  );
}
