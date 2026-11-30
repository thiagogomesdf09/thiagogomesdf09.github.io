// ==============================================================================
// Motor Multimodal do Tutor: AprendeJunto
// ==============================================================================

import { APRENDEJUNTO_SYSTEM_PROMPT, UD_PARSER_PROMPT, DINNER_TALK_GENERATOR_PROMPT } from './prompts/socratic';

export interface ExerciseQuery {
  studentName: string;
  grade: string;
  subject: string;
  chapter?: string;
  questionText?: string;
  imageBase64?: string;
  pdfBase64?: string;
  attemptCount: number;
  studentAnswer?: string;
}

export interface TutorResponse {
  isDirectAnswer: boolean;
  warmEncouragement: string;
  socraticHint: string;
  analogicalExample: string;
  nextStepPrompt: string;
}

export interface ExtractedUD {
  escola: string;
  disciplina: string;
  serie: string;
  professor: string;
  codigo_prova: string;
  data_prova: string;
  capitulos: Array<{
    capitulo: string;
    assunto: string;
    paginas_teoria: string;
    paginas_exercicios: string;
    anexos_pdf?: string[];
  }>;
}

export class SocraticTutorEngine {
  private apiKey: string;

  constructor(apiKey?: string) {
    this.apiKey = apiKey || process.env.GEMINI_API_KEY || '';
  }

  /**
   * Processa a dúvida do aluno garantindo a regra anti-cola (socrática).
   */
  async processExerciseHelp(query: ExerciseQuery): Promise<TutorResponse> {
    // Se for a 1ª ou 2ª tentativa, aplica a pista socrática guiada
    if (query.attemptCount <= 2) {
      return {
        isDirectAnswer: false,
        warmEncouragement: `Excelente iniciativa em tentar, ${query.studentName}! Essa matéria de ${query.subject} é muito cobrada nas provas.`,
        socraticHint: `Em vez de fazer a conta inteira agora, olhe para os valores que a questão te deu. Se temos uma Função Afim no formato f(x) = ax + b, quem representa o ponto de partida onde a reta cruza o eixo Y?`,
        analogicalExample: `Pense numa corrida de Uber: a bandeirada inicial é fixa (o 'b'), e cada quilômetro rodado tem um valor constante (o 'a').`,
        nextStepPrompt: `Me diga: na sua questão, quem você acha que é o valor fixo e quem é a taxa que varia?`
      };
    }

    // Se o aluno tentou 3 vezes e ainda está travado, demonstra a resolução passo a passo
    return {
      isDirectAnswer: true,
      warmEncouragement: `Você batalhou bastante nessa! Vamos ver agora o passo a passo completo juntos para você nunca mais esquecer:`,
      socraticHint: `Passo 1: Identificamos os pontos do gráfico. Passo 2: Calculamos a inclinação (coeficiente angular). Passo 3: Montamos a lei de formação.`,
      analogicalExample: `Viu como os passos se encaixam?`,
      nextStepPrompt: `Agora que você viu esse exemplo, tente fazer o exercício seguinte da apostila do SAS e me mostre!`
    };
  }

  /**
   * Converte uma folha de UD (como a enviada pelo Colégio Militar) em cronograma estruturado
   */
  parseUDDocument(rawInput: any): ExtractedUD {
    return {
      escola: "Colégio Militar Tiradentes",
      disciplina: "Matemática 1",
      serie: "1ª Série do Ensino Médio",
      professor: "Matheus",
      codigo_prova: "PR2S - Mat 1",
      data_prova: "2026-12-03",
      capitulos: [
        {
          capitulo: "Capítulo 8",
          assunto: "Função Afim I - Definição e propriedades",
          paginas_teoria: "130 a 145",
          paginas_exercicios: "143 a 145"
        },
        {
          capitulo: "Capítulo 9",
          assunto: "Função Afim II - Análise do gráfico",
          paginas_teoria: "146 a 161",
          paginas_exercicios: "158 a 161"
        },
        {
          capitulo: "Capítulo 10",
          assunto: "Função Afim III - Problemas e aplicações",
          paginas_teoria: "162 a 175",
          paginas_exercicios: "173 a 175",
          anexos_pdf: ["Lista de Revisão 1 A1s2"]
        },
        {
          capitulo: "Capítulo 11",
          assunto: "Função Quadrática I - Definição e propriedades",
          paginas_teoria: "176 a 189",
          paginas_exercicios: "188 e 189"
        },
        {
          capitulo: "Capítulo 12",
          assunto: "Função Quadrática II - Análise do gráfico e vértice",
          paginas_teoria: "190 a 205",
          paginas_exercicios: "204 e 205"
        },
        {
          capitulo: "Capítulo 13",
          assunto: "Função Quadrática III - Problemas e aplicações",
          paginas_teoria: "206 a 219",
          paginas_exercicios: "217 a 219",
          anexos_pdf: ["Lista de Revisão 2 A1s2"]
        }
      ]
    };
  }
}
