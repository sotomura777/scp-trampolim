"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Trash2, ClipboardList, Plus, ChevronDown, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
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
import { cn } from "@/lib/utils";
import {
  BlocoExercicios,
  ListaPassagens,
  type PassCat,
  type ExercicioCat,
} from "../planeamento/grupos-editor";
import { type ExercicioPlan, type PassagemPlan } from "../planeamento/grupos";
import {
  criarBloco,
  atualizarBloco,
  eliminarBloco,
  criarExercicioRapido,
  criarPassagemRapida,
} from "../planeamento/actions";

type SaltoOpt = { id: string; codigoFIG: string; nome: string; dd: number };
type Bloco = { id: string; nome: string; tipo: string; itens: unknown[] };

const TIPOS = [
  { v: "AQUECIMENTO", label: "Aquecimento" },
  { v: "TRAMPOLIM", label: "Trampolim" },
  { v: "PREP_FISICA", label: "Preparação física" },
  { v: "ALONGAMENTO", label: "Alongamentos" },
];
const TIPO_LABEL: Record<string, string> = Object.fromEntries(
  TIPOS.map((t) => [t.v, t.label]),
);
TIPO_LABEL.PASSAGEM_TECNICA = "Passagem técnica (antigo)";
const ORDEM = TIPOS.map((t) => t.v);

function descreveItem(it: Record<string, unknown>): string {
  const formato = it.formato as string | undefined;
  if (formato === "SERIE") return `F${it.slot ?? 1}`;
  if (formato === "PARTE_SERIE")
    return `F${it.slot ?? 1} · saltos ${it.parteInicio ?? 1}–${it.parteFim ?? "?"}`;
  // exercício (com sets) ou passagem do catálogo / medição
  const nome = (it.nome as string) ?? (it.texto as string) ?? "(item)";
  if (Array.isArray(it.sets) && it.sets.length) {
    const sets = (it.sets as { reps?: number; peso?: number }[])
      .map((s) => `${s.reps ?? "?"}×${s.peso ?? 0}kg`)
      .join(", ");
    return `${nome} · ${sets}`;
  }
  return nome;
}

export function PlanosClient({
  planos,
  saltos,
  passagens,
  medicoes,
  exercicios,
}: {
  planos: Bloco[];
  saltos: SaltoOpt[];
  passagens: PassCat[];
  medicoes: PassCat[];
  exercicios: ExercicioCat[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [lista, setLista] = useState<Bloco[]>(planos);
  const [aberto, setAberto] = useState<string | null>(null);

  // Catálogos em estado (crescem ao criar)
  const [passCat, setPassCat] = useState<PassCat[]>(passagens);
  const [exCat, setExCat] = useState<ExercicioCat[]>(exercicios);
  const catMap = useMemo(
    () => new Map([...passCat, ...medicoes].map((c) => [c.id, c])),
    [passCat, medicoes],
  );
  const saltosPorId = useMemo(
    () => new Map([...passCat, ...medicoes].map((c) => [c.id, c.saltos])),
    [passCat, medicoes],
  );

  // Diálogo de criação/edição
  const [dialog, setDialog] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [tipo, setTipo] = useState("AQUECIMENTO");
  const [nome, setNome] = useState("");
  const [exVal, setExVal] = useState<ExercicioPlan[]>([]);
  const [passVal, setPassVal] = useState<PassagemPlan[]>([]);

  function criarExercicio(
    n: string,
    categoria: string,
    series: number | null,
    reps: string | null,
    peso: string | null,
  ): Promise<ExercicioCat | null> {
    return new Promise((resolve) => {
      startTransition(async () => {
        const res = await criarExercicioRapido(n, { categoria, series, reps, peso });
        if (res.ok && res.id) {
          const novo: ExercicioCat = { id: res.id, nome: n, categoria, series, reps, peso };
          setExCat((c) => [...c, novo].sort((a, b) => a.nome.localeCompare(b.nome)));
          resolve(novo);
        } else {
          toast.error(res.error ?? "Erro.");
          resolve(null);
        }
      });
    });
  }
  function criarPassagem(n: string, sel: SaltoOpt[]): Promise<PassCat | null> {
    return new Promise((resolve) => {
      startTransition(async () => {
        const res = await criarPassagemRapida(n, sel.map((s) => s.id));
        if (res.ok && res.id) {
          const nova: PassCat = { id: res.id, nome: res.nome ?? n, saltos: sel.map((s) => s.codigoFIG) };
          setPassCat((c) => [...c, nova].sort((a, b) => a.nome.localeCompare(b.nome)));
          resolve(nova);
        } else {
          toast.error(res.error ?? "Erro.");
          resolve(null);
        }
      });
    });
  }

  function abrirCriar() {
    setEditId(null);
    setTipo("AQUECIMENTO");
    setNome("");
    setExVal([]);
    setPassVal([]);
    setDialog(true);
  }
  function abrirEditar(b: Bloco) {
    setEditId(b.id);
    setTipo(b.tipo);
    setNome(b.nome);
    if (b.tipo === "TRAMPOLIM") {
      setPassVal((b.itens as PassagemPlan[]) ?? []);
      setExVal([]);
    } else {
      setExVal((b.itens as ExercicioPlan[]) ?? []);
      setPassVal([]);
    }
    setDialog(true);
  }
  function guardar() {
    const itens = tipo === "TRAMPOLIM" ? passVal : exVal;
    if (!nome.trim()) {
      toast.error("Dá um nome ao bloco.");
      return;
    }
    if (itens.length === 0) {
      toast.error("Bloco vazio.");
      return;
    }
    startTransition(async () => {
      if (editId) {
        const res = await atualizarBloco(editId, nome.trim(), tipo, itens);
        if (res.ok) {
          setLista((l) =>
            l.map((b) =>
              b.id === editId ? { ...b, nome: nome.trim(), tipo, itens } : b,
            ),
          );
          toast.success("Bloco atualizado.");
          setDialog(false);
          router.refresh();
        } else toast.error(res.error ?? "Erro.");
      } else {
        const res = await criarBloco(nome.trim(), tipo, itens);
        if (res.ok && res.id) {
          setLista((l) => [
            ...l,
            { id: res.id!, nome: nome.trim(), tipo, itens },
          ]);
          toast.success("Bloco criado.");
          setDialog(false);
          router.refresh();
        } else toast.error(res.error ?? "Erro.");
      }
    });
  }
  function remover(id: string) {
    if (!confirm("Eliminar este bloco?")) return;
    startTransition(async () => {
      const res = await eliminarBloco(id);
      if (res.ok) {
        setLista((l) => l.filter((b) => b.id !== id));
        toast.success("Bloco eliminado.");
        router.refresh();
      } else toast.error(res.error ?? "Erro.");
    });
  }

  // Só os tipos atuais (PASSAGEM_TECNICA é antigo e não se mostra).
  const tipos = ORDEM.filter((t) => lista.some((b) => b.tipo === t));

  return (
    <div className="flex max-w-[900px] flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="font-display text-[26px] uppercase leading-none">
            Blocos pré-feitos
          </h1>
          <p className="mt-2 max-w-[600px] text-sm text-muted-foreground">
            Blocos reutilizáveis de aquecimento, trampolim, preparação física e
            alongamentos. Cria-os aqui ou no editor de treino, e insere-os com
            &quot;Inserir bloco&quot;.
          </p>
        </div>
        <Button onClick={abrirCriar}>
          <Plus className="size-4" /> Criar bloco
        </Button>
      </div>

      {lista.length === 0 ? (
        <div className="rounded-[14px] border border-dashed border-line py-10 text-center text-sm text-muted-foreground">
          <ClipboardList className="mx-auto mb-2 size-6 opacity-50" />
          Ainda não há blocos pré-feitos.
        </div>
      ) : (
        tipos.map((t) => (
          <div key={t}>
            <div className="mb-1.5 font-mono text-[10px] uppercase tracking-wide text-muted-foreground">
              {TIPO_LABEL[t] ?? t}
            </div>
            <div className="flex flex-col gap-1.5">
              {lista
                .filter((b) => b.tipo === t)
                .map((b) => (
                  <div
                    key={b.id}
                    className="rounded-[12px] border border-line bg-card"
                  >
                    <div className="flex items-center gap-2 px-3 py-2">
                      <button
                        type="button"
                        onClick={() =>
                          setAberto((a) => (a === b.id ? null : b.id))
                        }
                        className="flex flex-1 items-center gap-2 text-left"
                      >
                        <ChevronDown
                          className={cn(
                            "size-4 shrink-0 text-muted-foreground transition-transform",
                            aberto === b.id && "rotate-180",
                          )}
                        />
                        <span className="text-sm font-medium">{b.nome}</span>
                        <span className="font-mono text-[10px] text-muted-foreground">
                          {b.itens.length}{" "}
                          {b.itens.length === 1 ? "item" : "itens"}
                        </span>
                      </button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-8"
                        onClick={() => abrirEditar(b)}
                        disabled={pending}
                        aria-label="Editar"
                      >
                        <Pencil className="size-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-8"
                        onClick={() => remover(b.id)}
                        disabled={pending}
                        aria-label="Eliminar"
                      >
                        <Trash2 className="size-4 text-destructive" />
                      </Button>
                    </div>
                    {aberto === b.id && (
                      <ol className="space-y-0.5 border-t border-line px-3 py-2">
                        {b.itens.length === 0 ? (
                          <li className="text-sm text-muted-foreground">
                            Sem itens.
                          </li>
                        ) : (
                          (b.itens as Record<string, unknown>[]).map((it, i) => {
                            const saltosIt = it.passagemId
                              ? (saltosPorId.get(it.passagemId as string) ?? [])
                              : [];
                            return (
                              <li key={i} className="text-[13px]">
                                <span className="mr-1.5 font-mono text-[10px] text-muted-foreground">
                                  {i + 1}.
                                </span>
                                {descreveItem(it)}
                                {saltosIt.length > 0 && (
                                  <span className="ml-1 font-mono text-[10px] text-muted-foreground">
                                    — {saltosIt.join(" ")}
                                  </span>
                                )}
                              </li>
                            );
                          })
                        )}
                      </ol>
                    )}
                  </div>
                ))}
            </div>
          </div>
        ))
      )}

      {/* Diálogo criar bloco */}
      <Dialog open={dialog} onOpenChange={setDialog}>
        <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>
              {editId ? "Editar bloco" : "Criar bloco pré-feito"}
            </DialogTitle>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label>Tipo</Label>
                <Select
                  items={TIPOS.map((t) => ({ value: t.v, label: t.label }))}
                  value={tipo}
                  onValueChange={(v) => setTipo(v ?? "AQUECIMENTO")}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {TIPOS.map((t) => (
                      <SelectItem key={t.v} value={t.v}>
                        {t.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="bnome">Nome</Label>
                <Input
                  id="bnome"
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  placeholder="ex.: Aquecimento padrão"
                />
              </div>
            </div>

            {tipo === "TRAMPOLIM" ? (
              <div className="rounded-md border border-line p-2">
                <ListaPassagens
                  value={passVal}
                  onChange={setPassVal}
                  saltos={saltos}
                  catalogo={passCat}
                  catMap={catMap}
                  medicoes={medicoes}
                  criarPassagem={criarPassagem}
                  pending={pending}
                />
              </div>
            ) : (
              <BlocoExercicios
                titulo={TIPO_LABEL[tipo] ?? tipo}
                categoria={tipo}
                value={exVal}
                onChange={setExVal}
                catalogo={exCat}
                criarExercicio={criarExercicio}
                blocos={[]}
                onGuardarBloco={() => {}}
                ocultarBlocos
              />
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialog(false)}>
              Cancelar
            </Button>
            <Button onClick={guardar} disabled={pending}>
              {pending ? "A guardar..." : editId ? "Guardar" : "Criar bloco"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
