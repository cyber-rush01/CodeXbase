import type { LanguageSlug, QuestionRecord } from './types';

/**
 * Pure TypeScript implementation of CodeXbase GraderService.
 * Normalizes line endings, quotes, whitespace, and language-specific syntax
 * across Python, SQL, HTML & CSS, and JavaScript without leaking expected code.
 */
export function normalizeCode(submission: string): string {
  if (!submission) return '';
  const unified = submission
    .replace(/\r\n/g, '\n')
    .replace(/"/g, "'")
    .trim();

  const lines = unified
    .split('\n')
    .map((line) => line.replace(/\s+$/g, ''))
    .filter((line, idx, arr) => {
      if (line.length === 0 && (idx === 0 || idx === arr.length - 1)) return false;
      return true;
    });

  return lines.join('\n');
}

/**
 * Collapses redundant internal spaces around operators/colons/commas for tolerant
 * single-line or multi-line matching while preserving Python indentation structure.
 */
export function normalizeLoosePython(submission: string): string {
  const base = normalizeCode(submission);
  return base
    .split('\n')
    .map((line) => {
      const indentMatch = line.match(/^(\s*)/);
      const indent = indentMatch ? indentMatch[1] : '';
      const body = line
        .slice(indent.length)
        .replace(/\s*,\s*/g, ',')
        .replace(/\s*:\s*/g, ':')
        .replace(/\s*([=<>!+\-*/%&|^]+)\s*/g, '$1')
        .replace(/\s+/g, ' ')
        .trim();
      return `${indent}${body}`;
    })
    .filter((line) => line.length > 0)
    .join('\n');
}

function normalizeSql(submission: string): string {
  return normalizeCode(submission)
    .replace(/;\s*$/g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s*,\s*/g, ',')
    .replace(/\s*\(\s*/g, '(')
    .replace(/\s*\)\s*/g, ')')
    .replace(/\s*([=<>!+\-*/]+)\s*/g, '$1')
    .toLowerCase()
    .trim();
}

function normalizeHtmlCss(submission: string): string {
  return normalizeCode(submission)
    .replace(/\/>/g, '>')
    .replace(/>\s+</g, '><')
    .replace(/\s+/g, ' ')
    .replace(/\s*\{\s*/g, '{')
    .replace(/\s*\}\s*/g, '}')
    .replace(/\s*:\s*/g, ':')
    .replace(/\s*;\s*/g, ';')
    .replace(/;\}/g, '}')
    .replace(/\s*,\s*/g, ',')
    .toLowerCase()
    .trim();
}

function normalizeJavaScript(submission: string): string {
  return normalizeCode(submission)
    .replace(/`/g, "'")
    .replace(/;\s*$/gm, '')
    .replace(/\s+/g, ' ')
    .replace(/\s*\{\s*/g, '{')
    .replace(/\s*\}\s*/g, '}')
    .replace(/\s*\(\s*/g, '(')
    .replace(/\s*\)\s*/g, ')')
    .replace(/\s*,\s*/g, ',')
    .replace(/\s*:\s*/g, ':')
    .replace(/\s*(=>|[=<>!+\-*/%&|^]+)\s*/g, '$1')
    .replace(/;\}/g, '}')
    .trim();
}

function normalizeForLanguage(submission: string, language: LanguageSlug): string {
  if (language === 'sql') return normalizeSql(submission);
  if (language === 'html_css') return normalizeHtmlCss(submission);
  if (language === 'javascript') return normalizeJavaScript(submission);
  return normalizeLoosePython(submission);
}

export function evaluateQuestion(question: QuestionRecord, userSubmission: string): boolean {
  const cleanUser = normalizeCode(userSubmission);
  if (!cleanUser) return false;

  const lang: LanguageSlug = question.language || 'python';
  const candidates = [question.canonicalAnswer, ...question.acceptedVariants];

  for (const candidate of candidates) {
    if (cleanUser === normalizeCode(candidate)) {
      return true;
    }
    if (normalizeForLanguage(cleanUser, lang) === normalizeForLanguage(candidate, lang)) {
      return true;
    }
  }

  // Support expression-only fill-in answers for Python and JS
  if (question.questionType === 'fill_in' && (lang === 'python' || lang === 'javascript')) {
    for (const candidate of candidates) {
      const returnMatch = candidate.match(/return\s+(.+)$/m);
      if (returnMatch) {
        const exprOnly = returnMatch[1].trim();
        const withReturn = `return ${exprOnly}`;
        if (
          normalizeForLanguage(cleanUser, lang) === normalizeForLanguage(exprOnly, lang) ||
          normalizeForLanguage(cleanUser, lang) === normalizeForLanguage(withReturn, lang)
        ) {
          return true;
        }
      }
    }
  }

  return false;
}

export function extractFirstSolutionLine(fullSolution: string): string {
  const lines = fullSolution
    .split('\n')
    .map((l) => l.trimEnd())
    .filter((l) => l.trim().length > 0 && !l.trim().startsWith('#') && !l.trim().startsWith('--'));

  if (lines.length === 0) return '';
  if (lines.length >= 2 && (lines[0].startsWith('def ') || lines[0].startsWith('function '))) {
    return `${lines[0]}\n${lines[1]}`;
  }
  return lines[0];
}
