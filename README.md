# SCP Trampolim

Aplicação de gestão de treinos da secção de trampolim do Sporting Clube de Portugal.
Gestão de atletas, níveis/progressão, planeamento de treinos, calendário, competições,
medições (ToF/cronómetro) e estatísticas.

> O logótipo do Sporting CP é um placeholder textual; o oficial deve ser fornecido/autorizado pelo clube.

## Stack

- **Next.js 15** (App Router) + **TypeScript** + **Tailwind CSS v4** + **shadcn/ui**
- **Prisma 7** (driver `@prisma/adapter-pg`) sobre **Supabase Postgres**
- **Recharts** (gráficos), **Zod** (validação)
- Sem autenticação nesta fase (será **Supabase Auth** mais tarde)

## Configuração

1. Instalar dependências:

   ```bash
   npm install
   ```

2. Criar o `.env` a partir do exemplo e preencher com os dados do projeto Supabase:

   ```bash
   cp .env.example .env
   ```

   - `DATABASE_URL` — connection string do Supabase (**Session pooler**, porta 5432)
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (Storage/Auth futuros)

3. Aplicar as migrações e popular dados de exemplo:

   ```bash
   npx prisma migrate deploy   # ou: npm run db:migrate (dev)
   npm run db:seed
   ```

4. Arrancar em desenvolvimento:

   ```bash
   npm run dev
   ```

## Scripts úteis

| Script | Descrição |
|---|---|
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` | Build de produção |
| `npm run db:migrate` | Criar/aplicar migração (dev) |
| `npm run db:seed` | Popular dados de exemplo |
| `npm run db:studio` | Prisma Studio (ver/editar dados) |

## Módulos

Atletas (ficha com níveis/XP, séries F1–F4, aprendizagem, objetivos, problemas, notas,
calendário e estatísticas) · Saltos · Séries · Passagens · Planos · Níveis · Medições ·
Planeamento (semana/dia, grupos, "planear o ano") · Calendário (mês/ano, por atleta,
períodos, eventos, competições) · Sessão ao vivo (checklist de passagens + tempos) ·
Competições (inscrições, horários/grupos, resultados, painel ao vivo) · Estatísticas.

---

🤖 Desenvolvido com [Claude Code](https://claude.com/claude-code)
