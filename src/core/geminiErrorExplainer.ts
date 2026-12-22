import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { PYTHON_PRACTICE_LIMITS } from './pythonPractice';

export const GEMINI_EXPLAIN_MODEL = 'gemini-4-hydrogen';

export interface ExplainPythonErrorInput {
  code: unknown;
  stderr: unknown;
  stdout?: unknown;
}

export interface ValidatedExplainPythonErrorInput {
  code: string;
  stderr: string;
  stdout: string;
}

export interface GeminiErrorExplanation {
  summary: string;
  rootCause: string;
  debuggingTips: string[];
  fixedCode?: string;
  model: string;
}

export interface GeminiGenerateContentFn {
  (params: {
    code: string;
    stderr: string;
    stdout: string;
  }): Promise<string | undefined>;
}

const MAX_CONSOLE_CONTEXT_CHARS = 8_000;

export function validateExplainPythonErrorInput(
  payload: ExplainPythonErrorInput,
): { ok: true; data: ValidatedExplainPythonErrorInput } | { ok: false; error: string } {
  if (typeof payload.code !== 'string' || payload.code.trim().length === 0) {
    return { ok: false, error: 'Python code is required to explain the error.' };
  }
  if (payload.code.length > PYTHON_PRACTICE_LIMITS.maxCodeLength) {
    return {
      ok: false,
      error: `Python code exceeds the ${PYTHON_PRACTICE_LIMITS.maxCodeLength.toLocaleString()} character limit.`,
    };
  }
  if (typeof payload.stderr !== 'string' || payload.stderr.trim().length === 0) {
    return { ok: false, error: 'Console error output is required before explaining the error.' };
  }
  const stdout =
    typeof payload.stdout === 'string'
      ? payload.stdout.slice(0, MAX_CONSOLE_CONTEXT_CHARS)
      : '';

  return {
    ok: true,
    data: {
      code: payload.code,
      stderr: payload.stderr.slice(0, MAX_CONSOLE_CONTEXT_CHARS),
      stdout,
    },
  };
}

export function buildExplainPythonErrorPrompt(input: ValidatedExplainPythonErrorInput): string {
  const numberedCode = input.code
    .split('\n')
    .map((line, index) => `${index + 1}: ${line}`)
    .join('\n');

  const sections = [
    'Analyze why this Python 3 practice script failed and give beginner-friendly debugging help.',
    '',
    'Python Code (with line numbers):',
    '```python',
    numberedCode,
    '```',
    '',
    'Console Error Output (stderr):',
    '```text',
    input.stderr.trim(),
    '```',
  ];

  if (input.stdout.trim().length > 0) {
    sections.push(
      '',
      'Printed Output Before Error (stdout):',
      '```text',
      input.stdout.trim(),
      '```',
    );
  }

  return sections.join('\n');
}

export function parseGeminiExplanationResponse(
  rawText: string | undefined,
  model = GEMINI_EXPLAIN_MODEL,
): GeminiErrorExplanation {
  if (!rawText || rawText.trim().length === 0) {
    throw new Error('Gemini returned an empty explanation. Please try again.');
  }

  let parsed: Record<string, unknown>;
  try {
    const cleaned = rawText
      .trim()
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/\s*```$/, '');
    parsed = JSON.parse(cleaned) as Record<string, unknown>;
  } catch {
    throw new Error('Unable to parse the explanation from Gemini. Please try again.');
  }

  const summary = typeof parsed.summary === 'string' ? parsed.summary.trim() : '';
  const rootCause = typeof parsed.rootCause === 'string' ? parsed.rootCause.trim() : '';
  const rawTips = Array.isArray(parsed.debuggingTips) ? parsed.debuggingTips : [];
  const debuggingTips = rawTips
    .filter((tip): tip is string => typeof tip === 'string' && tip.trim().length > 0)
    .map((tip) => tip.trim())
    .slice(0, 5);
  const fixedCodeRaw = typeof parsed.fixedCode === 'string' ? parsed.fixedCode.trimEnd() : '';

  if (!summary || !rootCause || debuggingTips.length === 0) {
    throw new Error('Gemini returned an incomplete debugging explanation. Please try again.');
  }

  return {
    summary,
    rootCause,
    debuggingTips,
    fixedCode: fixedCodeRaw.trim().length > 0 ? fixedCodeRaw : undefined,
    model,
  };
}

export function formatGeminiApiError(err: unknown): { status: number; message: string } {
  const rawMessage = err instanceof Error ? err.message : String(err ?? '');
  const normalized = rawMessage.toUpperCase();

  if (
    normalized.includes('GEMINI_API_KEY') &&
    (normalized.includes('MISSING') || normalized.includes('NOT SET'))
  ) {
    return {
      status: 503,
      message:
        'Gemini API key is not configured. Please add GEMINI_API_KEY in the Settings > Secrets panel to use Explain Error.',
    };
  }

  if (
    normalized.includes('API_KEY_INVALID') ||
    normalized.includes('PERMISSION_DENIED') ||
    normalized.includes('API KEY NOT VALID') ||
    normalized.includes('403')
  ) {
    return {
      status: 502,
      message:
        'Gemini API access was rejected. Please verify your API key in the Settings > Secrets panel and try again.',
    };
  }

  if (normalized.includes('RESOURCE_EXHAUSTED') || normalized.includes('429')) {
    return {
      status: 429,
      message:
        'Gemini API rate limit or quota was reached. Please wait a moment and try again, or check your key quota in Settings > Secrets.',
    };
  }

  if (normalized.includes('NOT_FOUND') || normalized.includes('404')) {
    return {
      status: 502,
      message: `The configured Gemini model (${GEMINI_EXPLAIN_MODEL}) was unavailable. Please try again shortly.`,
    };
  }

  return {
    status: 502,
    message: rawMessage || 'Unable to generate an AI error explanation right now.',
  };
}

function createServerGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not set.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function callGeminiWithRetry(
  prompt: string,
  maxAttempts = 2,
): Promise<string | undefined> {
  const ai = createServerGeminiClient();
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const response = await ai.models.generateContent({
        model: GEMINI_EXPLAIN_MODEL,
        contents: prompt,
        config: {
          systemInstruction:
            'You are a patient, encouraging Python tutor inside CodeXbase helping a beginner understand why their script failed. Keep explanations concise, plain-English, and specific to the user code and console output. Provide 2-4 actionable debugging tips. Only include fixedCode when a clean, complete corrected version of their Python script directly resolves the error; otherwise return an empty string for fixedCode.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: {
                type: Type.STRING,
                description: 'One or two plain-English sentences explaining what went wrong.',
              },
              rootCause: {
                type: Type.STRING,
                description:
                  'Specific explanation citing the line number, variable name, or value causing the error.',
              },
              debuggingTips: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '2 to 4 concrete, actionable steps to fix and verify the code.',
              },
              fixedCode: {
                type: Type.STRING,
                description:
                  'Complete corrected Python code if the fix is clear, or empty string if the user needs to supply missing logic or input.',
              },
            },
            required: ['summary', 'rootCause', 'debuggingTips', 'fixedCode'],
          },
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.LOW,
          },
        },
      });
      return response.text;
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message.toUpperCase() : '';
      const isTransient =
        msg.includes('UNAVAILABLE') ||
        msg.includes('503') ||
        msg.includes('500') ||
        msg.includes('ECONNRESET') ||
        msg.includes('ETIMEDOUT');
      if (!isTransient || attempt === maxAttempts) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 350 * attempt));
    }
  }

  throw lastError;
}

export async function explainPythonErrorWithGemini(
  input: ValidatedExplainPythonErrorInput,
  customGenerator?: GeminiGenerateContentFn,
): Promise<GeminiErrorExplanation> {
  const prompt = buildExplainPythonErrorPrompt(input);
  const rawText = customGenerator
    ? await customGenerator(input)
    : await callGeminiWithRetry(prompt);
  return parseGeminiExplanationResponse(rawText, GEMINI_EXPLAIN_MODEL);
}
