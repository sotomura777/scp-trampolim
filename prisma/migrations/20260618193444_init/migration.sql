-- CreateEnum
CREATE TYPE "Role" AS ENUM ('ADMIN', 'TREINADOR_PRINCIPAL', 'TREINADOR', 'AUXILIAR');

-- CreateEnum
CREATE TYPE "Escalao" AS ENUM ('INFANTIL', 'INICIADO', 'JUVENIL', 'JUNIOR', 'SENIOR');

-- CreateEnum
CREATE TYPE "Divisao" AS ENUM ('BASE', 'PRIMEIRA_DIVISAO', 'ELITE');

-- CreateEnum
CREATE TYPE "TipoRequisito" AS ENUM ('SALTO', 'SERIE_DD', 'CUMPRIR_N_DE_LISTA');

-- CreateEnum
CREATE TYPE "SerieTipo" AS ENUM ('OBRIGATORIA', 'VOLUNTARIA', 'TREINO', 'COMPETICAO');

-- CreateEnum
CREATE TYPE "EstadoSalto" AS ENUM ('A_INICIAR', 'EM_CONSOLIDACAO', 'PRONTO', 'REVISITAR');

-- CreateEnum
CREATE TYPE "TipoBloco" AS ENUM ('AQUECIMENTO', 'PREP_FISICA', 'PASSAGEM_TECNICA', 'EXERCICIO_TRAMPOLIM', 'ALONGAMENTO');

-- CreateEnum
CREATE TYPE "Presenca" AS ENUM ('PRESENTE', 'FALTA_JUSTIFICADA', 'FALTA', 'ATRASO');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "role" "Role" NOT NULL DEFAULT 'TREINADOR',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Atleta" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "dataNascimento" TIMESTAMP(3) NOT NULL,
    "escalao" "Escalao" NOT NULL,
    "divisao" "Divisao" NOT NULL,
    "nivelAtualId" TEXT,
    "xpTotal" INTEGER NOT NULL DEFAULT 0,
    "treinadorPrincipalId" TEXT,
    "foto" TEXT,
    "dataInicio" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "contactoEnc" TEXT,
    "ativo" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Atleta_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Nivel" (
    "id" TEXT NOT NULL,
    "numero" INTEGER NOT NULL,
    "nome" TEXT NOT NULL,
    "descricao" TEXT,
    "cor" TEXT,

    CONSTRAINT "Nivel_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RequisitoNivel" (
    "id" TEXT NOT NULL,
    "nivelId" TEXT NOT NULL,
    "tipo" "TipoRequisito" NOT NULL,
    "obrigatorio" BOOLEAN NOT NULL DEFAULT false,
    "saltoId" TEXT,
    "ddMinima" DOUBLE PRECISION,
    "numSaltosSerie" INTEGER,
    "grupoOpcionalId" TEXT,
    "descricao" TEXT NOT NULL,
    "xp" INTEGER NOT NULL DEFAULT 10,

    CONSTRAINT "RequisitoNivel_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GrupoOpcionais" (
    "id" TEXT NOT NULL,
    "descricao" TEXT NOT NULL,
    "minimo" INTEGER NOT NULL,

    CONSTRAINT "GrupoOpcionais_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MarcacaoRequisito" (
    "id" TEXT NOT NULL,
    "atletaId" TEXT NOT NULL,
    "requisitoId" TEXT NOT NULL,
    "cumpridoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "marcadoPorId" TEXT NOT NULL,
    "notas" TEXT,

    CONSTRAINT "MarcacaoRequisito_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Salto" (
    "id" TEXT NOT NULL,
    "codigoFIG" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "grupo" TEXT NOT NULL,
    "dd" DOUBLE PRECISION NOT NULL,
    "categoria" TEXT NOT NULL,

    CONSTRAINT "Salto_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Serie" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "tipo" "SerieTipo" NOT NULL,
    "ddTotal" DOUBLE PRECISION NOT NULL,
    "atletaId" TEXT,
    "escalaoObrigatorio" "Escalao",
    "divisaoObrigatoria" "Divisao",
    "notas" TEXT,

    CONSTRAINT "Serie_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SaltoSerie" (
    "id" TEXT NOT NULL,
    "serieId" TEXT NOT NULL,
    "saltoId" TEXT NOT NULL,
    "ordem" INTEGER NOT NULL,

    CONSTRAINT "SaltoSerie_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SaltoAprendizagem" (
    "id" TEXT NOT NULL,
    "atletaId" TEXT NOT NULL,
    "saltoId" TEXT NOT NULL,
    "estado" "EstadoSalto" NOT NULL,
    "dataInicio" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dataDominio" TIMESTAMP(3),
    "notas" TEXT,

    CONSTRAINT "SaltoAprendizagem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Objetivo" (
    "id" TEXT NOT NULL,
    "atletaId" TEXT NOT NULL,
    "epoca" TEXT NOT NULL,
    "descricao" TEXT NOT NULL,
    "prazo" TIMESTAMP(3),
    "cumprido" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "Objetivo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProblemaTecnico" (
    "id" TEXT NOT NULL,
    "atletaId" TEXT NOT NULL,
    "descricao" TEXT NOT NULL,
    "prioridade" INTEGER NOT NULL DEFAULT 2,
    "resolvido" BOOLEAN NOT NULL DEFAULT false,
    "dataAbertura" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dataResolucao" TIMESTAMP(3),

    CONSTRAINT "ProblemaTecnico_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NotaAtleta" (
    "id" TEXT NOT NULL,
    "atletaId" TEXT NOT NULL,
    "autorId" TEXT NOT NULL,
    "texto" TEXT NOT NULL,
    "criadaEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "NotaAtleta_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BlocoTreino" (
    "id" TEXT NOT NULL,
    "tipo" "TipoBloco" NOT NULL,
    "titulo" TEXT NOT NULL,
    "descricao" TEXT NOT NULL,
    "duracaoMin" INTEGER,
    "favorito" BOOLEAN NOT NULL DEFAULT false,
    "tags" TEXT,

    CONSTRAINT "BlocoTreino_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SessaoTemplate" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "descricao" TEXT,
    "blocosJson" JSONB NOT NULL,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SessaoTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Sessao" (
    "id" TEXT NOT NULL,
    "data" TIMESTAMP(3) NOT NULL,
    "horaInicio" TEXT,
    "duracaoMin" INTEGER,
    "criadorId" TEXT NOT NULL,
    "nomeSessao" TEXT,
    "atletasIds" JSONB NOT NULL,
    "blocos" JSONB NOT NULL,
    "tempoSaltoPlan" INTEGER,
    "notas" TEXT,
    "realizada" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "Sessao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RegistoSessao" (
    "id" TEXT NOT NULL,
    "sessaoId" TEXT NOT NULL,
    "atletaId" TEXT NOT NULL,
    "presenca" "Presenca" NOT NULL DEFAULT 'PRESENTE',
    "justificacao" TEXT,
    "tempoTreino" INTEGER,
    "tempoSalto" INTEGER,
    "passagens" JSONB,
    "cargas" JSONB,
    "observacoes" TEXT,

    CONSTRAINT "RegistoSessao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Competicao" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "local" TEXT NOT NULL,
    "dataInicio" TIMESTAMP(3) NOT NULL,
    "dataFim" TIMESTAMP(3),
    "escalaoAlvo" "Escalao",
    "divisaoAlvo" "Divisao",

    CONSTRAINT "Competicao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InscricaoCompeticao" (
    "id" TEXT NOT NULL,
    "competicaoId" TEXT NOT NULL,
    "atletaId" TEXT NOT NULL,
    "resultadoDD" DOUBLE PRECISION,
    "resultadoExec" DOUBLE PRECISION,
    "resultadoTOF" DOUBLE PRECISION,
    "resultadoTotal" DOUBLE PRECISION,
    "classificacao" INTEGER,
    "notas" TEXT,

    CONSTRAINT "InscricaoCompeticao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "_PreRequisitos" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,

    CONSTRAINT "_PreRequisitos_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Nivel_numero_key" ON "Nivel"("numero");

-- CreateIndex
CREATE UNIQUE INDEX "MarcacaoRequisito_atletaId_requisitoId_key" ON "MarcacaoRequisito"("atletaId", "requisitoId");

-- CreateIndex
CREATE UNIQUE INDEX "Salto_codigoFIG_key" ON "Salto"("codigoFIG");

-- CreateIndex
CREATE UNIQUE INDEX "RegistoSessao_sessaoId_atletaId_key" ON "RegistoSessao"("sessaoId", "atletaId");

-- CreateIndex
CREATE INDEX "_PreRequisitos_B_index" ON "_PreRequisitos"("B");

-- AddForeignKey
ALTER TABLE "Atleta" ADD CONSTRAINT "Atleta_nivelAtualId_fkey" FOREIGN KEY ("nivelAtualId") REFERENCES "Nivel"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RequisitoNivel" ADD CONSTRAINT "RequisitoNivel_nivelId_fkey" FOREIGN KEY ("nivelId") REFERENCES "Nivel"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RequisitoNivel" ADD CONSTRAINT "RequisitoNivel_saltoId_fkey" FOREIGN KEY ("saltoId") REFERENCES "Salto"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RequisitoNivel" ADD CONSTRAINT "RequisitoNivel_grupoOpcionalId_fkey" FOREIGN KEY ("grupoOpcionalId") REFERENCES "GrupoOpcionais"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MarcacaoRequisito" ADD CONSTRAINT "MarcacaoRequisito_atletaId_fkey" FOREIGN KEY ("atletaId") REFERENCES "Atleta"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MarcacaoRequisito" ADD CONSTRAINT "MarcacaoRequisito_requisitoId_fkey" FOREIGN KEY ("requisitoId") REFERENCES "RequisitoNivel"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MarcacaoRequisito" ADD CONSTRAINT "MarcacaoRequisito_marcadoPorId_fkey" FOREIGN KEY ("marcadoPorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Serie" ADD CONSTRAINT "Serie_atletaId_fkey" FOREIGN KEY ("atletaId") REFERENCES "Atleta"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SaltoSerie" ADD CONSTRAINT "SaltoSerie_serieId_fkey" FOREIGN KEY ("serieId") REFERENCES "Serie"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SaltoSerie" ADD CONSTRAINT "SaltoSerie_saltoId_fkey" FOREIGN KEY ("saltoId") REFERENCES "Salto"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SaltoAprendizagem" ADD CONSTRAINT "SaltoAprendizagem_atletaId_fkey" FOREIGN KEY ("atletaId") REFERENCES "Atleta"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SaltoAprendizagem" ADD CONSTRAINT "SaltoAprendizagem_saltoId_fkey" FOREIGN KEY ("saltoId") REFERENCES "Salto"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Objetivo" ADD CONSTRAINT "Objetivo_atletaId_fkey" FOREIGN KEY ("atletaId") REFERENCES "Atleta"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProblemaTecnico" ADD CONSTRAINT "ProblemaTecnico_atletaId_fkey" FOREIGN KEY ("atletaId") REFERENCES "Atleta"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NotaAtleta" ADD CONSTRAINT "NotaAtleta_atletaId_fkey" FOREIGN KEY ("atletaId") REFERENCES "Atleta"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NotaAtleta" ADD CONSTRAINT "NotaAtleta_autorId_fkey" FOREIGN KEY ("autorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Sessao" ADD CONSTRAINT "Sessao_criadorId_fkey" FOREIGN KEY ("criadorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RegistoSessao" ADD CONSTRAINT "RegistoSessao_sessaoId_fkey" FOREIGN KEY ("sessaoId") REFERENCES "Sessao"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RegistoSessao" ADD CONSTRAINT "RegistoSessao_atletaId_fkey" FOREIGN KEY ("atletaId") REFERENCES "Atleta"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InscricaoCompeticao" ADD CONSTRAINT "InscricaoCompeticao_competicaoId_fkey" FOREIGN KEY ("competicaoId") REFERENCES "Competicao"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InscricaoCompeticao" ADD CONSTRAINT "InscricaoCompeticao_atletaId_fkey" FOREIGN KEY ("atletaId") REFERENCES "Atleta"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_PreRequisitos" ADD CONSTRAINT "_PreRequisitos_A_fkey" FOREIGN KEY ("A") REFERENCES "Salto"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_PreRequisitos" ADD CONSTRAINT "_PreRequisitos_B_fkey" FOREIGN KEY ("B") REFERENCES "Salto"("id") ON DELETE CASCADE ON UPDATE CASCADE;
