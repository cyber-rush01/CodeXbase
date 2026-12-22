import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzePythonError } from './pythonErrorHelper';

test('analyzePythonError detects missing colon on if/for/def and provides one-click fix', () => {
  const code = 'score = 80\nif score > 50\n    print("Pass")';
  const stderr = '  File "<practice.py>", line 2\n    if score > 50\n                 ^\nSyntaxError: expected \':\'';

  const help = analyzePythonError(stderr, code);
  assert.equal(help.errorType, 'SyntaxError');
  assert.equal(help.lineNumber, 2);
  assert.match(help.plainTitle, /Missing colon/i);
  assert.ok(help.quickFix);
  assert.equal(help.quickFix?.patchedCode, 'score = 80\nif score > 50:\n    print("Pass")');
});

test('analyzePythonError detects NameError typo and suggests closest variable', () => {
  const code = 'scores = [10, 20, 30]\nprint(scors)';
  const stderr = 'Traceback (most recent call last):\n  File "<practice.py>", line 2, in <module>\nNameError: name \'scors\' is not defined';

  const help = analyzePythonError(stderr, code);
  assert.equal(help.errorType, 'NameError');
  assert.equal(help.lineNumber, 2);
  assert.match(help.whatWentWrong, /Did you mean "scores"/i);
  assert.ok(help.quickFix);
  assert.equal(help.quickFix?.patchedCode, 'scores = [10, 20, 30]\nprint(scores)');
});

test('analyzePythonError explains ZeroDivisionError, IndentationError, EOFError, and TimeoutError cleanly', () => {
  const zero = analyzePythonError(
    '  File "<practice.py>", line 2, in <module>\nZeroDivisionError: division by zero',
    'x = 10\nprint(x / 0)',
  );
  assert.equal(zero.errorType, 'ZeroDivisionError');
  assert.equal(zero.lineNumber, 2);
  assert.match(zero.plainTitle, /Cannot divide by zero/i);

  const indent = analyzePythonError(
    '  File "<practice.py>", line 2\nIndentationError: expected an indented block',
    'if True:\nprint("hi")',
  );
  assert.equal(indent.errorType, 'IndentationError');
  assert.match(indent.plainTitle, /Spacing \/ indentation/i);

  const eof = analyzePythonError(
    '  File "<practice.py>", line 1, in <module>\nEOFError: EOF when reading a line',
    'name = input()',
  );
  assert.equal(eof.errorType, 'EOFError');
  assert.match(eof.plainTitle, /Waiting for input\(\)/i);

  const timeout = analyzePythonError(
    'TimeoutError: Execution stopped after 2.5s (check for infinite loops).',
    'while True:\n    pass',
  );
  assert.equal(timeout.errorType, 'TimeoutError');
  assert.match(timeout.plainTitle, /infinite loop/i);
});
