# Privacidade e Acesso Seguro — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fechar o banco e a IA do AprendeJunto para que cada família veja só os próprios dados, com login Google para os pais e acesso restrito por pareamento para o aparelho do filho, antes de qualquer família real entrar.

**Architecture:** Segurança no Postgres (RLS, grants por coluna, funções `SECURITY DEFINER` para pareamento, progresso e cota), migrations versionadas em `supabase/migrations/`. A Edge Function `gemini-tutor` passa a exigir sessão, monta o prompt no servidor e conta a cota. O front continua estático (HTML + módulos JS) e usa `supabase-js` em vez de `fetch` com a chave anon.

**Tech Stack:** Supabase (Postgres 17, Auth com Google e anônimo, Edge Functions Deno), `@supabase/supabase-js` fixado via CDN, HTML estático na Vercel, `node:test` para lógica pura, Playwright (já instalado) para fluxos de tela com rede simulada.

**Spec:** `docs/superpowers/specs/2026-11-30-privacidade-auth-design.md` (aprovado em 2026-12-01). Visão de produto: `2026-11-29-aprendejunto-design.md`. Este plano substitui `2026-11-29-aprendejunto-mvp.md` no escopo de auth e banco.

## Global Constraints
- Projeto Supabase `aprendejunto`, ref `ojsgieozqwtsaygwmndr`, região sa-east-1. Site publicado em `https://thiagogomesdf09githubio.vercel.app`.
- Login dos pais: **somente Google** no teste. Sem login por e-mail, sem Resend neste escopo.
- Código de pareamento: 6 dígitos, validade **15 minutos**, uso único. Mensagem de erro idêntica para código errado, expirado ou usado.
- Confirmação recente para abrir a área dos pais: **10 minutos** (valor do construtor, pode ajustar com justificativa).
- Plano gratuito: **3 ajudas de IA por dia por aluno**, contadas no servidor; o teto do PRO é 200/dia (valor definido aqui como teto anti-abuso; o produto o chama de ilimitado).
- Um único responsável por família (`familias.owner_id` único). Nenhuma foto de exercício é persistida.
- A chave anon do Supabase pode ficar no HTML; a segurança está nas políticas. Segredos (Gemini, service role) só no servidor, nunca no repositório, nunca no navegador.
- Mensagens de interface em português do Brasil, tom acolhedor, nunca punitivo.
- Todo commit termina com as linhas de atribuição `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>` e `Claude-Session: https://claude.ai/code/session_01Mx8TPcozy3G5NuyfcFBWaW`.

## Preparação
- Branch de trabalho: `feat/privacidade-auth`, criada a partir de `docs/privacidade-auth-design` (spec e plano viajam juntos). Nunca commitar na `main`: ela publica direto em produção.
- **Passos do Thiago, antes da Task 2:** (a) em Supabase → Authentication → Sign In / Providers, ligar **Anonymous sign-ins**; (b) confirmar que o provedor Google está ativo e que **Site URL** e **Redirect URLs** apontam para o endereço do site (o login do Google não pôde ser verificado de fora); (c) confirmar que o segredo `GEMINI_API_KEY` existe em Edge Functions → Secrets.
- Aviso: aplicar a Task 1 no projeto real fecha o banco para o site atual, que só volta a funcionar com a Task 7. Aceito porque ainda não há família real; o Thiago deve evitar usar o site nesse intervalo.
- **Como rodar os testes de banco:** cada `supabase/tests/NN_*.sql` é um script único `begin; … rollback;` que cria usuários de teste em `auth.users`, personifica com `set local role authenticated|anon; select set_config('request.jwt.claims', '{"sub":"<uuid>","role":"authenticated","is_anonymous":false}', true);`, usa `raise exception` em qualquer asserção que falhe e termina com `select 'PASS'`. Execução: ferramenta `execute_sql` do Supabase MCP com o conteúdo do arquivo. Resultado esperado: uma linha `PASS`. O shell desta sessão não alcança `*.supabase.co`, então testes HTTP reais ficam na Task 8.

## Review Focus
1. Pai logado abre a área dos pais num aparelho que o filho usa, depois de a confirmação ter vencido: deve pedir novo login com Google (Task 5 e 7).
2. Criança digita o código com espaço ou hífen (`123 456`, `123-456`): deve ser aceito (Task 2 e 5).
3. Aparelho revogado, ou família apagada, com o app do filho aberto: deve voltar para a tela de pareamento com mensagem acolhedora, sem laço de erros (Task 2 e 7).
4. Foto enorme ou de tipo não suportado: recusa amigável antes de chamar o Gemini, sem gastar cota (Task 4).
5. Cota perto da meia-noite: o dia vira à meia-noite de Brasília, não à de UTC (Task 3).

---

### Task 1: Fundação do banco — RLS, dados de teste, exclusão de conta

**Files:**
- Create: `supabase/migrations/20261201000100_fundacao_rls.sql`
- Create: `supabase/tests/01_fundacao_rls.sql`
- Delete: `src/lib/db/schema.sql`, `src/lib/ai/` (esqueleto não usado pelo app); marcar `docs/superpowers/plans/2026-11-29-aprendejunto-mvp.md` com um aviso "Obsoleto, substituído por 2026-12-01-privacidade-auth.md".

**Interfaces:**
- Produces (SQL): `public.eh_responsavel() returns boolean` (usuário logado e não anônimo); `public.eh_responsavel_do_aluno(p_aluno uuid) returns boolean`; `public.aluno_do_aparelho() returns uuid` (aluno vinculado ao `auth.uid()` em `dispositivos_aluno` com `revogado_em is null`, ou null; a tabela nasce na Task 2, então aqui a função devolve null e a Task 2 a substitui); `public.apagar_minha_conta() returns void`.
- `familias` ganha `owner_id uuid not null default auth.uid() unique references auth.users(id) on delete cascade`, `consentimento_em timestamptz not null`, `consentimento_versao text not null`. `alunos.codigo_pareamento` é removida. Os FKs `alunos.familia_id` e `reportes_conteudo.aluno_id` passam a `on delete cascade`.

- [ ] **Step 1: Escrever `01_fundacao_rls.sql` (falha antes da migration).** Casos nomeados por `raise notice` e asserções:
  - `anon_nao_le_nem_escreve`: como `anon`, `select count(*) from familias/alunos/reportes_conteudo` = 0 (ou erro `42501`) e `insert` falha.
  - `responsaveis_isolados`: A e B criam família+aluno; A não enxerga nem altera nada de B (0 linhas afetadas), e vice-versa.
  - `plano_so_pelo_servidor`: A faz `update familias set status_assinatura='PRO'` e recebe `42501`; `update familias set nome_responsavel='X'` funciona.
  - `consentimento_obrigatorio`: inserir família sem `consentimento_em` falha.
  - `insert_nao_burla_plano_nem_dono`: inserir família com `status_assinatura='PRO'` falha; inserir com `owner_id` de outro usuário falha; inserir como usuário anônimo (aparelho) falha.
  - `apagar_conta_remove_tudo`: após `apagar_minha_conta()` de A, `familias`, `alunos`, `reportes_conteudo` de A e a linha em `auth.users` somem; os de B permanecem.
- [ ] **Step 2: Rodar o teste e confirmar que falha** (colunas e funções ainda não existem).
- [ ] **Step 3: Escrever a migration.** Nesta ordem: apagar os 5 cadastros de teste (aprovado pelo Thiago), remover as 8 políticas abertas pelo nome, `revoke all` de `anon` nas três tabelas, adicionar as colunas e os `on delete cascade`, criar as funções acima, criar políticas (responsável: CRUD só da própria família e dos alunos dela, com `with check (owner_id = auth.uid() and status_assinatura = 'FREE' and eh_responsavel())` no insert de `familias`; `reportes_conteudo`: responsável lê os dos próprios alunos, insere quem for responsável do aluno ou `aluno_do_aparelho()`), e **grants por coluna**: `revoke update on familias from authenticated; grant update (nome_responsavel, whatsapp_responsavel) on familias to authenticated;`. Em `alunos`, o responsável pode atualizar `nome, idade, serie_codigo, serie_nome, escola, material_didatico, horario_estudo, materias_ativas, materias_personalizadas, meta_pacto, premio_pacto, cronograma_agenda, boletim_notas`; as colunas de progresso (`pontos_xp, missoes_concluidas, progresso_trilha, ultimo_alerta_pai, ultimo_relatorio`) só mudam pela função da Task 2. Aplicar com a ferramenta `apply_migration`, com o mesmo nome do arquivo.
- [ ] **Step 4: Rodar o teste e confirmar `PASS`.** Rodar `get_advisors` (tipo `security`) e confirmar zero pendências.
- [ ] **Step 5: Remover os arquivos obsoletos e commitar** (`feat(db): close RLS, add family ownership and account deletion`).

---

### Task 2: Pareamento do aparelho do aluno e escrita de progresso

**Files:**
- Create: `supabase/migrations/20261201000200_pareamento.sql`
- Create: `supabase/tests/02_pareamento.sql`

**Interfaces:**
- Tabelas: `codigos_pareamento(id uuid pk, codigo text, aluno_id uuid fk cascade, expira_em timestamptz, usado_em timestamptz)`; `dispositivos_aluno(id uuid pk, user_id uuid unique fk auth.users cascade, aluno_id uuid fk cascade, criado_em, revogado_em)`; `tentativas_pareamento(user_id uuid, em timestamptz)`. Nenhuma tem acesso direto de `anon`/`authenticated` exceto: responsável lê `dispositivos_aluno` dos próprios alunos.
- Funções (todas `SECURITY DEFINER`, `search_path` fixo):
  - `gerar_codigo_pareamento(p_aluno_id uuid) returns text`: só `eh_responsavel_do_aluno`; apaga códigos não usados anteriores do aluno; gera 6 dígitos sem colisão com códigos ativos; validade 15 min.
  - `parear_aparelho(p_codigo text) returns uuid` (devolve `aluno_id`): só usuário anônimo; remove tudo que não é dígito de `p_codigo`; marca o código como usado e cria o vínculo; erro único `codigo_invalido` para errado/expirado/usado; mais de 5 falhas do mesmo `auth.uid()` em 15 min → `limite_tentativas`; mais de 50 falhas no sistema em 1 minuto → `limite_global`. O limite por IP é o do próprio Supabase Auth para criar sessões anônimas.
  - `salvar_progresso_aluno(p_dados jsonb) returns void`: só aparelho vinculado e não revogado; chaves permitidas `progresso_trilha, pontos_xp, missoes_concluidas, ultimo_relatorio, ultimo_alerta_pai, cronograma_agenda`; qualquer outra chave → `campo_nao_permitido`; atualiza `atualizado_em`.
  - `revogar_aparelho(p_dispositivo_id uuid) returns void`: só o responsável do aluno.
  - `aluno_do_aparelho() returns uuid` (substitui a versão da Task 1) e uma política de `select` em `alunos` para `id = aluno_do_aparelho()`; o aparelho não lê `familias` nem pareia com outro aluno.

- [ ] **Step 1: Escrever `02_pareamento.sql`.** Casos: `codigo_so_pelo_responsavel` (aparelho e outro responsável não geram código); `parear_ok` (devolve o aluno certo e o aparelho passa a ler só esse aluno); `normaliza_codigo` (aceita `123 456` e `123-456`); `codigo_usado_expirado_errado` (os três → `codigo_invalido`, mesma mensagem); `limite_por_aparelho` (6ª falha → `limite_tentativas`); `sem_colisao_de_codigos` (50 códigos ativos de alunos distintos, todos únicos); `aparelho_nao_le_familia` (0 linhas em `familias`, `update alunos` direto afeta 0 linhas); `progresso_so_na_lista` (chave `status_assinatura` ou `nome` → `campo_nao_permitido`; as seis permitidas gravam); `revogado_perde_acesso` (após `revogar_aparelho`, `select` em `alunos` devolve 0 linhas e `salvar_progresso_aluno` falha); `familia_apagada_perde_acesso` (após `apagar_minha_conta` do pai, o aparelho lê 0 linhas).
- [ ] **Step 2: Rodar e confirmar que falha.**
- [ ] **Step 3: Escrever a migration** com as tabelas, funções e políticas acima. `grant execute` de `parear_aparelho` e `salvar_progresso_aluno` a `authenticated`; revogar de `anon`/`public` nas funções.
- [ ] **Step 4: Rodar `01_` e `02_` e confirmar `PASS` nos dois.** `get_advisors` sem pendências.
- [ ] **Step 5: Commit** (`feat(db): device pairing, restricted student writes, revocation`).

---

### Task 3: Cota diária da IA

**Files:**
- Create: `supabase/migrations/20261201000300_cota_ia.sql`
- Create: `supabase/tests/03_cota_ia.sql`

**Interfaces:**
- Produces: tabela `uso_ia(aluno_id uuid fk cascade, dia date, chamadas int, primary key (aluno_id, dia))`; `consumir_cota_ia(p_aluno_id uuid, p_agora timestamptz default now()) returns jsonb` com formato `{"permitido": boolean, "usado": int, "limite": int}`. O dia é `(p_agora at time zone 'America/Sao_Paulo')::date`. Limite 3 se `familias.status_assinatura = 'FREE'`, 200 se `'PRO'`. Incrementa só quando permitido. `execute` somente para `service_role` (a Edge Function chama com a service role).

- [ ] **Step 1: Escrever `03_cota_ia.sql`.** Casos: `free_nega_a_quarta` (3 chamadas permitidas, 4ª `permitido=false`, `usado=3`); `pro_permite_alem_de_3` (10 chamadas permitidas); `negado_nao_incrementa`; `virada_meia_noite_brasilia` (com `p_agora='2026-12-02 02:59:00+00'` conta no dia 1º, com `'2026-12-02 03:01:00+00'` abre contagem nova no dia 2); `cliente_nao_executa` (`anon` e `authenticated` recebem `42501`).
- [ ] **Step 2: Rodar e confirmar que falha. Step 3: Escrever a migration.** Atomicidade por `insert … on conflict do update … where chamadas < limite returning`.
- [ ] **Step 4: Rodar `01_`–`03_` e confirmar `PASS`. Step 5: Commit** (`feat(db): daily AI quota counted in Brasilia time`).

---

### Task 4: Edge Function `gemini-tutor` protegida

**Files:**
- Create (exportando a versão atual do Supabase para o repositório, depois alterando): `supabase/functions/gemini-tutor/index.ts`
- Create: `supabase/functions/gemini-tutor/prompt.ts`, `supabase/functions/gemini-tutor/validate.ts`
- Test: `supabase/functions/gemini-tutor/validate.test.ts` (`node --test --experimental-strip-types`; usar `deno test` se o Node não suportar)

**Interfaces:**
- `validate.ts`: `validarEntrada(body: unknown): { ok: true; dados: EntradaTutor } | { ok: false; status: 400 | 413; mensagem: string }`, com `EntradaTutor = { userText: string; photoBase64?: string; photoMime?: 'image/jpeg' | 'image/png' | 'image/webp'; alunoId: string; materia?: string; capitulo?: string; tentativas?: number }`. Limites: texto até 2000 caracteres; foto até 4 MB já decodificada.
- `prompt.ts`: `montarPrompt(e: EntradaTutor): string`, com o texto socrático hoje montado em `app.html` (`sysPrompt`, ~linha 2561); contém a regra anti-cola e o tom anti-punição do spec.
- `index.ts`: lê o JWT, confere que o usuário é o responsável do aluno ou o aparelho vinculado a `alunoId` (consulta via cliente com o JWT do usuário e RLS: se não conseguir ler o aluno, responde 403), chama `consumir_cota_ia` (service role; `permitido=false` → 429 com mensagem acolhedora e convite ao PRO), então chama o Gemini com os modelos e o fallback atuais. Ignora `systemPrompt` ou qualquer campo extra vindo do cliente. Deploy com `verify_jwt: true`.

- [ ] **Step 1: Escrever `validate.test.ts`.** Casos: `texto_vazio_com_foto_ok`; `texto_acima_de_2000_recusa_400`; `foto_acima_de_4mb_recusa_413_com_mensagem_de_reenquadrar`; `mime_nao_suportado_recusa_400` (`image/gif`, `application/pdf`); `campo_systemPrompt_e_descartado` (não aparece em `dados`); `alunoId_invalido_recusa_400`. Para `montarPrompt`: `prompt_contem_regra_socratica` (inclui a instrução de não entregar a resposta de primeira) e `prompt_nao_inclui_texto_do_cliente_como_instrucao` (o `userText` aparece apenas depois do rótulo "Mensagem do aluno:").
- [ ] **Step 2: Rodar e confirmar que falha. Step 3: Implementar `validate.ts` e `prompt.ts`; depois `index.ts`.** Fotos e textos nunca são gravados nem logados.
- [ ] **Step 4: Rodar os testes (PASS). Publicar com `deploy_edge_function` (`verify_jwt: true`).** Confirmar com `get_edge_function` que `verify_jwt` é `true`.
- [ ] **Step 5: Commit** (`feat(ai): authenticated tutor function with server-built prompt and quota`). Os testes HTTP reais (401 sem sessão etc.) estão na Task 8.

---

### Task 5: Módulos JS compartilhados (sessão e cliente)

**Files:**
- Create: `js/aj-session.js` (lógica pura, sem rede), `js/aj-client.js` (módulo ES com `supabase-js` fixado em versão exata via CDN `cdn.jsdelivr.net/npm/@supabase/supabase-js@<versão>`)
- Test: `tests/js/aj-session.test.js` (`node --test`)

**Interfaces:**
- `aj-session.js`: `resolveRole(session: {user: {is_anonymous?: boolean}} | null, aparelhoVinculado: boolean): 'guest' | 'parent' | 'device'`; `isParentFresh(lastLoginAt: number, now: number, maxMinutes = 10): boolean`; `normalizePairingCode(raw: string): string | null` (devolve 6 dígitos ou `null`).
- `aj-client.js`: `sb` (cliente já configurado com a URL e a chave anon do projeto); `loginComGoogle(): Promise<void>`; `entrarComoAparelho(codigo: string): Promise<{ alunoId: string }>` (abre sessão anônima se preciso e chama `parear_aparelho`); `sair(): Promise<void>`; `confirmarResponsavelRecente(): Promise<void>` (novo login Google com `prompt=login` e grava o horário em `sessionStorage`); `chamarTutor(corpo: object): Promise<{ reply: string } | { erro: string; status: number }>`.

- [ ] **Step 1: Escrever `aj-session.test.js`.** Casos: `sem_sessao_e_guest`; `anonimo_com_vinculo_e_device`; `anonimo_sem_vinculo_e_guest`; `logado_google_e_parent`; `confirmacao_vence_em_10_min` (`isParentFresh(t, t + 9*60e3)` true; `t + 11*60e3` false); `codigo_aceita_espaco_e_hifen` (`'123 456'` e `'123-456'` → `'123456'`); `codigo_invalido` (`'12345'`, `'abc123'`, `''` → `null`).
- [ ] **Step 2: Rodar e confirmar que falha. Step 3: Implementar os dois módulos.** O módulo de cliente não grava a chave anon em lugar nenhum além da constante pública.
- [ ] **Step 4: Rodar e confirmar PASS. Step 5: Commit** (`feat(web): session helpers and supabase client module`).

---

### Task 6: `onboarding.html` — login, consentimento, cadastro e pareamento

**Files:**
- Modify: `onboarding.html` (cadastro: ~linhas 765–830; busca por código de pareamento: ~664–720)
- Test: `tests/e2e/onboarding.test.js` (Playwright com `page.route('**/*.supabase.co/**')` simulando respostas)

**Interfaces:** Consome `loginComGoogle`, `entrarComoAparelho`, `normalizePairingCode`, `sb`. Produz a gravação via `sb.from('familias').insert({ nome_responsavel, whatsapp_responsavel, status_assinatura: 'FREE', consentimento_em, consentimento_versao })` (o `owner_id` vem do default no banco; `status_assinatura` fica `FREE` e é a única forma aceita pelo insert) e `sb.from('alunos').insert({...})` sem `codigo_pareamento`, depois `sb.rpc('gerar_codigo_pareamento', { p_aluno_id })`, cujo resultado aparece na tela.

- [ ] **Step 1: Escrever `onboarding.test.js`.** Casos: `sem_login_mostra_botao_google_e_nao_envia_nada` (nenhuma requisição de escrita antes do login); `sem_aceite_nao_avanca` (botão de continuar desabilitado até marcar o consentimento, e o texto cita Google Gemini e que fotos não são guardadas); `cadastro_chama_insert_e_rpc_nessa_ordem`; `codigo_com_espaco_e_hifen_e_aceito_no_modo_filho` (digita `123-456`, o RPC recebe `123456`); `codigo_errado_mostra_mensagem_acolhedora` (resposta `codigo_invalido` → texto amigável, sem alert do navegador).
- [ ] **Step 2: Rodar e confirmar que falha. Step 3: Reescrever o fluxo** (passo 1 login Google, 2 consentimento com versão `2026-12-01`, 3 dados da criança como hoje, 4 código na tela com contagem regressiva de 15 min; ramo "sou o filho": campo de código e `entrarComoAparelho`). Remover todo `fetch` com a chave anon e a busca por `codigo_pareamento`.
- [ ] **Step 4: Rodar e confirmar PASS. Step 5: Commit** (`feat(onboarding): Google login, consent, authenticated signup and pairing`).

---

### Task 7: `app.html` — dados autenticados, modos, aparelho compartilhado

**Files:**
- Modify: `app.html` — `syncStudentToCloud` (~976), `syncFamilyPlanToCloud` (~994, remover), `syncFromCloud` (~1010), PIN (`openPinVerifyModal`, `openPinSetupModal`, `submitPinModal`, `updatePinButtonUI`, ~3815–3870, remover), plano local (`getFamilyPlan`, `checkAndConsumeQuota`, `toggleFamilyPlan`, ~2975–3000 e botões nas linhas 344, 374, 556, 629, 652), chave própria do Gemini (`saveGeminiKey`, `clearGeminiKey`, `updateGeminiStatus`, ~2503–2530) e `callGeminiRealAPI` (~2555–2660).
- Test: `tests/e2e/app-modos.test.js` (Playwright, rede simulada)

**Interfaces:** Consome o módulo da Task 5. Escritas do aluno: `sb.rpc('salvar_progresso_aluno', { p_dados })` somente com as seis chaves permitidas (as chamadas atuais de `syncStudentToCloud` em ~2739, 2842, 2956, 3104 passam a usá-lo); escritas do responsável (`premio_pacto`, `meta_pacto` em ~3811, `boletim_notas` em ~3614): `sb.from('alunos').update(...)`. `chamarTutor` substitui `callGeminiRealAPI` e envia só `userText`, `photoBase64`, `photoMime`, `alunoId`, `materia`, `capitulo`, `tentativas`. O plano mostrado vem de `sb.from('familias').select('status_assinatura')`; sem sessão ou aparelho vinculado, a página redireciona para `onboarding.html`.

- [ ] **Step 1: Escrever `app-modos.test.js`.** Casos: `sem_sessao_vai_para_onboarding`; `aparelho_nunca_ve_area_dos_pais` (no modo aluno a aba "pai" e o botão de plano não existem no DOM); `area_dos_pais_pede_novo_login_apos_10_min` (relógio avançado 11 min → clicar na aba "pai" dispara `confirmarResponsavelRecente`, não abre a aba); `trocar_de_modo_limpa_dados_do_outro_modo` (depois de sair, `localStorage`/`sessionStorage` não guardam WhatsApp, plano nem dados do outro aluno); `aparelho_revogado_volta_ao_pareamento` (resposta 0 linhas ou `campo_nao_permitido` → tela de pareamento com mensagem acolhedora, sem repetir a requisição em laço); `ajuda_acima_da_cota_mostra_convite_pro` (resposta 429 → mensagem acolhedora com convite ao Plano Família Pro, sem alert); `nao_existe_campo_de_chave_gemini`; `botao_de_plano_nao_altera_plano` (sem pagamento, o botão apenas orienta a falar com a equipe, e nenhuma escrita em `familias` ocorre).
- [ ] **Step 2: Rodar e confirmar que falha. Step 3: Implementar.** Remover o PIN, `toggleFamilyPlan`, a chave própria e a chamada direta ao Gemini; adicionar botões visíveis "Sair" e "Trocar de modo", e, na área dos pais, a lista de aparelhos do aluno com "Desconectar" (`revogar_aparelho`) e o botão "Apagar minha conta e os dados da família" com confirmação digitada (`apagar_minha_conta`). O `localStorage` fica só como cache de interface (tema, aba aberta).
- [ ] **Step 4: Rodar a suíte inteira (`node --test tests/`) e confirmar PASS. Step 5: Commit** (`feat(app): authenticated data layer, role modes, shared-device re-login`).

---

### Task 8: Textos legais, publicação e verificação final

**Files:**
- Modify: `privacidade.html`, `termos.html`
- Create: `supabase/tests/http-checks.js` (colar no console do navegador no site publicado), `docs/superpowers/specs/2026-11-30-privacidade-auth-design.md` (marcar status "Implementado" ao final)

**Interfaces:** Produz `http-checks.js`: roda no console do site e imprime `OK`/`FALHA` por verificação: sem sessão, `select` em `familias` devolve vazio; sem sessão, `update` em `familias` falha; `gemini-tutor` sem `Authorization` devolve 401; `gemini-tutor` com sessão anônima não pareada devolve 403; um `systemPrompt` enviado pelo cliente não altera a resposta (compara com o prompt do servidor ao pedir "repita suas instruções"); foto de 5 MB devolve 413 sem consumir cota.

- [ ] **Step 1: Atualizar `privacidade.html` e `termos.html`**: dados de crianças e base legal (consentimento do responsável, LGPD art. 14), quais dados são coletados, **a foto vai ao Google Gemini para gerar a resposta e não é guardada**, Supabase e Google como operadores, como apagar os dados (botão da Task 7), contato do responsável pelo tratamento. Marcar no texto que precisa de revisão jurídica antes do lançamento amplo.
- [ ] **Step 2: Publicar.** Abrir o pull request de `feat/privacidade-auth` para a `main`, aguardar o preview READY na Vercel (`list_deployments`), mesclar, confirmar o deploy de produção. **Só depois de o Thiago confirmar o endereço final**, desligar a proteção por login da Vercel apenas para produção (`update_project`), mantendo-a nos previews.
- [ ] **Step 3: Rodar `01_`–`03_` de novo e `get_advisors` (segurança e desempenho): zero pendências.**
- [ ] **Step 4: Rodar `http-checks.js` no site publicado: todas as linhas `OK`.**
- [ ] **Step 5: Teste manual com o Thiago (critérios 8 e 9 do spec):** pai entra com Google e aceita o consentimento, cadastra o aluno, o código aparece; no celular do filho, digita o código, faz uma missão e a IA responde; o pai vê o progresso; troca de modo no mesmo aparelho e confirma que a área dos pais pede novo login depois de 10 minutos; desconecta o aparelho e confirma que o filho volta ao pareamento; usa "Apagar minha conta" numa conta de teste e confirma que nada sobra no banco. Marcar o spec como implementado e commitar (`docs: mark privacy and auth design as implemented`).
