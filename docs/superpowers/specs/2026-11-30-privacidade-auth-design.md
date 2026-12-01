# Design: Privacidade e Acesso Seguro para o Teste com Famílias Reais

**Data:** 2026-11-30
**Status:** Aguardando aprovação (revisado após a checagem do construtor; aparelho compartilhado incluído)
**Autores:** Thiago Gomes da Silva & Claude
**Relacionado:** `2026-11-29-aprendejunto-design.md` (visão do produto). Este documento trata só de autenticação, isolamento de dados e proteção da IA, e substitui, nesse escopo, as seções 4.1 e 5 do design anterior e o plano `2026-11-29-aprendejunto-mvp.md` (que descreve um app Next.js que nunca foi construído).

Convenção: **[Thiago]** = decisão tomada pelo Thiago na conversa. **[Claude]** = decisão proposta por Claude, com o motivo; Thiago pode revisar na leitura.

---

## 1. Intenção e o porquê

O AprendeJunto vai ser testado por famílias reais, e o que ele guarda são dados de crianças e de responsáveis: nome, idade, escola, série, WhatsApp, notas, desempenho e fotos de exercícios. Hoje o produto não tem nenhum controle de acesso. Qualquer pessoa que abra o site pode ler e alterar os dados de todas as famílias. O objetivo deste trabalho é que **nenhuma família real entre no sistema antes de os dados estarem protegidos**, e que, depois disso, o teste aconteça sem fricção desnecessária para pais e filhos.

### 1.1 Estado atual (verificado em 2026-11-30)

- O app é um site estático (`app.html`, `onboarding.html`, `index.html`) publicado na Vercel, falando direto com o Supabase (projeto `aprendejunto`, `ojsgieozqwtsaygwmndr`, sa-east-1) pelo navegador.
- **Não existe login.** A chave pública (anon) do Supabase está no HTML. As três tabelas (`familias`, `alunos`, `reportes_conteudo`) têm RLS ligado, mas todas as políticas são `true` para o papel `public`: qualquer visitante lê, cria e altera tudo, incluindo WhatsApp dos responsáveis, dados dos alunos e o plano de assinatura.
- O PIN da área dos pais e o plano (FREE/PRO) ficam só no `localStorage` do navegador. O código de pareamento é buscado com um SELECT aberto na tabela `alunos`, então ele não protege nada.
- A Edge Function `gemini-tutor` está com `verify_jwt = false` e aceita o `systemPrompt` enviado pelo navegador. Qualquer pessoa pode usá-la como um acesso gratuito ao Gemini com a cota do projeto, e a regra anti-cola (socrática) pode ser contornada porque quem define o prompt é o cliente. O app também oferece um campo para o usuário colar uma chave própria do Gemini e chamar a API direto do navegador.
- Os 5 cadastros existentes são de teste. **[Thiago]** Podem ser apagados.

## 2. Metas, não-metas e anti-metas

### 2.1 Metas
1. Cada família só consegue ler e alterar os próprios dados. Isso vale para pais e para o aparelho do filho, e é verificável por testes automatizados (seção 6).
2. Pais se identificam com login real (Google, no teste). **[Thiago]** Abordagem A: login dos pais + acesso restrito do aparelho do filho.
3. O aparelho do filho entra com o código de 6 dígitos (como já previsto no design de produto) e passa a enxergar somente o próprio aluno.
4. O plano de assinatura só pode ser alterado pelo servidor.
5. A IA só responde a usuários autenticados, com limite de uso por aluno, e o prompt do tutor é montado no servidor.
6. Consentimento do responsável registrado antes de qualquer cadastro de criança (LGPD, art. 14), e o responsável consegue apagar a conta e todos os dados da família.
7. O esquema do banco passa a ser versionado no repositório (`supabase/migrations/`), em vez de um `schema.sql` que não corresponde ao banco real.

### 2.2 Não-metas
- Pagamentos e cobrança (o plano PRO das famílias de teste é concedido manualmente pelo Thiago).
- Envio real de WhatsApp e Web Push.
- Migrar o front para Next.js/React. **[Claude]** O site estático funciona e o risco hoje está no banco e na função de IA, não no framework. Migrar agora atrasaria o teste sem reduzir o risco.
- Login por link de e-mail e envio de e-mails (adiado até existir domínio próprio verificado; a conta no Resend já foi criada, mas não será usada neste escopo).
- Mais de um responsável por família. **[Claude]** No teste, cada família tem um único responsável (`owner_id`). Suportar mãe e pai (ou avó) exigiria uma tabela de membros e reescrever políticas e testes; fica para depois do teste. Consequência aceita: quem entra uma vez com Google e outra com link por e-mail pode cair em contas separadas, a menos que o Supabase vincule as identidades pelo mesmo e-mail (o construtor deve ligar essa vinculação se estiver disponível).
- Tornar o XP à prova de fraude. **[Claude]** O aparelho do filho continua podendo gravar o próprio progresso (XP, missões, trilha). Um filho esperto pode inflar o XP. Aceito para o teste, para endurecer depois.
- Novas funcionalidades pedagógicas.

### 2.3 Anti-metas (seria um fracasso mesmo que "funcione")
- Entrar qualquer família real antes de os testes de isolamento da seção 6 passarem.
- Tornar o pareamento difícil para uma criança (digitar 6 dígitos precisa continuar simples).
- Pais ficarem presos fora dos próprios dados, ou perderem o histórico do filho por causa de uma troca de aparelho.
- Guardar mais dado de criança do que o necessário. Verificado em 2026-11-30: as fotos de exercícios **não são guardadas em lugar nenhum** (o Supabase não tem nenhum bucket ou arquivo; a foto vai só do navegador para o Gemini e aparece no chat). **[Claude]** Isso vira regra: nenhuma foto é persistida neste escopo, e o texto de privacidade deve dizer que a foto é enviada ao Google Gemini para gerar a resposta. Os campos que o produto já usa (nome, idade, série, escola, material didático, notas) permanecem, pois alimentam a experiência; nenhum campo novo de dado pessoal da criança é criado.

## 3. Abordagens consideradas

| Abordagem | Descrição | Veredito |
| :--- | :--- | :--- |
| **A. Login dos pais + acesso restrito do aparelho do filho** | Pais autenticam (Supabase Auth). O banco isola cada família por RLS ligada ao usuário. O aparelho do filho troca um código de uso único e curta duração por uma sessão que enxerga só aquele aluno. IA exige login. | **ESCOLHIDA [Thiago]** |
| B. Sem login, tudo por funções no servidor | Tabelas fechadas; todo acesso passa por funções que usam o código de pareamento como senha. | Descartada: 6 dígitos é fraco como senha e a área dos pais continuaria protegida só por PIN no navegador. |
| C. Só apertar as regras do banco | Ajustar políticas sem identidade de usuário. | Descartada: sem saber quem é quem não existe regra possível. |

## 4. Design

### 4.1 Identidades
- **Responsável:** usuário do Supabase Auth, não anônimo. **[Thiago]** No teste, login **somente com Google**. O botão do Google funciona assim que o Thiago criar o cliente OAuth (seção 7). O login por link de e-mail fica fora do teste: exigiria SMTP próprio com domínio verificado (o Resend sem domínio só envia para o dono da conta, e o envio padrão do Supabase tem limite baixo demais). Quando houver domínio, o e-mail entra como fase seguinte, sem mudar o modelo de dados.
- **Aparelho do aluno:** usuário anônimo do Supabase Auth (`is_anonymous = true`), vinculado a exatamente um aluno por uma linha em `dispositivos_aluno`. Um usuário anônimo sem vínculo não enxerga nada. As políticas distinguem responsável (não anônimo) de aparelho (anônimo vinculado).

### 4.1.1 Aparelho compartilhado entre pai e filho **[Thiago]**
O Thiago confirmou que pai e filho podem usar o mesmo aparelho (tablet da família, celular emprestado). O navegador guarda uma sessão por vez, então o design precisa impedir que o filho entre na área dos pais só porque o pai está logado. **[Claude]** Decisões:
- Entrar na área dos pais (WhatsApp, plano, códigos de pareamento, apagar conta, revogar aparelhos) exige confirmação recente: o responsável refaz o login com Google e a confirmação vale por pouco tempo (sugestão: 10 minutos, valor final com o construtor). O modo aluno nunca exige isso.
- Um botão visível de "trocar de modo / sair" nos dois modos. Trocar de responsável para aluno encerra a sessão do responsável naquele aparelho.
- O pai pode parear o filho em um aparelho diferente sem perder a própria sessão: o código é gerado no aparelho do pai e digitado no aparelho do filho, que abre uma sessão anônima própria.
- Em aparelho compartilhado, uma sessão de aluno e uma de responsável não coexistem no mesmo navegador. Ao voltar para o modo aluno, o aparelho precisa continuar pareado sem o filho redigitar código (a sessão anônima do aluno é reaproveitada por um mecanismo a definir pelo construtor, por exemplo perfil de navegador separado ou reautenticação silenciosa).

### 4.2 Modelo de dados (resumo; detalhes de DDL ficam com o construtor)
- `familias`: ganha `owner_id` (usuário responsável, obrigatório), `consentimento_em` e `consentimento_versao`. O responsável vê e edita só a própria família, **exceto `status_assinatura`, que só o servidor altera**.
- `alunos`: continua ligado a `familias`. A coluna `codigo_pareamento` em texto aberto deixa de existir.
- `codigos_pareamento` (nova): código de 6 dígitos, `aluno_id`, `expira_em` (**[Claude]** 15 minutos), `usado_em`, contador de tentativas. Uso único.
- `dispositivos_aluno` (nova): `user_id` (anônimo), `aluno_id`, `criado_em`, `revogado_em`. O responsável pode listar e revogar aparelhos do próprio filho.
- `reportes_conteudo`: sem leitura pública. Inserção só por usuário autenticado e vinculado ao aluno; leitura só pelo responsável do aluno.
- `uso_ia` (nova): contagem diária de chamadas da IA por aluno.

### 4.3 O que cada identidade pode fazer
- **Responsável:** ler e editar a própria família e os alunos dela, gerar código de pareamento, revogar aparelhos, ler relatórios e reportes dos próprios filhos, apagar a própria conta e todos os dados.
- **Aparelho do aluno:** ler o próprio aluno; gravar apenas os campos de progresso (XP, missões concluídas, trilha, e os relatórios e alertas que o app já grava hoje). Não lê nem altera `familias` (WhatsApp, plano), pacto, código de pareamento nem outros alunos.
- **Visitante sem login:** nada. Nenhuma tabela legível, nenhuma escrita.
- **Servidor (service role):** altera `status_assinatura`, aplica limites e limpa códigos expirados.

### 4.4 Fluxo de pareamento
1. O responsável logado cadastra o aluno e pede o código. Vê 6 dígitos com validade de 15 minutos.
2. No celular do filho, o app abre uma sessão anônima e chama a Edge Function `parear` com o código.
3. A função valida o código (existe, não expirou, não foi usado, limite de tentativas por aparelho e por IP), vincula o usuário anônimo ao aluno em `dispositivos_aluno` e marca o código como usado.
4. A partir daí o aparelho funciona só com a sessão dele; o código não é mais necessário.

### 4.5 IA (`gemini-tutor`)
- **[Claude]** `verify_jwt` ligado: só chamadas com sessão válida.
- O prompt do tutor (regra socrática) é montado no servidor. O cliente envia apenas texto do aluno, foto e contexto (matéria, capítulo). O cliente deixa de poder enviar `systemPrompt`.
- Limites: tamanho máximo de foto e de texto; teto diário de chamadas por aluno em `uso_ia`. **[Claude]** A quota gratuita de 3 ajudas por dia, prevista no design de produto, passa a ser contada no servidor, já que o plano agora vive no servidor.
- A chave do Gemini continua apenas nos segredos do Supabase. O campo para colar chave própria e a chamada direta do navegador ao Gemini são removidos.

### 4.6 Front-end (site estático mantido)
- `onboarding.html`: passa a ter passo de login e aceite de consentimento, depois cadastro da família e do aluno e exibição do código.
- `app.html`: dois modos, responsável e aluno, decididos pela sessão. O PIN do `localStorage` e o plano local deixam de ser fonte de verdade; o plano vem do servidor. O `localStorage` fica só como cache de interface.
- `privacidade.html` e `termos.html` são atualizados para cobrir dados de crianças, uso do Google Gemini e do Supabase como operadores e como apagar os dados. **[Claude]** Escrevo uma versão inicial; recomendo revisão por advogado antes de famílias reais usarem.

### 4.7 Banco e publicação
- **[Claude]** Os 5 cadastros de teste e as políticas atuais são removidos na primeira migration. As migrations passam a viver em `supabase/migrations/` e são a fonte de verdade; `src/lib/db/schema.sql` e o esqueleto `src/lib/ai/*` (que o app não usa) são marcados como obsoletos ou removidos.
- A Vercel hoje exige login na Vercel para abrir qualquer endereço `*.vercel.app`. **[Claude]** Ao final, desligo essa proteção só para produção, mantendo para previews, para que as famílias consigam abrir o site. O Thiago pode preferir um domínio próprio (seção 7).

## 5. Restrições
- Site estático na Vercel; backend limitado a Supabase (Auth, RLS, Edge Functions, Postgres).
- Dados de crianças: consentimento do responsável registrado, direito de apagar, dado mínimo.
- A chave pública (anon) do Supabase continua no HTML por ser pública por desenho; a segurança está nas políticas, nunca em esconder essa chave.
- Segredos (Gemini, SMTP, OAuth) só em variáveis do servidor, nunca no repositório nem no navegador.

## 6. Critérios de pronto (testes de segurança obrigatórios)
Com a chave pública e sem login, toda leitura e escrita nas tabelas falha. Além disso, verificados por testes automatizados:
1. Dois responsáveis diferentes não leem nem alteram nada um do outro.
2. Um aparelho de aluno lê só o próprio aluno e não escreve em `familias`, plano, pacto nem em outro aluno.
3. Um código de pareamento expirado, já usado ou errado falha; após o limite de tentativas, bloqueia.
4. Nenhum cliente consegue alterar `status_assinatura`.
5. `gemini-tutor` rejeita chamadas sem sessão, ignora qualquer `systemPrompt` do cliente e respeita o teto diário.
6. Apagar a conta remove a família, os alunos, os dispositivos e os relatórios.
7. Os alertas de segurança do Supabase (advisors) saem sem pendências.
8. Fluxo completo manual: pai se cadastra, cria aluno, filho pareia no celular, faz uma missão, o pai vê o progresso.
9. Aparelho compartilhado: com o pai logado e a confirmação expirada, abrir a área dos pais exige novo login; o modo aluno continua funcionando sem pedir nada; trocar de modo não deixa dados do outro modo acessíveis na tela nem no cache do navegador.

## 7. O que só o Thiago pode fazer (pré-requisitos)
- Criar um cliente OAuth do Google (Google Cloud Console) para o login com Google, com os endereços de retorno que informarei.
- ~~Login por e-mail (SMTP)~~ adiado, ver seção 2.2. Nenhuma chave do Resend é necessária agora.
- Decidir entre liberar o site em `*.vercel.app` (desligando a proteção de produção) ou usar um domínio próprio.
- Conceder PRO manualmente às famílias de teste que devem ter o plano.

## 8. O que fica a cargo do construtor
- Forma de implementar as escritas restritas do aluno (função no banco ou permissões por coluna).
- DDL exato, índices e nomes de políticas.
- Estratégia de limite de tentativas (por aparelho, por IP, ou ambos) e valores do teto diário da IA.
- Tratamento de troca de aparelho do filho e de revogação.
- Textos de interface do login e do consentimento.
