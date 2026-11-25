import { GoogleGenAI, Type } from '@google/genai';

interface NetlifyEvent {
  httpMethod?: string;
  body?: string | null;
  isBase64Encoded?: boolean;
}

interface NetlifyResponse {
  statusCode: number;
  headers: Record<string, string>;
  body: string;
}

const JSON_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
};

const routineResponseSchema = {
  type: Type.OBJECT,
  properties: {
    wakeUpTarget: {
      type: Type.STRING,
      description: 'Target wake-up time in HH:MM format, e.g. 08:30 or 09:00',
    },
    englishMinutes: {
      type: Type.INTEGER,
      description: 'Daily language/study minutes if mentioned, otherwise 50',
    },
    morningBlockMinutes: {
      type: Type.INTEGER,
      description: 'Main morning deep work/study block duration in minutes',
    },
    afternoonBlockMinutes: {
      type: Type.INTEGER,
      description: 'Main afternoon focus block duration in minutes',
    },
    weeklyGoalsNote: {
      type: Type.STRING,
      description: 'Concise 1-2 sentence summary of the weekly rhythm and primary goals in Portuguese',
    },
    modes: {
      type: Type.ARRAY,
      description:
        'Exactly 3 weekly mode configurations covering FACULDADE (Mon-Wed or primary days), PROJETOS (Thu-Sat or secondary days), and RESET (Sunday or rest/planning day)',
      items: {
        type: Type.OBJECT,
        properties: {
          modeId: {
            type: Type.STRING,
            description: 'Must be one of: FACULDADE, PROJETOS, RESET',
          },
          label: {
            type: Type.STRING,
            description: 'Short mode title in Portuguese, e.g. Modo Faculdade, Trabalho + Projetos, Reset Semanal',
          },
          daysLabel: {
            type: Type.STRING,
            description: 'Days covered by this mode, e.g. Seg – Qua, Qui – Sáb, Domingo',
          },
          summary: {
            type: Type.STRING,
            description: 'Short 1-sentence summary of this mode in Portuguese',
          },
          blocks: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                periodLabel: {
                  type: Type.STRING,
                  description: 'e.g. Manhã · Bloco 1, Meio da tarde, Tarde, Noite',
                },
                defaultTime: {
                  type: Type.STRING,
                  description: 'Time window e.g. 09:00 – 10:30 or 17:30+',
                },
                lateGymTime: {
                  type: Type.STRING,
                  description: 'Optional shifted time window when training in late afternoon',
                },
                title: {
                  type: Type.STRING,
                  description: 'Concise block title in Portuguese',
                },
                description: {
                  type: Type.STRING,
                  description: 'Actionable 1-sentence description in Portuguese',
                },
                areaId: {
                  type: Type.STRING,
                  description: 'Must be one of: ingles, faculdade, projetos, academia, rotina',
                },
                durationMinutes: {
                  type: Type.INTEGER,
                  description: 'Duration in minutes for timer support (omit or 0 for free time)',
                },
                isFlexible: {
                  type: Type.BOOLEAN,
                  description: 'True if this block is the gym/workout flexible block',
                },
                isFreeTime: {
                  type: Type.BOOLEAN,
                  description: 'True if this block is evening rest / free time',
                },
                linkedHabitKey: {
                  type: Type.STRING,
                  description: 'Optional matching habit key from the habits list',
                },
              },
              required: ['periodLabel', 'defaultTime', 'title', 'description', 'areaId'],
            },
          },
        },
        required: ['modeId', 'label', 'daysLabel', 'summary', 'blocks'],
      },
    },
    habits: {
      type: Type.ARRAY,
      description: '5 to 8 daily recurring habits in Portuguese',
      items: {
        type: Type.OBJECT,
        properties: {
          key: {
            type: Type.STRING,
            description: 'Short unique identifier slug like h-wake, h-english, h-gym',
          },
          title: {
            type: Type.STRING,
            description: 'Daily habit title in Portuguese',
          },
          areaId: {
            type: Type.STRING,
            description: 'Must be one of: ingles, faculdade, projetos, academia, rotina',
          },
          durationMinutes: {
            type: Type.INTEGER,
            description: 'Optional duration in minutes',
          },
          isGym: {
            type: Type.BOOLEAN,
            description: 'True only for the main workout/exercise habit',
          },
        },
        required: ['key', 'title', 'areaId'],
      },
    },
    oneTimeTasks: {
      type: Type.ARRAY,
      description: '2 to 5 concrete initial one-time tasks extracted from the user description',
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          areaId: {
            type: Type.STRING,
            description: 'Must be one of: ingles, faculdade, projetos, academia, rotina',
          },
          durationMinutes: { type: Type.INTEGER },
          dueLabel: { type: Type.STRING },
        },
        required: ['title', 'areaId'],
      },
    },
    workouts: {
      type: Type.ARRAY,
      description: '2 to 4 workout splits tailored to the user description, with realistic exercises',
      items: {
        type: Type.OBJECT,
        properties: {
          name: {
            type: Type.STRING,
            description: 'Workout split name e.g. Superior A (Peito/Tríceps) or Corrida Zona 2',
          },
          focus: {
            type: Type.STRING,
            description: 'Short focus description in Portuguese',
          },
          estimatedMinutes: { type: Type.INTEGER },
          exercises: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                sets: { type: Type.STRING, description: 'e.g. 4x 8–10 or 30 min' },
                load: { type: Type.STRING, description: 'e.g. 20 kg or Peso corporal' },
                restSeconds: { type: Type.INTEGER },
                notes: { type: Type.STRING },
              },
              required: ['name', 'sets'],
            },
          },
        },
        required: ['name', 'focus', 'estimatedMinutes', 'exercises'],
      },
    },
  },
  required: [
    'wakeUpTarget',
    'englishMinutes',
    'morningBlockMinutes',
    'afternoonBlockMinutes',
    'weeklyGoalsNote',
    'modes',
    'habits',
    'oneTimeTasks',
    'workouts',
  ],
};

function jsonResponse(statusCode: number, payload: unknown): NetlifyResponse {
  return {
    statusCode,
    headers: JSON_HEADERS,
    body: JSON.stringify(payload),
  };
}

export async function handler(event: NetlifyEvent): Promise<NetlifyResponse> {
  if (event.httpMethod === 'OPTIONS') {
    return {
      statusCode: 204,
      headers: JSON_HEADERS,
      body: '',
    };
  }

  if (event.httpMethod !== 'POST') {
    return jsonResponse(405, { error: 'Método não permitido. Use POST.' });
  }

  let parsedBody: { description?: unknown } = {};
  if (event.body) {
    try {
      const raw = event.isBase64Encoded
        ? Buffer.from(event.body, 'base64').toString('utf8')
        : event.body;
      parsedBody = JSON.parse(raw) as { description?: unknown };
    } catch {
      return jsonResponse(400, { error: 'Corpo da requisição JSON inválido.' });
    }
  }

  const description =
    typeof parsedBody.description === 'string' ? parsedBody.description.trim() : '';

  if (!description) {
    return jsonResponse(400, {
      error: 'Descreva a sua rotina para gerar a estrutura.',
    });
  }

  const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;
  if (!apiKey) {
    return jsonResponse(500, {
      error:
        'Chave GEMINI_API_KEY não configurada no servidor. Adicione GEMINI_API_KEY nas variáveis de ambiente.',
    });
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const systemInstruction = `Você é o arquiteto de rotinas do app Frequency.
Sua função é transformar a descrição livre do usuário (em português) em uma rotina semanal estruturada, prática e equilibrada.
Regras obrigatórias:
1. Sempre responda em JSON válido seguindo exatamente o schema fornecido, em português brasileiro natural.
2. Gere exatamente os 3 modeId: "FACULDADE" (bloco principal de seg-qua ou dias de estudo/trabalho), "PROJETOS" (qui-sáb ou foco secundário/projetos) e "RESET" (domingo ou dia de recuperação e planejamento). Adapte o "label", "daysLabel", "summary" e "blocks" para refletir fielmente o que o usuário descreveu.
3. Use apenas os valores permitidos em areaId: "ingles", "faculdade", "projetos", "academia", "rotina".
4. Inclua hábitos diários práticos em "habits" e vincule os blocos principais usando "linkedHabitKey" igual ao "key" do hábito correspondente.
5. Se o usuário mencionar academia, corrida ou treinos, crie divisões realistas em "workouts" com exercícios, séries e descanso. Se não mencionar, crie pelo menos 2 opções leves de movimento/treino (ex: Treino Geral e Corrida / Mobilidade).`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Descrição da rotina do usuário:\n\n${description}`,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: routineResponseSchema,
      },
    });

    const rawText = (response.text ?? '').trim();
    if (!rawText) {
      return jsonResponse(502, {
        error: 'A IA retornou uma resposta vazia. Tente reformular sua descrição.',
      });
    }

    const parsed = JSON.parse(rawText);
    return jsonResponse(200, { routine: parsed });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Erro desconhecido ao gerar rotina.';
    console.error('Gemini routine generation error:', err);

    if (
      message.includes('API_KEY_INVALID') ||
      message.includes('PERMISSION_DENIED') ||
      message.includes('403')
    ) {
      return jsonResponse(403, {
        error: 'Chave da API Gemini inválida ou sem permissão.',
      });
    }

    if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
      return jsonResponse(429, {
        error: 'Limite temporário de requisições atingido. Aguarde alguns segundos e tente novamente.',
      });
    }

    return jsonResponse(500, {
      error: 'Não foi possível gerar a rotina com a IA no momento.',
    });
  }
}
