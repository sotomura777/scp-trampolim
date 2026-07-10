"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, Search } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ESCALAO_LABEL,
  DIVISAO_LABEL,
  GENERO_LABEL,
  ESCALAO_FIG_LABEL,
  ESCALOES_FIG,
} from "@/lib/labels";
import { escalaoPorData } from "@/lib/semana";

function idade(dataNasc: string): number | null {
  if (!dataNasc) return null;
  const [y, m, d] = dataNasc.split("-").map(Number);
  if (!y) return null;
  const h = new Date();
  let a = h.getFullYear() - y;
  if (h.getMonth() + 1 < m || (h.getMonth() + 1 === m && h.getDate() < d)) a--;
  return a;
}
import { criarAtleta, atualizarAtleta, eliminarAtleta } from "./actions";

type AtletaDto = {
  id: string;
  nome: string;
  numeroFiliado: string | null;
  email: string | null;
  dataNascimento: string; // YYYY-MM-DD
  genero: string | null;
  escalao: string;
  escalaoFig: string | null;
  divisao: string;
  ativo: boolean;
  foto: string | null;
  contacto: string | null;
  treinadorPrincipalId: string | null;
  nivel: number;
  pct: number;
};
type Treinador = { id: string; name: string };

const ESCALOES = Object.keys(ESCALAO_LABEL);
const NENHUM = "NENHUM";
const FORM_VAZIO = {
  nome: "",
  numeroFiliado: "",
  email: "",
  dataNascimento: "",
  genero: NENHUM,
  divisao: "BASE",
  escalaoFig: NENHUM,
  treinadorPrincipalId: NENHUM,
  foto: "",
  contacto: "",
  ativo: true,
};

function Chip({
  ativo,
  onClick,
  children,
}: {
  ativo: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "rounded-lg px-3.5 py-2 text-[11px] font-bold tracking-wide transition-colors",
        ativo
          ? "font-black-eq bg-neon text-[#06120c]"
          : "border border-line bg-card text-muted-foreground hover:border-neon",
      )}
    >
      {children}
    </button>
  );
}

function iniciais(nome: string): string {
  const p = nome.trim().split(/\s+/);
  return ((p[0]?.[0] ?? "") + (p[p.length - 1]?.[0] ?? "")).toUpperCase();
}

function nivelCor(nivel: number): string {
  if (nivel >= 8) return "text-neon";
  if (nivel >= 5) return "text-gold";
  return "";
}

function divisoesPara(escalao: string): [string, string][] {
  const base: [string, string][] = [
    ["BASE", DIVISAO_LABEL.BASE],
    ["PRIMEIRA_DIVISAO", DIVISAO_LABEL.PRIMEIRA_DIVISAO],
  ];
  if (escalao === "JUNIOR" || escalao === "SENIOR")
    base.push(["ELITE", DIVISAO_LABEL.ELITE]);
  return base;
}

export function AtletasClient({
  atletas,
  treinadores,
}: {
  atletas: AtletaDto[];
  treinadores: Treinador[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const [query, setQuery] = useState("");
  const [escalaoFiltro, setEscalaoFiltro] = useState("TODOS");
  const [ocultarInativos, setOcultarInativos] = useState(false);
  const [ordenar, setOrdenar] = useState<"nivel" | "nome">("nivel");

  const [dialog, setDialog] = useState(false);
  const [aEditar, setAEditar] = useState<AtletaDto | null>(null);
  const [form, setForm] = useState<typeof FORM_VAZIO>(FORM_VAZIO);

  // Lê uma imagem do dispositivo e reduz para um data URL pequeno (256px).
  function carregarFoto(file: File) {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new window.Image();
      img.onload = () => {
        const max = 256;
        const escala = Math.min(1, max / Math.max(img.width, img.height));
        const w = Math.round(img.width * escala);
        const h = Math.round(img.height * escala);
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, w, h);
        setForm((p) => ({ ...p, foto: canvas.toDataURL("image/jpeg", 0.8) }));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  }

  const filtrados = useMemo(() => {
    const q = query.trim().toLowerCase();
    const lista = atletas.filter((a) => {
      if (escalaoFiltro !== "TODOS" && a.escalao !== escalaoFiltro) return false;
      if (ocultarInativos && !a.ativo) return false;
      if (!q) return true;
      return a.nome.toLowerCase().includes(q);
    });
    return [...lista].sort((a, b) =>
      ordenar === "nivel"
        ? b.nivel - a.nivel || a.nome.localeCompare(b.nome)
        : a.nome.localeCompare(b.nome),
    );
  }, [atletas, query, escalaoFiltro, ocultarInativos, ordenar]);

  function abrirNovo() {
    setAEditar(null);
    setForm(FORM_VAZIO);
    setDialog(true);
  }
  function abrirEdicao(a: AtletaDto) {
    setAEditar(a);
    setForm({
      nome: a.nome,
      numeroFiliado: a.numeroFiliado ?? "",
      email: a.email ?? "",
      dataNascimento: a.dataNascimento,
      genero: a.genero ?? NENHUM,
      divisao: a.divisao,
      escalaoFig: a.escalaoFig ?? NENHUM,
      treinadorPrincipalId: a.treinadorPrincipalId ?? NENHUM,
      foto: a.foto ?? "",
      contacto: a.contacto ?? "",
      ativo: a.ativo,
    });
    setDialog(true);
  }

  // Escalão calculado pela data de nascimento (mesma regra do servidor)
  const escalaoForm = form.dataNascimento
    ? escalaoPorData(form.dataNascimento)
    : "INFANTIL";

  function guardar() {
    const payload = {
      nome: form.nome,
      numeroFiliado: form.numeroFiliado.trim() || null,
      email: form.email.trim() || null,
      dataNascimento: form.dataNascimento,
      genero: form.genero === NENHUM ? null : form.genero,
      divisao: form.divisao,
      escalaoFig: form.escalaoFig === NENHUM ? null : form.escalaoFig,
      treinadorPrincipalId:
        form.treinadorPrincipalId === NENHUM ? null : form.treinadorPrincipalId,
      foto: form.foto.trim() || null,
      contacto: form.contacto.trim() || null,
      ativo: form.ativo,
    };
    startTransition(async () => {
      const res = aEditar
        ? await atualizarAtleta(aEditar.id, payload)
        : await criarAtleta(payload);
      if (res.ok) {
        toast.success(aEditar ? "Atleta atualizado." : "Atleta criado.");
        setDialog(false);
        router.refresh();
      } else {
        toast.error(res.error ?? "Erro ao guardar.");
      }
    });
  }
  function eliminar(a: AtletaDto) {
    if (!confirm(`Eliminar o atleta "${a.nome}"?`)) return;
    startTransition(async () => {
      let res = await eliminarAtleta(a.id);
      // Atleta com histórico: o servidor exige o nome escrito para confirmar.
      if (!res.ok && res.precisaConfirmacao) {
        const escrito = prompt(
          `"${a.nome}" tem histórico que se perde de vez: ${res.resumo}.\n\n` +
            "Se preferires mantê-lo fora das listas sem perder nada, cancela " +
            "e marca-o como inativo (editar ficha).\n\n" +
            `Para eliminar mesmo assim, escreve o nome do atleta:`,
        );
        if (escrito === null) return;
        if (escrito.trim() !== a.nome) {
          toast.error("O nome não corresponde — nada foi apagado.");
          return;
        }
        res = await eliminarAtleta(a.id, escrito);
      }
      if (res.ok) {
        toast.success("Atleta eliminado.");
        router.refresh();
      } else toast.error(res.error ?? "Erro ao eliminar.");
    });
  }

  return (
    <div>
      <PageHeader title="Atletas" description="Gestão de atletas do clube">
        <Button onClick={abrirNovo}>
          <Plus className="size-4" />
          Novo atleta
        </Button>
      </PageHeader>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Chip
          ativo={escalaoFiltro === "TODOS"}
          onClick={() => setEscalaoFiltro("TODOS")}
        >
          TODOS · {atletas.length}
        </Chip>
        {ESCALOES.map((e) => (
          <Chip
            key={e}
            ativo={escalaoFiltro === e}
            onClick={() => setEscalaoFiltro(e)}
          >
            {(ESCALAO_LABEL[e] ?? e).toUpperCase()}
          </Chip>
        ))}
        <Chip
          ativo={ocultarInativos}
          onClick={() => setOcultarInativos((v) => !v)}
        >
          SÓ ATIVOS
        </Chip>
        <button
          onClick={() => setOrdenar((o) => (o === "nivel" ? "nome" : "nivel"))}
          className="ml-auto rounded-lg border border-line bg-card px-3.5 py-2 font-mono text-[11px] text-muted-foreground hover:border-neon"
        >
          ORDENAR: {ordenar === "nivel" ? "NÍVEL" : "NOME"} ▾
        </button>
      </div>

      <div className="relative mb-4 max-w-sm">
        <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Pesquisar por nome..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="pl-8"
        />
      </div>

      {filtrados.length === 0 ? (
        <div className="rounded-[13px] border border-line bg-card py-12 text-center text-sm text-muted-foreground">
          {atletas.length === 0
            ? "Ainda não há atletas."
            : "Nenhum atleta corresponde aos filtros."}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3.5 md:grid-cols-3 xl:grid-cols-4">
          {filtrados.map((a) => (
            <div
              key={a.id}
              role="link"
              tabIndex={0}
              onClick={() => router.push(`/atletas/${a.id}`)}
              onKeyDown={(e) => {
                if (e.key === "Enter") router.push(`/atletas/${a.id}`);
              }}
              className={cn(
                "group relative cursor-pointer overflow-hidden rounded-[13px] border border-line bg-card p-4 transition-colors hover:border-neon",
                !a.ativo && "opacity-60",
              )}
            >
              <div className="absolute right-2 top-2 flex gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    abrirEdicao(a);
                  }}
                  aria-label="Editar"
                  className="flex size-7 items-center justify-center rounded-md bg-secondary text-muted-foreground hover:text-foreground"
                >
                  <Pencil className="size-3.5" />
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    eliminar(a);
                  }}
                  aria-label="Eliminar"
                  className="flex size-7 items-center justify-center rounded-md bg-secondary text-destructive hover:bg-destructive/10"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </div>

              <div className="flex items-center gap-3">
                {a.foto ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={a.foto}
                    alt={a.nome}
                    className="size-[46px] shrink-0 rounded-[11px] object-cover"
                  />
                ) : (
                  <div className="font-display flex size-[46px] shrink-0 items-center justify-center rounded-[11px] bg-[repeating-linear-gradient(180deg,var(--eq-green)_0_6px,var(--eq-green-dark)_6px_12px)] text-[18px] text-white">
                    {iniciais(a.nome)}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="truncate text-[14px] font-bold">{a.nome}</div>
                  <div className="mt-0.5 font-mono text-[9px] text-muted-foreground">
                    {(ESCALAO_LABEL[a.escalao] ?? a.escalao).toUpperCase()} ·{" "}
                    {(DIVISAO_LABEL[a.divisao] ?? a.divisao).toUpperCase()}
                  </div>
                </div>
              </div>

              <div className="mt-3.5 flex items-end justify-between">
                <div>
                  <div className="font-mono text-[8.5px] text-muted-foreground">
                    NÍVEL
                  </div>
                  <div
                    className={cn(
                      "font-display text-[30px] leading-[.9]",
                      nivelCor(a.nivel),
                    )}
                  >
                    {a.nivel}
                  </div>
                </div>
              </div>

              <div className="mt-3 h-[5px] overflow-hidden rounded-[3px] bg-line">
                <div
                  className="h-full bg-gradient-to-r from-neon to-gold"
                  style={{ width: `${a.pct}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}

      <p className="mt-3 font-mono text-[11px] text-muted-foreground">
        {filtrados.length} de {atletas.length} atletas
      </p>

      <Dialog open={dialog} onOpenChange={setDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{aEditar ? "Editar atleta" : "Novo atleta"}</DialogTitle>
            <DialogDescription>
              Elite só está disponível a partir de Júnior.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="flex items-center gap-3">
              {form.foto ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={form.foto}
                  alt="Foto"
                  className="size-16 shrink-0 rounded-[12px] border border-line object-cover"
                />
              ) : (
                <div className="font-display flex size-16 shrink-0 items-center justify-center rounded-[12px] border border-line bg-secondary text-[20px] text-muted-foreground">
                  {iniciais(form.nome || "?")}
                </div>
              )}
              <div className="flex flex-col gap-1">
                <Label htmlFor="at-foto">Foto</Label>
                <input
                  id="at-foto"
                  type="file"
                  accept="image/*"
                  className="text-xs"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) carregarFoto(f);
                  }}
                />
                {form.foto && (
                  <button
                    type="button"
                    className="text-left text-xs text-destructive underline"
                    onClick={() => setForm({ ...form, foto: "" })}
                  >
                    Remover foto
                  </button>
                )}
              </div>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="at-nome">Nome</Label>
              <Input
                id="at-nome"
                value={form.nome}
                onChange={(e) => setForm({ ...form, nome: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="at-filiado">Nº de filiado</Label>
                <Input
                  id="at-filiado"
                  value={form.numeroFiliado}
                  onChange={(e) =>
                    setForm({ ...form, numeroFiliado: e.target.value })
                  }
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="at-email">Email</Label>
                <Input
                  id="at-email"
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="at-nasc">Data de nascimento</Label>
                <Input
                  id="at-nasc"
                  type="date"
                  value={form.dataNascimento}
                  onChange={(e) =>
                    setForm({ ...form, dataNascimento: e.target.value })
                  }
                />
              </div>
              <div className="grid gap-2">
                <Label>Género</Label>
                <Select
                  value={form.genero}
                  onValueChange={(v) => setForm({ ...form, genero: v ?? NENHUM })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NENHUM}>—</SelectItem>
                    {Object.entries(GENERO_LABEL).map(([v, l]) => (
                      <SelectItem key={v} value={v}>
                        {l}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label>Treinador principal</Label>
                <Select
                  items={[
                    { value: NENHUM, label: "—" },
                    ...treinadores.map((t) => ({ value: t.id, label: t.name })),
                  ]}
                  value={form.treinadorPrincipalId}
                  onValueChange={(v) =>
                    setForm({ ...form, treinadorPrincipalId: v ?? NENHUM })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NENHUM}>—</SelectItem>
                    {treinadores.map((t) => (
                      <SelectItem key={t.id} value={t.id}>
                        {t.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label>Escalão (automático)</Label>
                <div className="flex h-9 items-center rounded-md border border-line bg-secondary px-3 text-sm">
                  {form.dataNascimento
                    ? `${ESCALAO_LABEL[escalaoForm]} · ${idade(form.dataNascimento)} anos`
                    : "— define a data de nascimento"}
                </div>
              </div>
              <div className="grid gap-2">
                <Label>Categoria</Label>
                <Select
                  value={form.divisao}
                  onValueChange={(v) =>
                    setForm({ ...form, divisao: v ?? "BASE" })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {divisoesPara(escalaoForm).map(([v, l]) => (
                      <SelectItem key={v} value={v}>
                        {l}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label>Escalão FIG</Label>
                <Select
                  value={form.escalaoFig}
                  onValueChange={(v) =>
                    setForm({ ...form, escalaoFig: v ?? NENHUM })
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="—" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NENHUM}>— (automático)</SelectItem>
                    {ESCALOES_FIG.map((e) => (
                      <SelectItem key={e} value={e}>
                        {ESCALAO_FIG_LABEL[e]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="at-contacto">Contacto do encarregado (opcional)</Label>
              <Input
                id="at-contacto"
                value={form.contacto}
                onChange={(e) =>
                  setForm({ ...form, contacto: e.target.value })
                }
              />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={form.ativo}
                onChange={(e) => setForm({ ...form, ativo: e.target.checked })}
                className="size-4 accent-sporting-green"
              />
              Atleta ativo
            </label>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDialog(false)}
              disabled={pending}
            >
              Cancelar
            </Button>
            <Button onClick={guardar} disabled={pending}>
              {pending ? "A guardar..." : "Guardar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
