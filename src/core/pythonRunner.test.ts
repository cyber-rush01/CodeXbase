import test from 'node:test';
import assert from 'node:assert/strict';
import { validatePythonPracticeInput, validateSnippetInput } from './pythonPractice';
import { runPythonPracticeCode } from './pythonRunner';

test('validatePythonPracticeInput rejects empty code and oversized input', () => {
  const empty = validatePythonPracticeInput({ code: '   \n' });
  assert.equal(empty.ok, false);

  const oversized = validatePythonPracticeInput({ code: 'a = 1\n'.repeat(4000) });
  assert.equal(oversized.ok, false);

  const valid = validatePythonPracticeInput({ code: 'print(1 + 2)', stdin: 'hello' });
  assert.equal(valid.ok, true);
});

test('validateSnippetInput requires non-empty title and valid code', () => {
  const missingTitle = validateSnippetInput({ title: '  ', code: 'print(1)' });
  assert.equal(missingTitle.ok, false);

  const valid = validateSnippetInput({ title: '  FizzBuzz  ', code: 'print("ok")', stdinText: '' });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.title, 'FizzBuzz');
  }
});

for (const runtime of ['auto', 'pyodide'] as const) {
  test(`[${runtime}] runPythonPracticeCode executes valid Python with math and collections`, async () => {
    const res = await runPythonPracticeCode(
      `
import math
from collections import Counter
print(int(math.sqrt(144)))
print(dict(Counter(["a", "b", "a"])))
`,
      '',
      5000,
      { runtime },
    );
    assert.equal(res.ok, true);
    assert.equal(res.exitCode, 0);
    assert.equal(res.timedOut, false);
    assert.equal(res.stdout.trim(), "12\n{'a': 2, 'b': 1}");
    assert.equal(res.stderr, '');
  });

  test(`[${runtime}] runPythonPracticeCode reads stdin lines via input()`, async () => {
    const res = await runPythonPracticeCode(
      `
name = input().strip()
num = int(input().strip())
print(f"Hi {name}, doubled={num * 2}")
`,
      'Ada\n21\n',
      5000,
      { runtime },
    );
    assert.equal(res.ok, true);
    assert.equal(res.stdout.trim(), 'Hi Ada, doubled=42');
  });

  test(`[${runtime}] runPythonPracticeCode returns clean traceback on runtime errors without leaking host paths`, async () => {
    const res = await runPythonPracticeCode(
      `
def divide(a, b):
    return a / b
print(divide(10, 0))
`,
      '',
      5000,
      { runtime },
    );
    assert.equal(res.ok, false);
    assert.match(res.stderr, /ZeroDivisionError/);
    assert.match(res.stderr, /<practice\.py>/);
    assert.doesNotMatch(res.stderr, /\/app\/applet/);
    assert.doesNotMatch(res.stderr, /run_sandboxed/);
  });

  test(`[${runtime}] runPythonPracticeCode blocks restricted modules and dunder inspection`, async () => {
    const osRes = await runPythonPracticeCode('import os\nprint(os.getcwd())', '', 5000, {
      runtime,
    });
    assert.equal(osRes.ok, false);
    assert.match(osRes.stderr, /SecurityError: Import 'os' is disabled/);

    const dunderRes = await runPythonPracticeCode('print(().__class__)', '', 5000, { runtime });
    assert.equal(dunderRes.ok, false);
    assert.match(dunderRes.stderr, /SecurityError: Access to internal attribute '__class__' is disabled/);
  });

  test(`[${runtime}] runPythonPracticeCode terminates infinite loops within timeout budget`, async () => {
    const res = await runPythonPracticeCode('while True:\n    pass', '', 350, { runtime });
    assert.equal(res.ok, false);
    assert.equal(res.timedOut, true);
    assert.match(res.stderr, /TimeoutError/);
  });
}

test('runPythonPracticeCode falls back to Pyodide when PYTHON_BIN points to a missing binary', async () => {
  const prev = process.env.PYTHON_BIN;
  process.env.PYTHON_BIN = '/nonexistent/python3';
  try {
    const res = await runPythonPracticeCode('print("fallback ok")');
    assert.equal(res.ok, true);
    assert.equal(res.stdout.trim(), 'fallback ok');
  } finally {
    if (prev === undefined) {
      delete process.env.PYTHON_BIN;
    } else {
      process.env.PYTHON_BIN = prev;
    }
  }
});
