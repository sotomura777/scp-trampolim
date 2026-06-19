# App de Gestão de Treinos de Trampolim — Sporting CP

Documento de briefing para construir a aplicação com Claude Code. **v2**

---

## 1. Contexto

Clube: secção de trampolim do Sporting Clube de Portugal. Vários treinadores em rotação, atletas organizados por escalões (idade) e divisões (Base, 1ª Divisão, Elite a partir de Júnior), e níveis técnicos transversais (0–10). Uso em tablet à beira do trampolim, telemóvel e computador. Apenas treinadores nesta fase.

**Branding**: cores e identidade do Sporting CP — verde Sporting (#006633 como referência, ajustar à brand guide oficial), branco, dourado como acento. Tipografia limpa. O logótipo oficial deve ser fornecido por ti em SVG; eu deixo um placeholder.

---

## 2. Stack técnica

- **Next.js 15** (App Router) + **TypeScript**
- **Tailwind CSS** com tema customizado Sporting + **shadcn/ui**
- **Prisma** + **SQLite** (dev) → **Postgres** (prod, Neon ou Supabase)
- **Auth.js** com email/password e papéis
- **PWA** com offline-first no registo de sessão (IndexedDB + sync)
- **Zod** para validação
- **dnd-kit** para drag-and-drop (séries, planeamento semanal)
- **date-fns** + biblioteca de calendário (FullCalendar ou react-big-calendar)
- **Recharts** para gráficos
- **Vercel** + **Neon**

---

## 3. Escalões e divisões

| Escalão | Idade | Divisões |
|---|---|---|
| Infantil | 9–10 | Base, 1ª Divisão |
| Iniciado | 11–12 | Base, 1ª Divisão |
| Juvenil | 13–14 | Base, 1ª Divisão |
| Júnior | 15–16 | Base, 1ª Divisão, **Elite** |
| Sénior | 17+ | Base, 1ª Divisão, **Elite** |

Modelado como dois campos separados: `escalao` (idade) e `divisao` (Base / 1ª Div / Elite). A combinação possível é validada na app (Elite só a partir de Júnior).

---

## 4. Níveis (0–10) com gamificação

- Níveis numerados de **0 a 10**, todos visíveis em qualquer momento.
- Cada nível tem uma lista de **requisitos** (`RequisitoNivel`):
  - **Saltos**, alguns marcados como **obrigatórios**, outros **opcionais** (basta cumprir X dos opcionais)
  - **Série** com uma DD mínima
- Cada requisito vale **XP**. O atleta acumula XP global.
- O nível é atingido quando se cumprem todos os obrigatórios + o mínimo de opcionais (ou a série com DD exigida).
- Os requisitos funcionam como **checklist**: o treinador marca o item como cumprido (com data e quem marcou).
- O atleta pode estar no nível 3 e ter cumprido coisas do 5 ou 7 retroativamente — está tudo visível e contabilizado.
- Indicador visual: barra de progresso de XP, badges por nível conquistado, percentagem de conclusão dos níveis acima.

**Para já, popular com dados aleatórios** (saltos e séries fictícios) — afinar depois.

---

## 5. Grupos de treino dinâmicos

Os grupos **variam por sessão**. Em vez de grupos fixos:

- O treinador, ao criar uma sessão (ou ao abrir o plano do dia), seleciona da lista geral os atletas que vão estar naquele treino.
- Essa seleção pode partir de **presets** (ex: "Juvenis 1ª Div tarde") guardados como conveniência, mas é sempre editável na hora.
- A página de sessão mantém à mão os blocos reutilizáveis: aquecimentos, passagens técnicas, exercícios de prep física — todos numa biblioteca com pesquisa, pinned/favoritos, e a opção de adicionar ao plano com um clique.

---

## 6. Planeamento semanal e mensal

Página dedicada de **planeamento** com três vistas:

### Vista Dia
- Tabs com os dias (segunda a domingo da semana atual)
- Cada dia tem uma ou mais **sessões** (horas diferentes ou grupos diferentes)
- Cada sessão mostra: atletas selecionados, aquecimento, prep física, passagens, tempo de salto previsto

### Vista Semana
- Layout em grelha (7 colunas × horários)
- Drag-and-drop para reordenar sessões
- Botão **"Copiar dia"** → duplica para outro dia
- Botão **"Copiar semana"** → duplica a semana inteira para a próxima (ou qualquer outra)

### Vista Mês
- Calendário mensal com mini-cards por sessão
- Permite arrastar sessões para outras datas
- Botão **"Copiar semana X para semana Y"**

**Templates de sessão**: qualquer sessão pode ser gravada como template e reutilizada. Templates aparecem numa sidebar pesquisável durante o planeamento.

---

## 7. Modelo de dados (Prisma schema)

```prisma
model User {
  id           String   @id @default(cuid())
  email        String   @unique
  name         String
  passwordHash String
  role         Role     @default(TREINADOR)
  createdAt    DateTime @default(now())
  sessoesCriadas Sessao[] @relation("CriadorSessao")
  notas        NotaAtleta[]
  marcacoesReq MarcacaoRequisito[]
}

enum Role { ADMIN TREINADOR_PRINCIPAL TREINADOR AUXILIAR }

model Atleta {
  id             String   @id @default(cuid())
  nome           String
  dataNascimento DateTime
  escalao        Escalao
  divisao        Divisao
  nivelAtualId   String?
  nivelAtual     Nivel?   @relation("NivelAtual", fields: [nivelAtualId], references: [id])
  xpTotal        Int      @default(0)
  treinadorPrincipalId String?
  foto           String?
  dataInicio     DateTime @default(now())
  contactoEnc    String?
  ativo          Boolean  @default(true)
  series         Serie[]
  saltosAprend   SaltoAprendizagem[]
  objetivos      Objetivo[]
  problemas      ProblemaTecnico[]
  notas          NotaAtleta[]
  registos       RegistoSessao[]
  inscricoes     InscricaoCompeticao[]
  marcacoesReq   MarcacaoRequisito[]
}

enum Escalao { INFANTIL INICIADO JUVENIL JUNIOR SENIOR }
enum Divisao { BASE PRIMEIRA_DIVISAO ELITE }

model Nivel {
  id          String @id @default(cuid())
  numero      Int    @unique  // 0..10
  nome        String           // ex: "Nível 3"
  descricao   String?
  cor         String?          // para badge visual
  requisitos  RequisitoNivel[]
  atletasAtual Atleta[] @relation("NivelAtual")
}

model RequisitoNivel {
  id          String @id @default(cuid())
  nivelId     String
  nivel       Nivel  @relation(fields: [nivelId], references: [id], onDelete: Cascade)
  tipo        TipoRequisito
  obrigatorio Boolean @default(false)
  // se tipo=SALTO
  saltoId     String?
  salto       Salto?  @relation(fields: [saltoId], references: [id])
  // se tipo=SERIE_DD
  ddMinima    Float?
  numSaltosSerie Int?
  // se tipo=OPCIONAL_GRUPO -> ver grupoOpcionais
  grupoOpcionalId String?
  grupoOpcional   GrupoOpcionais? @relation(fields: [grupoOpcionalId], references: [id])
  descricao   String
  xp          Int    @default(10)
  marcacoes   MarcacaoRequisito[]
}

enum TipoRequisito { SALTO SERIE_DD CUMPRIR_N_DE_LISTA }

// Para "fazer X saltos desta lista de opcionais"
model GrupoOpcionais {
  id          String @id @default(cuid())
  descricao   String  // "Fazer 3 destes 5 saltos"
  minimo      Int     // quantos cumprir
  requisitos  RequisitoNivel[]
}

model MarcacaoRequisito {
  id            String @id @default(cuid())
  atletaId      String
  atleta        Atleta @relation(fields: [atletaId], references: [id])
  requisitoId   String
  requisito     RequisitoNivel @relation(fields: [requisitoId], references: [id])
  cumpridoEm    DateTime @default(now())
  marcadoPorId  String
  marcadoPor    User   @relation(fields: [marcadoPorId], references: [id])
  notas         String?
  @@unique([atletaId, requisitoId])
}

model Salto {
  id          String @id @default(cuid())
  codigoFIG   String @unique
  nome        String
  grupo       String
  dd          Float
  categoria   String
  preRequisitos Salto[] @relation("PreRequisitos")
  requeridoPor  Salto[] @relation("PreRequisitos")
  saltosSerie   SaltoSerie[]
  aprendizagens SaltoAprendizagem[]
  requisitos    RequisitoNivel[]
}

model Serie {
  id        String @id @default(cuid())
  nome      String
  tipo      SerieTipo
  saltos    SaltoSerie[]
  ddTotal   Float
  atletaId  String?
  atleta    Atleta? @relation(fields: [atletaId], references: [id])
  escalaoObrigatorio Escalao?
  divisaoObrigatoria Divisao?
  notas     String?
}

enum SerieTipo { OBRIGATORIA VOLUNTARIA TREINO COMPETICAO }

model SaltoSerie {
  id      String @id @default(cuid())
  serieId String
  serie   Serie  @relation(fields: [serieId], references: [id], onDelete: Cascade)
  saltoId String
  salto   Salto  @relation(fields: [saltoId], references: [id])
  ordem   Int
}

model SaltoAprendizagem {
  id          String @id @default(cuid())
  atletaId    String
  atleta      Atleta @relation(fields: [atletaId], references: [id])
  saltoId     String
  salto       Salto  @relation(fields: [saltoId], references: [id])
  estado      EstadoSalto
  dataInicio  DateTime @default(now())
  dataDominio DateTime?
  notas       String?
}

enum EstadoSalto { A_INICIAR EM_CONSOLIDACAO PRONTO REVISITAR }

model Objetivo {
  id        String @id @default(cuid())
  atletaId  String
  atleta    Atleta @relation(fields: [atletaId], references: [id])
  epoca     String
  descricao String
  prazo     DateTime?
  cumprido  Boolean @default(false)
}

model ProblemaTecnico {
  id           String @id @default(cuid())
  atletaId     String
  atleta       Atleta @relation(fields: [atletaId], references: [id])
  descricao    String
  prioridade   Int    @default(2)
  resolvido    Boolean @default(false)
  dataAbertura DateTime @default(now())
  dataResolucao DateTime?
}

model NotaAtleta {
  id       String @id @default(cuid())
  atletaId String
  atleta   Atleta @relation(fields: [atletaId], references: [id])
  autorId  String
  autor    User   @relation(fields: [autorId], references: [id])
  texto    String
  criadaEm DateTime @default(now())
}

// Blocos reutilizáveis para sessões
model BlocoTreino {
  id        String @id @default(cuid())
  tipo      TipoBloco
  titulo    String
  descricao String
  duracaoMin Int?
  favorito  Boolean @default(false)
  tags      String? // CSV de tags
}

enum TipoBloco { AQUECIMENTO PREP_FISICA PASSAGEM_TECNICA EXERCICIO_TRAMPOLIM ALONGAMENTO }

model SessaoTemplate {
  id            String @id @default(cuid())
  nome          String
  descricao     String?
  blocosJson    Json    // estrutura completa de blocos reutilizáveis
  criadoEm      DateTime @default(now())
}

model Sessao {
  id            String   @id @default(cuid())
  data          DateTime
  horaInicio    String?  // "18:30"
  duracaoMin    Int?
  criadorId     String
  criador       User     @relation("CriadorSessao", fields: [criadorId], references: [id])
  nomeSessao    String?  // ex: "Juvenis 1ª Div tarde"
  atletasIds    Json     // array de ids dos atletas selecionados para esta sessão
  blocos        Json     // [{tipo, titulo, descricao, duracaoMin, ordem}]
  tempoSaltoPlan Int?
  notas         String?
  realizada     Boolean  @default(false)
  registos      RegistoSessao[]
}

model RegistoSessao {
  id          String @id @default(cuid())
  sessaoId    String
  sessao      Sessao @relation(fields: [sessaoId], references: [id], onDelete: Cascade)
  atletaId    String
  atleta      Atleta @relation(fields: [atletaId], references: [id])
  presenca    Presenca @default(PRESENTE)
  justificacao String?
  tempoTreino Int?
  tempoSalto  Int?
  passagens   Json?    // [{serieId, vezes, ddTotal, tofMedio, notas}]
  cargas      Json?    // [{exercicio, peso, reps, series}]
  observacoes String?
  @@unique([sessaoId, atletaId])
}

enum Presenca { PRESENTE FALTA_JUSTIFICADA FALTA ATRASO }

model Competicao {
  id          String @id @default(cuid())
  nome        String
  local       String
  dataInicio  DateTime
  dataFim     DateTime?
  escalaoAlvo Escalao?
  divisaoAlvo Divisao?
  inscricoes  InscricaoCompeticao[]
}

model InscricaoCompeticao {
  id             String @id @default(cuid())
  competicaoId   String
  competicao     Competicao @relation(fields: [competicaoId], references: [id])
  atletaId       String
  atleta         Atleta @relation(fields: [atletaId], references: [id])
  resultadoDD    Float?
  resultadoExec  Float?
  resultadoTOF   Float?
  resultadoTotal Float?
  classificacao  Int?
  notas          String?
}
```

---

## 8. Tema visual Sporting

```ts
// tailwind.config.ts
theme: {
  extend: {
    colors: {
      sporting: {
        green: '#006633',       // verde principal (ajustar à guideline oficial)
        'green-dark': '#004d26',
        'green-light': '#0a8048',
        gold: '#D4AF37',
        white: '#FFFFFF',
        cream: '#FAF8F3',
      },
    },
    fontFamily: {
      display: ['Inter', 'system-ui', 'sans-serif'],
    },
  },
}
```

- Header verde Sporting com logo do clube (placeholder até forneceres o SVG oficial)
- Acentos dourados em botões primários e badges de nível
- Fundo claro creme, cards brancos com sombra suave
- Badges de nível com gradiente verde→dourado conforme sobem
- Dark mode opcional com verde profundo

> Nota: o logótipo oficial do Sporting CP é propriedade do clube. A app deve usar o logótipo oficial fornecido por ti, com autorização do clube. Para já fica um placeholder simples (texto "SCP Trampolim" sobre fundo verde).

---

## 9. Módulos e ordem de implementação

### Fase 1 — Fundação
1. Setup Next.js 15 + TypeScript + Tailwind (tema Sporting) + shadcn/ui + Prisma (SQLite) + Auth.js
2. Schema Prisma completo + migração inicial
3. Seed: 2 utilizadores, níveis 0–10 com requisitos aleatórios (saltos e séries placeholder), 30 saltos exemplo, blocos de treino base (5 aquecimentos, 5 prep física, 5 passagens técnicas)
4. Login + layout base (sidebar, header, tema)

### Fase 2 — Catálogos
5. Biblioteca de saltos (CRUD + pesquisa)
6. Construtor de séries com cálculo de DD
7. Níveis e requisitos (CRUD)
8. Biblioteca de blocos de treino (aquecimentos, prep física, passagens) com favoritos e tags

### Fase 3 — Atletas
9. CRUD de atletas (escalão, divisão, validação de combinações Elite)
10. Ficha do atleta com tabs:
    - **Resumo**: idade, escalão, divisão, nível atual, XP, treinador, foto
    - **Níveis**: todos os 11 níveis visíveis com checklist de requisitos; tick cada item com data e treinador; barra de XP; badges conquistados
    - **Séries**: obrigatórias do escalão/divisão + pessoais
    - **Aprendizagem**: saltos em curso por estado
    - **Objetivos da época**
    - **Problemas técnicos**
    - **Notas** (histórico)
    - **Estatísticas**: presenças, tempo de voo, evolução

### Fase 4 — Planeamento
11. Página de planeamento com vistas **Dia / Semana / Mês**
12. Criar sessão: nome, hora, duração, **seleção de atletas** a partir da lista geral (com filtros por escalão/divisão e presets)
13. Construir conteúdo da sessão arrastando **blocos** da biblioteca (aquecimentos, prep física, passagens) — sidebar pesquisável sempre visível
14. **Copiar dia** / **Copiar semana** / arrastar sessões entre dias
15. Guardar sessão como **template**; aplicar template a um dia

### Fase 5 — Sessão ao vivo (tablet)
16. Modo sessão: lista de atletas selecionados em cards grandes
17. Toque para presença; botões + para passagens; input rápido de TOF; cronómetro de tempo de salto; notas curtas
18. Funcionar **offline**, sincronizar em background

### Fase 6 — Progressão e estatísticas
19. Avanço automático de nível quando checklist completa; notificação ao treinador
20. Dashboard: próximas sessões, atletas com 3+ faltas, objetivos parados, atletas perto de subir de nível
21. Estatísticas por atleta (TOF, DD, presenças, tempo de salto) com Recharts
22. Comparações entre atletas e entre divisões

### Fase 7 — Competições
23. CRUD de competições + inscrições + resultados
24. Calendário global (treinos + competições + estágios + avaliações)
25. Exportação para Excel/PDF

### Fase 8 — Polimento
26. Trilho de auditoria (quem mudou o quê)
27. Notificações in-app
28. Backup automático
29. Página de importação de dados antigos (Excel) — **depois desta fase**
30. Documentação de utilizador

---

## 10. Decisões de UX

- **Tablet em primeiro lugar** no modo sessão (alvos grandes, gestos)
- **Registo rápido**: nunca mais de 5s por atleta numa interação
- **Offline-first** na sessão ao vivo
- **Atalhos de teclado** no computador (criar atleta, abrir ficha, copiar semana)
- **Mobile** condensado para consulta
- **Gamificação subtil**: barras de XP suaves, badges discretos, nada infantilizado

---

## 11. Primeira mensagem para o Claude Code

> Lê o ficheiro `app-trampolim-plano.md` na raiz do projeto. Vamos construir esta app por fases. Começa pela **Fase 1**: inicializa o projeto Next.js 15 com TypeScript, Tailwind (com o tema Sporting definido no documento), shadcn/ui, Prisma com SQLite, Auth.js. Cria o schema Prisma completo conforme o documento, faz a migração inicial, e cria um script de seed com: 2 utilizadores (1 admin, 1 treinador), níveis 0–10 cada um com 3–6 requisitos aleatórios (saltos placeholder e/ou séries de DD), 30 saltos exemplo do código FIG, e 15 blocos de treino (aquecimentos, prep física, passagens técnicas). Para o logótipo usa um placeholder textual "SCP Trampolim" sobre fundo verde Sporting. Confirma cada passo antes de avançar. **Não passes à Fase 2 sem eu pedir.**

---

## 12. O que precisas de preparar

- [ ] Logótipo oficial do Sporting CP em SVG (autorizado pelo clube)
- [ ] Cor verde Sporting exata segundo a brand guide do clube (substituir #006633 se necessário)
- [ ] Lista real de saltos do código FIG que treinam (mais tarde, para substituir os placeholders)
- [ ] Lista real de requisitos de cada nível 0–10 (mais tarde)
- [ ] Lista de competições da época para popular o calendário
