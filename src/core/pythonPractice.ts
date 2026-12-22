export interface PythonPracticeTemplate {
  id: string;
  title: string;
  category: string;
  description: string;
  code: string;
  stdin: string;
}

export interface PythonRunResult {
  ok: boolean;
  stdout: string;
  stderr: string;
  exitCode: number | null;
  timedOut: boolean;
  truncated: boolean;
  durationMs: number;
  blockedReason?: string;
}

export interface PythonPracticeSnippet {
  id: string;
  title: string;
  code: string;
  stdinText: string;
  updatedAt: string;
}

export const PYTHON_PRACTICE_LIMITS = {
  maxCodeLength: 16_000,
  maxStdinLength: 4_000,
  maxTitleLength: 80,
  maxOutputBytes: 32_768,
  timeoutMs: 2_500,
} as const;

export const PYTHON_PRACTICE_TEMPLATES: PythonPracticeTemplate[] = [
  {
    id: 'scratchpad',
    title: 'Hello & Math',
    category: '1. Basics',
    description: 'Variables, printing text, and simple math.',
    code: `# Try changing the numbers or adding your own print() line
name = "Alex"
scores = [85, 92, 78, 96]

average = sum(scores) / len(scores)
print(f"Hi {name}!")
print(f"Scores: {scores}")
print(f"Average score: {average:.1f}")
`,
    stdin: '',
  },
  {
    id: 'if-else',
    title: 'If / Else Decisions',
    category: '2. Decisions',
    description: 'Check conditions with if, elif, and else.',
    code: `score = 84

if score >= 90:
    grade = "A"
elif score >= 80:
    grade = "B"
else:
    grade = "Keep practicing"

print("Score:", score)
print("Result:", grade)
`,
    stdin: '',
  },
  {
    id: 'loops-lists',
    title: 'Loops & Lists',
    category: '3. Loops',
    description: 'Loop through a list and filter values.',
    code: `numbers = [3, 8, 12, 5, 19, 24]

evens = []
for n in numbers:
    if n % 2 == 0:
        evens.append(n)

print("All numbers:", numbers)
print("Even numbers:", evens)
`,
    stdin: '',
  },
  {
    id: 'functions-tests',
    title: 'Functions',
    category: '4. Functions',
    description: 'Write a reusable function with def and return.',
    code: `def double_points(points: int) -> int:
    return points * 2

for value in [5, 12, 20]:
    print(f"double_points({value}) = {double_points(value)}")
`,
    stdin: '',
  },
  {
    id: 'dicts-counter',
    title: 'Dictionaries',
    category: '5. Data',
    description: 'Count items cleanly using a dictionary.',
    code: `words = ["python", "sql", "python", "js", "python", "sql"]
counts = {}

for word in words:
    counts[word] = counts.get(word, 0) + 1

for lang, total in counts.items():
    print(f"{lang}: {total}")
`,
    stdin: '',
  },
  {
    id: 'interactive-input',
    title: 'Ask for Input',
    category: '6. Input',
    description: 'Read test lines using Python input().',
    code: `# Reads lines from the "Test Inputs" box on the right
coder_name = input().strip()
raw_scores = input().strip().split()
scores = [int(x) for x in raw_scores]

print(f"Learner: {coder_name}")
print(f"Total points: {sum(scores)}")
`,
    stdin: `Maya
10 25 18`,
  },
];

export function validatePythonPracticeInput(payload: {
  code: unknown;
  stdin?: unknown;
}): { ok: true; code: string; stdin: string } | { ok: false; error: string } {
  if (typeof payload.code !== 'string') {
    return { ok: false, error: 'Python code must be a string.' };
  }
  if (payload.code.trim().length === 0) {
    return { ok: false, error: 'Write some Python code before running.' };
  }
  if (payload.code.length > PYTHON_PRACTICE_LIMITS.maxCodeLength) {
    return {
      ok: false,
      error: `Code exceeds the ${PYTHON_PRACTICE_LIMITS.maxCodeLength.toLocaleString()} character limit.`,
    };
  }
  const stdin = payload.stdin === undefined || payload.stdin === null ? '' : payload.stdin;
  if (typeof stdin !== 'string') {
    return { ok: false, error: 'Program input must be a string.' };
  }
  if (stdin.length > PYTHON_PRACTICE_LIMITS.maxStdinLength) {
    return {
      ok: false,
      error: `Program input exceeds the ${PYTHON_PRACTICE_LIMITS.maxStdinLength.toLocaleString()} character limit.`,
    };
  }
  return { ok: true, code: payload.code, stdin };
}

export function validateSnippetInput(payload: {
  title: unknown;
  code: unknown;
  stdinText?: unknown;
}): { ok: true; title: string; code: string; stdinText: string } | { ok: false; error: string } {
  if (typeof payload.title !== 'string' || payload.title.trim().length === 0) {
    return { ok: false, error: 'Enter a title for your Python snippet.' };
  }
  const title = payload.title.trim();
  if (title.length > PYTHON_PRACTICE_LIMITS.maxTitleLength) {
    return {
      ok: false,
      error: `Snippet title must be ${PYTHON_PRACTICE_LIMITS.maxTitleLength} characters or fewer.`,
    };
  }
  const codeCheck = validatePythonPracticeInput({
    code: payload.code,
    stdin: payload.stdinText,
  });
  if (!codeCheck.ok) {
    return codeCheck;
  }
  return {
    ok: true,
    title,
    code: codeCheck.code,
    stdinText: codeCheck.stdin,
  };
}
