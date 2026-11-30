# Documento de Design: AprendeJunto

**Data:** 2026-11-29  
**Status:** Pronto para Aprovação  
**Autor:** Thiago Gomes da Silva & Antigravity  
**Domínio:** EdTech / Micro-SaaS / Inteligência Artificial Aplicada  

---

## 1. Intent e o Porquê (The Why)

### 1.1 Contexto e Problema
Famílias brasileiras com filhos no Ensino Fundamental II e Médio enfrentam uma rotina escolar intensa e exigente, com materiais densos (como **SAS Educação**, Bernoulli, Poliedro e Colégios Militares). Os pais trabalham em tempo integral e frequentemente não têm tempo nem domínio pedagógico de matérias específicas (fórmula de Bhaskara, análise sintática, estequiometria, física mecânica), gerando conflitos diários na hora do dever. Professores particulares são caros (R$ 50 a R$ 150/hora) e a cobrança constante desgasta a relação familiar.

### 1.2 Objetivo do Produto
O **AprendeJunto** é um ecossistema educacional de IA criado para:
1. **Para os Filhos:** Atuar como um tutor paciente, bem-humorado e empático que explica os exercícios e matérias da apostila da escola (via foto, texto ou upload de PDF) pelo método socrático (sem dar a resposta pronta).
2. **Para os Pais:** Entregar visibilidade e tranquilidade total através de relatórios diários objetivos no WhatsApp, informando o que o filho estudou, onde teve dificuldade e quando serão as próximas provas do cronograma escolar.
3. **Para a Família:** Mediar o "Pacto Familiar", onde o esforço comprovado de estudo desbloqueia recompensas reais combinadas na rotina da casa (ex: rodízio de pizza, videogame no fim de semana).

---

## 2. Metas, Não-Metas e Anti-Metas

### 2.1 Metas (Goals)
* **Onboarding com Raio-X Inicial:** Diagnóstico de entrada rápido (3 minutos) capturando idade, série, matérias favoritas, matérias temidas, escola/sistema (ex: SAS) e número de WhatsApp do responsável.
* **Cronograma Escolar Inteligente:** Upload/foto do calendário da escola e quadro de horários para a IA contextualizar os estudos com as aulas do dia e a contagem regressiva para provas.
* **Rotina Proativa Anti-Procrastinação:** Disparo de notificação na tela do celular do aluno (Web Push no PWA) no horário combinado de estudo; notificação discreta aos pais no WhatsApp caso o aluno não inicie a sessão em 20 minutos.
* **Missão Guiada em 3 Etapas:**
  1. *Aquecimento Conceitual (3 min):* Aluno indica a matéria do dia, digita o tema, tira foto do cabeçalho da apostila ou faz upload do PDF com a lista de exercícios. A IA gera um resumo leve com analogias simples.
  2. *Mão na Massa (20 min):* Resolução dos exercícios com suporte da IA por foto/chat, aplicando o "Raio-X do Erro" (orientação socrática passo a passo).
  3. *Chefe Final (5 min):* Quiz de 3 perguntas gerado especificamente sobre o capítulo/tema estudado para consolidar retenção e somar XP.
* **Modo Operação Prova:** Ativação automática 7 a 10 dias antes das semanas de provas do SAS/Colégio Militar com revisões focadas nos pontos fracos identificados.
* **Pacto Familiar de Recompensas Reais:** Parametrização de metas semanais (ex: 5 missões concluídas com aproveitamento > 75%) com homologação oficial da IA enviada ao WhatsApp dos pais.
* **Modelo Freemium com Valor Real:**
  * *Plano Gratuito:* Até 3 ajudas/dúvidas por dia, missão básica, 1 filho.
  * *Plano Família Pro (R$ 29,90/mês):* Dúvidas ilimitadas 24/7, relatórios no WhatsApp dos pais, Modo Operação Prova, Pacto Familiar com recompensas e até 3 filhos cadastrados.

### 2.2 Não-Metas (Non-Goals)
* Não produzir material didático autoral: o sistema é a camada inteligente que lê e interpreta o material oficial adotado pela escola (como SAS).
* Não substituir professores ou a escola: o produto foca na rotina do lar e na fixação de conteúdos pós-aula.

### 2.3 Anti-Metas (Anti-Goals)
* **Anti-Cola:** O tutor nunca entrega a resolução final direta de primeira; ele guia o raciocínio até o aluno chegar à resposta.
* **Anti-Punição:** A interface e as mensagens nunca têm tom repressor ou de cobrança fria; a ênfase é na celebração do progresso e mérito pessoal.

---

## 3. Abordagens Consideradas e Abordagem Escolhida

| Abordagem | Descrição | Prós | Contras | Veredito |
| :--- | :--- | :--- | :--- | :--- |
| **1. Web App Mobile-First (PWA) + WhatsApp dos Pais** | Aluno usa interface web moderna responsiva com câmera; pais recebem no WhatsApp. | Rápido, sem taxas de loja da Apple/Google, excelente visual, suporte a fotos fluido. | Requer salvar atalho na tela inicial. | **ESCOLHIDA (Unanimidade)** |
| **2. 100% WhatsApp (Bot Puro)** | Aluno e pais conversam apenas via chat de WhatsApp. | Zero download. | Sem telas ricas, gráficos de progresso ou visual de quiz interativo. | Descartada |
| **3. App Nativo de Loja (iOS/Android)** | App distribuído nas lojas da Apple e Google. | Notificações push nativas de sistema. | Alto custo anual de contas dev, burocracia de aprovação e demora de lançamento. | Descartada para o MVP |

---

## 4. Arquitetura do Sistema e Decisões Técnicas

### 4.1 Interface e Acesso dos Dispositivos (Segregação Pais vs Filhos)
* **Painel dos Pais (Web):** Acessado com login e senha/Google pelo responsável. Gerencia assinaturas, pagamentos, cadastro dos filhos, cronogramas e pactos familiares.
* **Pareamento do Celular dos Filhos (Modo Aluno):** No painel dos pais, gera-se um QR Code ou código numérico de 6 dígitos (estilo Netflix / TV). A criança abre o PWA no próprio celular, escaneia o código e o aparelho fica autenticado permanentemente no "Modo Aluno", sem acesso a configurações parentais ou dados financeiros.
* **Notificações do Aluno:** Entregues via Web Push Notifications no PWA (Service Worker) no horário configurado na rotina.

### 4.2 Mecanismo de Inteligência Artificial e Ingestão de Exercícios
* **Modelos:** Google Gemini 1.5 Flash (alta velocidade e visão computacional para fotos e PDFs com custo operacional extremamente baixo) ou Claude 3.5 Sonnet.
* **Entrada de Conteúdo da Sessão:** O aluno pode tirar foto da página da apostila do SAS, fazer upload do PDF da lista de exercícios ou digitar o tema da aula do dia.
* **Pipeline Socrático em 3 Graus:**
  * *Grau 1 (Diagnóstico):* A IA transcreve a questão e pergunta: *"O que o enunciado está te pedindo e qual a primeira fórmula que você lembra?"*.
  * *Grau 2 (Dica Focada):* Se a criança errar, a IA valida o que foi feito certo e isola o detalhe específico ("Raio-X do Erro").
  * *Grau 3 (Resolução Guiada):* Caso o aluno continue empacado após 2 tentativas, a IA demonstra a resolução detalhando cada raciocínio e sugere uma questão semelhante para testar.

### 4.3 Integração com WhatsApp dos Pais
* **Mensageria:** Conexão com API de mensageria (Evolution API / Z-API / Meta Cloud API) disparando mensagens personalizadas:
  1. *Alerta de Atraso:* Se a criança não abrir a sessão em 20 minutos após o horário agendado.
  2. *Resumo Diário do Estudo:* Tempo de foco, matérias praticadas, taxa de acerto e a dica do "Papo de Jantar".
  3. *Homologação do Pacto:* Notificação de meta semanal atingida com liberação oficial da recompensa acordada.

---

## 5. Estrutura do Banco de Dados (Supabase / PostgreSQL)

* `pais`: ID, nome, email, telefone_whatsapp, status_assinatura (gratis/pro).
* `filhos`: ID, pai_id, nome, idade, serie, escola, token_pareamento, avatar_xp.
* `raio_x`: filho_id, materias_favoritas, materias_dificuldade, horario_estudo.
* `cronogramas`: filho_id, grade_semanal_json, datas_provas_json.
* `sessoes_estudo`: ID, filho_id, data, materia, tempo_minutos, status, quiz_nota.
* `pactos`: filho_id, meta_missoes, recompensa_texto, status_semana (em_andamento/cumprido).

---

## 6. O que fica a cargo do Construtor (Left to Builder)
* Biblioteca exata de componentes (Tailwind CSS + Lucide Icons).
* Mecanismos de cache e persistência offline temporária no Service Worker do PWA.
* Configuração do gateway de pagamentos para assinaturas recorrentes com PIX e Cartão (Asaas/Stripe).
