import assert from 'node:assert/strict';
import test from 'node:test';
import {
  LANGUAGE_SYNTAX_TIPS,
  PYTHON_QUICK_BLOCKS,
  insertPythonBlockAtCursor,
} from './pythonLabHelpers';

test('PYTHON_QUICK_BLOCKS provides beginner building blocks with non-empty snippets', () => {
  assert.ok(PYTHON_QUICK_BLOCKS.length >= 5);
  for (const block of PYTHON_QUICK_BLOCKS) {
    assert.ok(block.id.length > 0);
    assert.ok(block.label.length > 0);
    assert.ok(block.snippet.trim().length > 0);
  }
});

test('insertPythonBlockAtCursor inserts onto a fresh line when cursor is mid-line', () => {
  const result = insertPythonBlockAtCursor('x = 5print("done")', 5, 5, 'y = 10');
  assert.equal(result.nextCode, 'x = 5\ny = 10\nprint("done")');
  assert.equal(result.nextCursor, 'x = 5\ny = 10'.length);
});

test('insertPythonBlockAtCursor replaces selected range cleanly on empty editor', () => {
  const result = insertPythonBlockAtCursor('old line', 0, 8, 'print("Hi")');
  assert.equal(result.nextCode, 'print("Hi")');
  assert.equal(result.nextCursor, 'print("Hi")'.length);
});

test('LANGUAGE_SYNTAX_TIPS includes tips for every supported track', () => {
  for (const lang of ['python', 'sql', 'html_css', 'javascript'] as const) {
    assert.ok(LANGUAGE_SYNTAX_TIPS[lang].length >= 3);
  }
});
