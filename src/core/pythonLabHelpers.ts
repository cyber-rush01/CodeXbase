import type { LanguageSlug } from './types';

export interface PythonQuickBlock {
  id: string;
  label: string;
  hint: string;
  snippet: string;
}

export const PYTHON_QUICK_BLOCKS: PythonQuickBlock[] = [
  {
    id: 'print',
    label: '+ print()',
    hint: 'Display text or a variable',
    snippet: 'print("Hello!")',
  },
  {
    id: 'variable',
    label: '+ variable',
    hint: 'Store a value in a variable',
    snippet: 'score = 100',
  },
  {
    id: 'if-else',
    label: '+ if / else',
    hint: 'Run code based on a condition',
    snippet: 'if score >= 50:\n    print("Pass")\nelse:\n    print("Try again")',
  },
  {
    id: 'for-loop',
    label: '+ for loop',
    hint: 'Repeat steps for each item',
    snippet: 'for i in range(1, 6):\n    print(i)',
  },
  {
    id: 'function',
    label: '+ def func',
    hint: 'Create a reusable function',
    snippet: 'def greet(name):\n    return f"Hi, {name}!"',
  },
  {
    id: 'list',
    label: '+ list',
    hint: 'Keep multiple items in order',
    snippet: 'items = ["apple", "banana", "cherry"]\nprint(items)',
  },
];

/**
 * Inserts a beginner snippet cleanly at the cursor in the Python Lab editor,
 * automatically separating it onto a fresh line if needed so code stays valid.
 */
export function insertPythonBlockAtCursor(
  code: string,
  selectionStart: number,
  selectionEnd: number,
  snippet: string,
): { nextCode: string; nextCursor: number } {
  const safeStart = Math.max(0, Math.min(selectionStart, code.length));
  const safeEnd = Math.max(safeStart, Math.min(selectionEnd, code.length));
  const before = code.slice(0, safeStart);
  const after = code.slice(safeEnd);

  const needsLeadingNewline = before.length > 0 && !before.endsWith('\n');
  const needsTrailingNewline = after.length > 0 && !after.startsWith('\n');

  const prefix = needsLeadingNewline ? '\n' : '';
  const suffix = needsTrailingNewline ? '\n' : '';
  const inserted = `${prefix}${snippet}${suffix}`;
  const nextCode = `${before}${inserted}${after}`;
  const nextCursor = before.length + prefix.length + snippet.length;

  return { nextCode, nextCursor };
}

export interface SyntaxQuickTip {
  title: string;
  example: string;
}

export const LANGUAGE_SYNTAX_TIPS: Record<LanguageSlug, SyntaxQuickTip[]> = {
  python: [
    { title: 'Print & f-strings', example: 'print(f"Score: {score}")' },
    { title: 'Function & return', example: 'def add(a, b):\n    return a + b' },
    { title: 'Loop a list', example: 'for item in items:\n    print(item)' },
  ],
  sql: [
    { title: 'Select & filter', example: 'SELECT name FROM users WHERE active = 1;' },
    { title: 'Sort & limit', example: 'ORDER BY score DESC LIMIT 5;' },
    { title: 'Count rows', example: 'SELECT role, COUNT(*) FROM users GROUP BY role;' },
  ],
  html_css: [
    { title: 'Semantic tag', example: '<section class="card"><h2>Title</h2></section>' },
    { title: 'Flex layout', example: '.row { display: flex; gap: 12px; align-items: center; }' },
    { title: 'Grid layout', example: '.grid { display: grid; grid-template-columns: repeat(3, 1fr); }' },
  ],
  javascript: [
    { title: 'Arrow function', example: 'const double = (n) => n * 2;' },
    { title: 'Array map / filter', example: 'nums.filter((n) => n > 0).map((n) => n * 2);' },
    { title: 'Template string', example: 'const msg = `Hello, ${name}!`;' },
  ],
};
