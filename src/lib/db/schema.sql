-- ==============================================================================
-- Schema do Banco de Dados: AprendeJunto (PostgreSQL / Supabase)
-- Data: 2026-11-29
-- ==============================================================================

-- 1. Tabela de Pais / Responsáveis
CREATE TABLE IF NOT EXISTS pais (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nome VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    telefone_whatsapp VARCHAR(30) NOT NULL,
    status_assinatura VARCHAR(20) DEFAULT 'FREE' CHECK (status_assinatura IN ('FREE', 'PRO')),
    criado_em TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 2. Tabela de Alunos / Filhos
CREATE TABLE IF NOT EXISTS filhos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pai_id UUID REFERENCES pais(id) ON DELETE CASCADE,
    nome VARCHAR(255) NOT NULL,
    idade INTEGER NOT NULL,
    serie VARCHAR(100) NOT NULL, -- Ex: '1ª Série do Ensino Médio'
    escola VARCHAR(255) DEFAULT 'Colégio Militar Tiradentes',
    sistema_ensino VARCHAR(100) DEFAULT 'SAS Educação',
    codigo_pareamento VARCHAR(6) UNIQUE,
    pareado_em TIMESTAMP WITH TIME ZONE,
    pontos_xp INTEGER DEFAULT 0,
    criado_em TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 3. Raio-X Inicial do Aluno
CREATE TABLE IF NOT EXISTS raio_x_perfis (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    filho_id UUID REFERENCES filhos(id) ON DELETE CASCADE UNIQUE,
    materias_favoritas JSONB DEFAULT '[]'::jsonb, -- Ex: ['Ciências', 'História']
    materias_dificuldade JSONB DEFAULT '[]'::jsonb, -- Ex: ['Matemática', 'Física']
    horario_estudo TIME DEFAULT '15:30:00',
    meta_minutos_diaria INTEGER DEFAULT 30,
    atualizado_em TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 4. Cronograma Escolar e Unidades Didáticas (UDs)
CREATE TABLE IF NOT EXISTS cronogramas_escolares (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    filho_id UUID REFERENCES filhos(id) ON DELETE CASCADE,
    titulo VARCHAR(255) NOT NULL, -- Ex: 'UD_PR2S_Mat1_1aSerie'
    disciplina VARCHAR(100) NOT NULL, -- Ex: 'Matemática 1'
    professor VARCHAR(100), -- Ex: 'Matheus'
    data_prova DATE, -- Ex: '2026-12-03'
    capitulos_json JSONB NOT NULL, -- Detalhamento dos capítulos, páginas e PDFs
    criado_em TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 5. Sessões de Estudo e Missões Guiadas
CREATE TABLE IF NOT EXISTS sessoes_estudo (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    filho_id UUID REFERENCES filhos(id) ON DELETE CASCADE,
    cronograma_id UUID REFERENCES cronogramas_escolares(id) ON DELETE SET NULL,
    disciplina VARCHAR(100) NOT NULL,
    capitulo VARCHAR(255),
    etapa_atual VARCHAR(30) DEFAULT 'WARMUP' CHECK (etapa_atual IN ('WARMUP', 'PRACTICE', 'QUIZ', 'COMPLETED')),
    tempo_foco_segundos INTEGER DEFAULT 0,
    quiz_nota_acertos INTEGER DEFAULT 0,
    quiz_total_perguntas INTEGER DEFAULT 3,
    status VARCHAR(20) DEFAULT 'EM_ANDAMENTO' CHECK (status IN ('EM_ANDAMENTO', 'CONCLUIDA', 'CANCELADA')),
    data_sessao DATE DEFAULT CURRENT_DATE,
    criado_em TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 6. Histórico de Dúvidas / Fotos da Apostila
CREATE TABLE IF NOT EXISTS duvidas_exercicios (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sessao_id UUID REFERENCES sessoes_estudo(id) ON DELETE CASCADE,
    filho_id UUID REFERENCES filhos(id) ON DELETE CASCADE,
    enunciado_extraido TEXT,
    imagem_url TEXT,
    dicas_socraticas_json JSONB DEFAULT '[]'::jsonb,
    resolvido BOOLEAN DEFAULT FALSE,
    criado_em TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 7. Pacto Familiar com Recompensas Reais
CREATE TABLE IF NOT EXISTS pactos_familiares (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    filho_id UUID REFERENCES filhos(id) ON DELETE CASCADE,
    pai_id UUID REFERENCES pais(id) ON DELETE CASCADE,
    meta_missoes_semana INTEGER DEFAULT 5,
    missoes_concluidas INTEGER DEFAULT 0,
    recompensa_combinada TEXT NOT NULL, -- Ex: 'Rodízio de pizza no sábado + 2h de videogame'
    status_semana VARCHAR(20) DEFAULT 'EM_ANDAMENTO' CHECK (status_semana IN ('EM_ANDAMENTO', 'HOMOLOGADO', 'EXPIRADO')),
    semana_inicio DATE NOT NULL,
    semana_fim DATE NOT NULL,
    criado_em TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 8. Log de Notificações enviadas aos Pais (WhatsApp)
CREATE TABLE IF NOT EXISTS logs_whatsapp_pais (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pai_id UUID REFERENCES pais(id) ON DELETE CASCADE,
    tipo VARCHAR(50) NOT NULL, -- 'RESUMO_DIARIO', 'ALERTA_ATRASO', 'PACTO_LIBERADO'
    mensagem TEXT NOT NULL,
    telefone_destino VARCHAR(30) NOT NULL,
    enviado_com_sucesso BOOLEAN DEFAULT TRUE,
    enviado_em TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Índices de Performance
CREATE INDEX IF NOT EXISTS idx_filhos_pai_id ON filhos(pai_id);
CREATE INDEX IF NOT EXISTS idx_cronogramas_filho_id ON cronogramas_escolares(filho_id);
CREATE INDEX IF NOT EXISTS idx_sessoes_filho_data ON sessoes_estudo(filho_id, data_sessao);
CREATE INDEX IF NOT EXISTS idx_filhos_codigo_pareamento ON filhos(codigo_pareamento);
