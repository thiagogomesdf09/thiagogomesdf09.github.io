# AprendeJunto MVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Construir o MVP funcional do **AprendeJunto**, o ecossistema educacional de IA com PWA mobile-first para alunos (missões guiadas de estudo com fotos/PDFs de apostilas do SAS) e relatórios automatizados no WhatsApp para os pais.

**Architecture:** Frontend PWA responsivo em React/Next.js/Tailwind com leitor de câmera e upload de PDF; Backend em Node.js/TypeScript com banco PostgreSQL (Supabase); Motor de IA multimodal (Google Gemini 1.5 Flash) com motor de prompts socráticos e gerador de quiz; Serviço de mensageria para notificações Web Push no PWA do aluno e relatórios no WhatsApp dos pais.

**Tech Stack:** Next.js / TypeScript, Tailwind CSS, Lucide Icons, Supabase (PostgreSQL + Auth), Google GenAI SDK (Gemini 1.5 Flash), Z-API/Evolution API (WhatsApp Webhooks), Vitest / Jest para testes automatizados.

**Spec:** `docs/superpowers/specs/2026-11-29-aprendejunto-design.md`

## Global Constraints
- Suporte estrito a fotos e PDFs de material escolar físico (apostilas SAS / Colégio Militar).
- Método socrático obrigatório: o tutor nunca entrega a resposta final de primeira; requer 2 graus de pistas antes de demonstrar a resolução.
- Segregação de dispositivos: pareamento do celular da criança por código de 6 dígitos sem expor dados financeiros ou senhas dos pais.
- Notificações do aluno restritas a Web Push no PWA (sem coletar telefone da criança).
- Notificações dos pais enviadas exclusivamente para o WhatsApp do responsável cadastrado no Raio-X.
- Modelo Freemium: trava de no máximo 3 ajudas/dúvidas diárias no plano gratuito.

## Review Focus
1. **Foto borrada ou ilegível do livro:** O modelo deve retornar feedback orientando a criança a reenquadrar a foto sem travar a sessão de estudo.
2. **Tentativa da criança de pedir a resposta pronta ("me dá só a resposta"):** O prompt socrático deve resistir à pressão e devolver uma pergunta guia amigável.
3. **Falha de envio no WhatsApp do pai (número inválido ou API fora):** O relatório deve ser salvo localmente no banco para exibição no painel web sem quebrar a conclusão da missão do aluno.
4. **Criança sem conexão de internet durante a sessão:** O PWA deve salvar localmente no IndexedDB as respostas do quiz até a reconexão.
5. **Estouro do limite gratuito de 3 dúvidas:** A interface deve exibir de forma acolhedora a mensagem de cota atingida e o convite para o Plano Família Pro de R$ 29,90/mês.

---

### Task 1: Estrutura do Banco de Dados e Modelagem de Dados (Supabase/PostgreSQL)

**Files:**
- Create: `src/lib/db/schema.sql`
- Create: `src/lib/db/client.ts`
- Test: `tests/db/schema.test.ts`

**Interfaces:**
- Produces: `getFamilyProfile(parentId: string)`, `createChildProfile(data: ChildInput)`, `pairChildDevice(code: string)`

- [ ] **Step 1: Escrever teste de integridade do schema SQL e queries de pareamento**
```typescript
import { describe, it, expect } from 'vitest';
import { validateSchemaDefinition } from '../helpers/db-helper';

describe('Database Schema', () => {
  it('should define tables: pais, filhos, raio_x, cronogramas, sessoes, pactos', () => {
    const tables = validateSchemaDefinition();
    expect(tables).toContain('pais');
    expect(tables).toContain('filhos');
    expect(tables).toContain('pactos');
  });
});
```

- [ ] **Step 2: Executar teste e validar falha**
Run: `npx vitest run tests/db/schema.test.ts`  
Expected: FAIL (arquivo de schema ausente)

- [ ] **Step 3: Implementar o schema SQL completo em `src/lib/db/schema.sql` e cliente em `src/lib/db/client.ts`**
Criar as tabelas relacionais com chaves estrangeiras, índices e RLS.

- [ ] **Step 4: Executar teste e validar sucesso**
Run: `npx vitest run tests/db/schema.test.ts`  
Expected: PASS

- [ ] **Step 5: Commit**
```bash
git add src/lib/db/ tests/db/
git commit -m "feat(db): add PostgreSQL schema and database client for AprendeJunto"
```

---

### Task 2: Motor de IA Socrático e Visão Multimodal (Gemini 1.5 Flash)

**Files:**
- Create: `src/lib/ai/gemini-tutor.ts`
- Create: `src/lib/ai/prompts/socratic.ts`
- Test: `tests/ai/gemini-tutor.test.ts`

**Interfaces:**
- Consumes: Buffers de imagem (JPG/PNG) ou PDF, histórico de mensagens do aluno
- Produces: `explainExercise(input: ExerciseInput): Promise<TutorResponse>`, `generateSessionQuiz(topic: string, grade: string): Promise<QuizQuestion[]>`

- [ ] **Step 1: Escrever teste unitário do tutor socrático**
```typescript
import { describe, it, expect } from 'vitest';
import { SocraticTutor } from '@/lib/ai/gemini-tutor';

describe('Socratic Tutor Engine', () => {
  it('should not provide final direct answer on first attempt', async () => {
    const tutor = new SocraticTutor();
    const response = await tutor.processQuestion({
      questionText: 'Quanto é 2x + 4 = 10?',
      attemptNumber: 1
    });
    expect(response.isDirectAnswer).toBe(false);
    expect(response.guidanceQuestion).toBeDefined();
  });
});
```

- [ ] **Step 2: Executar teste e validar falha**
Run: `npx vitest run tests/ai/gemini-tutor.test.ts`  
Expected: FAIL

- [ ] **Step 3: Implementar o motor do Gemini 1.5 Flash em `src/lib/ai/gemini-tutor.ts` e prompts em `src/lib/ai/prompts/socratic.ts`**
Configurar SDK oficial `@google/genai` com parâmetros de temperatura balanceada (0.4) e system instruction do tutor do AprendeJunto.

- [ ] **Step 4: Executar teste e validar sucesso**
Run: `npx vitest run tests/ai/gemini-tutor.test.ts`  
Expected: PASS

- [ ] **Step 5: Commit**
```bash
git add src/lib/ai/ tests/ai/
git commit -m "feat(ai): implement multimodal socratic tutor and quiz generator"
```

---

### Task 3: Onboarding, Raio-X Inicial e Pareamento por Código

**Files:**
- Create: `src/components/onboarding/RaioXForm.tsx`
- Create: `src/components/auth/PairingScreen.tsx`
- Create: `src/pages/api/auth/pair.ts`
- Test: `tests/auth/pairing.test.ts`

**Interfaces:**
- Consumes: `createChildProfile` da Task 1
- Produces: `generatePairingCode(childId: string): string`, `validatePairingCode(code: string): TokenPayload`

- [ ] **Step 1: Escrever teste para geração e expiração de código de 6 dígitos**
```typescript
import { describe, it, expect } from 'vitest';
import { generatePairingCode, validatePairingCode } from '@/pages/api/auth/pair';

describe('Pairing Flow', () => {
  it('should generate a 6-digit numeric code and validate successfully', () => {
    const code = generatePairingCode('child_123');
    expect(code).toMatch(/^[0-9]{6}$/);
    const result = validatePairingCode(code);
    expect(result.childId).toBe('child_123');
  });
});
```

- [ ] **Step 2: Executar teste e validar falha**
Run: `npx vitest run tests/auth/pairing.test.ts`  
Expected: FAIL

- [ ] **Step 3: Implementar componentes visuais e endpoint de pareamento**
Criar interface intuitiva com formulário de Raio-X (idade, matérias favoritas, matérias temidas, WhatsApp do pai) e geração de QR Code/código de 6 dígitos.

- [ ] **Step 4: Executar teste e validar sucesso**
Run: `npx vitest run tests/auth/pairing.test.ts`  
Expected: PASS

- [ ] **Step 5: Commit**
```bash
git add src/components/onboarding/ src/components/auth/ src/pages/api/auth/ tests/auth/
git commit -m "feat(auth): add Raio-X onboarding and 6-digit child device pairing"
```

---

### Task 4: Interface do Aluno (PWA) e Missão Guiada em 3 Etapas

**Files:**
- Create: `src/components/student/MissionDashboard.tsx`
- Create: `src/components/student/StepWarmup.tsx`
- Create: `src/components/student/StepPractice.tsx`
- Create: `src/components/student/StepBossQuiz.tsx`
- Test: `tests/student/mission-flow.test.ts`

**Interfaces:**
- Consumes: `explainExercise`, `generateSessionQuiz` da Task 2
- Produces: `completeMission(sessionId: string): MissionSummary`

- [ ] **Step 1: Escrever teste de transição de etapas da missão**
```typescript
import { describe, it, expect } from 'vitest';
import { MissionStateMachine } from '@/lib/student/mission-state';

describe('Mission State Machine', () => {
  it('should advance from warmup -> practice -> quiz -> completed', () => {
    const mission = new MissionStateMachine();
    expect(mission.currentStep).toBe('WARMUP');
    mission.next();
    expect(mission.currentStep).toBe('PRACTICE');
    mission.next();
    expect(mission.currentStep).toBe('QUIZ');
  });
});
```

- [ ] **Step 2: Executar teste e validar falha**
Run: `npx vitest run tests/student/mission-flow.test.ts`  
Expected: FAIL

- [ ] **Step 3: Implementar o PWA com câmera/upload de PDF e componentes das 3 etapas**
Interface mobile amigável, botões grandes de tirar foto da apostila do SAS, timer leve e tela de comemoração com confetes e XP.

- [ ] **Step 4: Executar teste e validar sucesso**
Run: `npx vitest run tests/student/mission-flow.test.ts`  
Expected: PASS

- [ ] **Step 5: Commit**
```bash
git add src/components/student/ src/lib/student/ tests/student/
git commit -m "feat(pwa): build 3-step student mission flow with photo/pdf ingestion"
```

---

### Task 5: Painel dos Pais, Gestão do Pacto Familiar e Trava Freemium

**Files:**
- Create: `src/components/parent/ParentDashboard.tsx`
- Create: `src/components/parent/PactManager.tsx`
- Create: `src/lib/billing/quota.ts`
- Test: `tests/billing/quota.test.ts`

**Interfaces:**
- Consumes: `getFamilyProfile` da Task 1, `completeMission` da Task 4
- Produces: `checkDailyQuota(childId: string): boolean`, `updatePactStatus(pactId: string, status: string)`

- [ ] **Step 1: Escrever teste da trava do plano grátis (3 ajudas/dia)**
```typescript
import { describe, it, expect } from 'vitest';
import { QuotaManager } from '@/lib/billing/quota';

describe('Freemium Quota Enforcement', () => {
  it('should allow 3 helps and block the 4th on free plan', () => {
    const quota = new QuotaManager({ plan: 'FREE' });
    expect(quota.canAskHelp(3)).toBe(true);
    expect(quota.canAskHelp(4)).toBe(false);
  });
});
```

- [ ] **Step 2: Executar teste e validar falha**
Run: `npx vitest run tests/billing/quota.test.ts`  
Expected: FAIL

- [ ] **Step 3: Implementar painel do responsável, configurador de pacto e limitador de cota**
Tela do pai para visualizar histórico de matérias, calendário de provas do SAS, configuração de recompensas reais (pizza/videogame) e modal de upgrade para Plano Pro.

- [ ] **Step 4: Executar teste e validar sucesso**
Run: `npx vitest run tests/billing/quota.test.ts`  
Expected: PASS

- [ ] **Step 5: Commit**
```bash
git add src/components/parent/ src/lib/billing/ tests/billing/
git commit -m "feat(parent): add parent dashboard, family pact manager and freemium quota logic"
```

---

### Task 6: Serviço de Notificações (Web Push no PWA + WhatsApp dos Pais)

**Files:**
- Create: `src/lib/notifications/web-push.ts`
- Create: `src/lib/notifications/whatsapp-service.ts`
- Create: `src/lib/notifications/templates/dinner-talk.ts`
- Test: `tests/notifications/whatsapp-templates.test.ts`

**Interfaces:**
- Consumes: Eventos de finalização de missão da Task 4 e alertas de atraso
- Produces: `sendDinnerTalkSummary(parentId: string, summary: MissionSummary)`, `sendPactUnlockedAlert(parentId: string, pact: PactData)`

- [ ] **Step 1: Escrever teste para formatação das mensagens do WhatsApp**
```typescript
import { describe, it, expect } from 'vitest';
import { formatDinnerTalkMessage } from '@/lib/notifications/templates/dinner-talk';

describe('WhatsApp Templates', () => {
  it('should format dinner conversation tip based on studied topic', () => {
    const message = formatDinnerTalkMessage({
      childName: 'Giulia',
      topic: 'Equações de 2º Grau',
      score: 3
    });
    expect(message).toContain('Giulia');
    expect(message).toContain('Equações de 2º Grau');
    expect(message).toContain('Dica para o jantar');
  });
});
```

- [ ] **Step 2: Executar teste e validar falha**
Run: `npx vitest run tests/notifications/whatsapp-templates.test.ts`  
Expected: FAIL

- [ ] **Step 3: Implementar serviço de Web Push (Service Worker) e disparador de mensagens de WhatsApp**
Integração com templates amigáveis para envio automático ao pai após o filho concluir a missão diária.

- [ ] **Step 4: Executar teste e validar sucesso**
Run: `npx vitest run tests/notifications/whatsapp-templates.test.ts`  
Expected: PASS

- [ ] **Step 5: Commit**
```bash
git add src/lib/notifications/ tests/notifications/
git commit -m "feat(notifications): add Web Push for students and WhatsApp dinner-talk alerts for parents"
```
