import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildExplainPythonErrorPrompt,
  explainPythonErrorWithGemini,
  formatGeminiApiError,
  GEMINI_EXPLAIN_MODEL,
  parseGeminiExplanationResponse,
  validateExplainPythonErrorInput,
} from './geminiErrorExplainer';

test('validateExplainPythonErrorInput validates code and stderr and truncates long console context', () => {
  const emptyCode = validateExplainPythonErrorInput({ code: '   ', stderr: 'NameError: x' });
  assert.equal(emptyCode.ok, false);

  const emptyStderr = validateExplainPythonErrorInput({ code: 'print(x)', stderr: '  ' });
  assert.equal(emptyStderr.ok, false);

  const valid = validateExplainPythonErrorInput({
    code: 'print(x)',
    stderr: 'Traceback...\nNameError: name "x" is not defined',
    stdout: 'starting...\n',
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.data.code, 'print(x)');
    assert.match(valid.data.stderr, /NameError/);
    assert.equal(valid.data.stdout, 'starting...\n');
  }
});

test('buildExplainPythonErrorPrompt includes numbered code, stderr, and optional stdout', () => {
  const prompt = buildExplainPythonErrorPrompt({
    code: 'a = 10\nprint(a / 0)',
    stderr: 'ZeroDivisionError: division by zero',
    stdout: 'ready\n',
  });
  assert.match(prompt, /1: a = 10/);
  assert.match(prompt, /2: print\(a \/ 0\)/);
  assert.match(prompt, /ZeroDivisionError: division by zero/);
  assert.match(prompt, /Printed Output Before Error/);
});

test('parseGeminiExplanationResponse parses valid JSON and rejects malformed or incomplete payloads', () => {
  const parsed = parseGeminiExplanationResponse(
    JSON.stringify({
      summary: 'You tried to access index 5 of a 3-item list.',
      rootCause: 'Line 2 uses items[5], but items only has indices 0, 1, and 2.',
      debuggingTips: [
        'Use print(len(items)) before indexing to inspect the list size.',
        'Change items[5] to an index between 0 and 2, or loop over items directly.',
      ],
      fixedCode: 'items = [1, 2, 3]\nprint(items[2])',
    }),
  );

  assert.equal(parsed.model, GEMINI_EXPLAIN_MODEL);
  assert.equal(parsed.debuggingTips.length, 2);
  assert.equal(parsed.fixedCode, 'items = [1, 2, 3]\nprint(items[2])');

  assert.throws(() => parseGeminiExplanationResponse('not json'), /Unable to parse/);
  assert.throws(
    () =>
      parseGeminiExplanationResponse(
        JSON.stringify({ summary: 'Only summary', rootCause: '', debuggingTips: [] }),
      ),
    /incomplete/,
  );
});

test('explainPythonErrorWithGemini delegates to generator and returns structured tips', async () => {
  const explanation = await explainPythonErrorWithGemini(
    {
      code: 'total = "10" + 5',
      stderr: 'TypeError: can only concatenate str (not "int") to str',
      stdout: '',
    },
    async () =>
      JSON.stringify({
        summary: 'Python cannot directly add text ("10") and a number (5).',
        rootCause: 'On line 1, "10" is a string because of the quotes, while 5 is an integer.',
        debuggingTips: [
          'Remove quotes around "10" or convert it with int("10") before adding 5.',
          'If you want text instead, convert 5 with str(5).',
        ],
        fixedCode: 'total = int("10") + 5\nprint(total)',
      }),
  );

  assert.match(explanation.summary, /cannot directly add text/);
  assert.equal(explanation.debuggingTips.length, 2);
  assert.match(explanation.fixedCode || '', /int\("10"\)/);
});

test('formatGeminiApiError maps missing key, auth errors, and quota errors to helpful messages', () => {
  const missingKey = formatGeminiApiError(new Error('GEMINI_API_KEY is not set.'));
  assert.equal(missingKey.status, 503);
  assert.match(missingKey.message, /Settings > Secrets/);

  const authErr = formatGeminiApiError(new Error('PERMISSION_DENIED: 403'));
  assert.equal(authErr.status, 502);
  assert.match(authErr.message, /Settings > Secrets/);

  const quotaErr = formatGeminiApiError(new Error('RESOURCE_EXHAUSTED: 429'));
  assert.equal(quotaErr.status, 429);
  assert.match(quotaErr.message, /quota|rate limit/i);
});
