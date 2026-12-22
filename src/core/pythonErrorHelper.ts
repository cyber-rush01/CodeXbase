export interface PythonErrorFixSuggestion {
  label: string;
  patchedCode: string;
}

export interface PythonErrorHelp {
  errorType: string;
  lineNumber: number | null;
  codeLine: string | null;
  plainTitle: string;
  whatWentWrong: string;
  howToFixSteps: string[];
  exampleWrong?: string;
  exampleRight?: string;
  quickFix?: PythonErrorFixSuggestion;
  rawMessage: string;
}

function extractLineNumber(stderr: string): number | null {
  const practiceMatch = stderr.match(/File "<practice\.py>", line (\d+)/);
  if (practiceMatch) {
    return Number(practiceMatch[1]);
  }
  const genericMatch = stderr.match(/\bline (\d+)\b/);
  if (genericMatch) {
    return Number(genericMatch[1]);
  }
  return null;
}

function extractLastErrorLine(stderr: string): { errorType: string; detail: string } {
  const lines = stderr
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  for (let i = lines.length - 1; i >= 0; i -= 1) {
    const match = lines[i].match(/^([A-Za-z_][A-Za-z0-9_]*(?:Error|Exception)):\s*(.*)$/);
    if (match) {
      return { errorType: match[1], detail: match[2] || '' };
    }
  }
  return { errorType: 'Error', detail: lines[lines.length - 1] || 'Your Python code stopped with an error.' };
}

function levenshtein(a: string, b: string): number {
  const dp: number[][] = Array.from({ length: a.length + 1 }, () =>
    new Array<number>(b.length + 1).fill(0),
  );
  for (let i = 0; i <= a.length; i += 1) dp[i][0] = i;
  for (let j = 0; j <= b.length; j += 1) dp[0][j] = j;
  for (let i = 1; i <= a.length; i += 1) {
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost,
      );
    }
  }
  return dp[a.length][b.length];
}

function findDefinedNames(code: string): string[] {
  const names = new Set<string>([
    'print',
    'len',
    'range',
    'sum',
    'min',
    'max',
    'int',
    'str',
    'float',
    'list',
    'dict',
    'set',
    'tuple',
    'input',
    'sorted',
    'enumerate',
    'zip',
    'True',
    'False',
    'None',
  ]);
  const assignMatches = code.matchAll(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*(?::[^=]+)?=/gm);
  for (const m of assignMatches) names.add(m[1]);
  const defMatches = code.matchAll(/^\s*def\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)/gm);
  for (const m of defMatches) {
    names.add(m[1]);
    for (const arg of m[2].split(',')) {
      const argName = arg.split(':')[0]?.split('=')[0]?.trim();
      if (argName && /^[A-Za-z_][A-Za-z0-9_]*$/.test(argName)) {
        names.add(argName);
      }
    }
  }
  const forMatches = code.matchAll(/^\s*for\s+([A-Za-z_][A-Za-z0-9_]*)\s+in\b/gm);
  for (const m of forMatches) names.add(m[1]);
  return Array.from(names);
}

function replaceLineInCode(code: string, lineNumber: number, newLine: string): string {
  const lines = code.split('\n');
  if (lineNumber < 1 || lineNumber > lines.length) return code;
  lines[lineNumber - 1] = newLine;
  return lines.join('\n');
}

function findClosestName(missing: string, candidates: string[]): string | null {
  const maxDist = missing.length <= 1 ? 0 : missing.length <= 3 ? 1 : 2;
  let best: string | null = null;
  let bestDist = maxDist + 1;
  for (const candidate of candidates) {
    if (candidate === missing) continue;
    const dist = levenshtein(missing.toLowerCase(), candidate.toLowerCase());
    if (dist < bestDist) {
      bestDist = dist;
      best = candidate;
    }
  }
  return best;
}

export function analyzePythonError(stderr: string, code: string): PythonErrorHelp {
  const lines = code.split('\n');
  const lineNumber = extractLineNumber(stderr);
  const codeLine =
    lineNumber !== null && lineNumber >= 1 && lineNumber <= lines.length
      ? lines[lineNumber - 1]
      : null;
  const { errorType, detail } = extractLastErrorLine(stderr);
  const lineLabel = lineNumber ? ` on Line ${lineNumber}` : '';

  if (errorType === 'SyntaxError') {
    const trimmed = codeLine?.trim() ?? '';
    const looksLikeBlockHeader =
      /^(if|elif|else|for|while|def|class|try|except|finally)\b/.test(trimmed) &&
      !trimmed.endsWith(':');

    if (detail.includes("expected ':'") || looksLikeBlockHeader) {
      return {
        errorType,
        lineNumber,
        codeLine,
        plainTitle: `Missing colon ":"${lineLabel}`,
        whatWentWrong:
          'Python needs a colon (:) at the end of lines starting with if, elif, else, for, while, or def.',
        howToFixSteps: [
          `Go to${lineNumber ? ` line ${lineNumber}` : ' the highlighted line'} and add : at the very end.`,
          'Make sure the lines underneath are indented by 4 spaces.',
        ],
        exampleWrong: 'if score > 50',
        exampleRight: 'if score > 50:',
        quickFix:
          lineNumber && codeLine !== null
            ? {
                label: `Add ":" to Line ${lineNumber}`,
                patchedCode: replaceLineInCode(code, lineNumber, `${codeLine.replace(/\s+$/, '')}:`),
              }
            : undefined,
        rawMessage: stderr,
      };
    }

    if (detail.includes('Missing parentheses in call to')) {
      const printMatch = codeLine?.match(/^(\s*)print\s+(.+)$/);
      return {
        errorType,
        lineNumber,
        codeLine,
        plainTitle: `Missing parentheses in print()${lineLabel}`,
        whatWentWrong: 'In Python 3, print is a function, so what you want to print must be inside parentheses ().',
        howToFixSteps: [
          'Put parentheses around the value after print.',
          'Example: change print "hi" to print("hi").',
        ],
        exampleWrong: 'print "Hello"',
        exampleRight: 'print("Hello")',
        quickFix:
          lineNumber && printMatch
            ? {
                label: `Fix print() on Line ${lineNumber}`,
                patchedCode: replaceLineInCode(
                  code,
                  lineNumber,
                  `${printMatch[1]}print(${printMatch[2].trim()})`,
                ),
              }
            : undefined,
        rawMessage: stderr,
      };
    }

    if (detail.includes('unterminated string literal') || detail.includes('EOL while scanning string literal')) {
      return {
        errorType,
        lineNumber,
        codeLine,
        plainTitle: `Unclosed quote${lineLabel}`,
        whatWentWrong: 'A text string started with a quote (" or \') that was never closed on the same line.',
        howToFixSteps: [
          `Check${lineNumber ? ` line ${lineNumber}` : ' the line'} for a missing closing quote at the end of your text.`,
          'Make sure opening and closing quotes match ("..." or \'...\').',
        ],
        exampleWrong: 'name = "CodeXbase',
        exampleRight: 'name = "CodeXbase"',
        rawMessage: stderr,
      };
    }

    if (detail.includes('cannot assign to expression') || detail.includes('invalid syntax. Maybe you meant')) {
      const eqMatch = codeLine?.match(/^(\s*(?:if|elif|while)\b.+?)\s(?<![!<>=])=(?![=])\s*(.+)$/);
      return {
        errorType,
        lineNumber,
        codeLine,
        plainTitle: `Syntax mistake${lineLabel}`,
        whatWentWrong:
          'Python could not understand the punctuation on this line. A common cause is using = instead of == when comparing values, or missing a closing bracket ).',
        howToFixSteps: [
          'Use == (two equals signs) inside if/while checks, and = (one equals sign) to store a variable.',
          'Count your opening and closing parentheses ( ) and brackets [ ] to make sure they match.',
        ],
        exampleWrong: 'if x = 10:',
        exampleRight: 'if x == 10:',
        quickFix:
          lineNumber && eqMatch
            ? {
                label: `Change "=" to "==" on Line ${lineNumber}`,
                patchedCode: replaceLineInCode(code, lineNumber, `${eqMatch[1]} == ${eqMatch[2]}`),
              }
            : undefined,
        rawMessage: stderr,
      };
    }

    return {
      errorType,
      lineNumber,
      codeLine,
      plainTitle: `Syntax mistake${lineLabel}`,
      whatWentWrong:
        'Python found a typo in punctuation, quotes, brackets, or spelling so it could not read the line.',
      howToFixSteps: [
        `Look closely at${lineNumber ? ` line ${lineNumber}` : ' the highlighted line'} (and the line just above it).`,
        'Check for missing colons (:), unclosed quotes (" "), or missing parentheses ( ).',
      ],
      exampleWrong: 'for i in range(5\n    print(i)',
      exampleRight: 'for i in range(5):\n    print(i)',
      rawMessage: stderr,
    };
  }

  if (errorType === 'IndentationError' || errorType === 'TabError') {
    return {
      errorType,
      lineNumber,
      codeLine,
      plainTitle: `Spacing / indentation mistake${lineLabel}`,
      whatWentWrong:
        'Python uses spaces at the start of a line to know what code belongs inside an if, loop, or function.',
      howToFixSteps: [
        'Use 4 spaces for every level inside an if, for, while, or def block.',
        'Keep lines outside blocks lined up all the way to the left with 0 leading spaces.',
      ],
      exampleWrong: 'if True:\nprint("Hi")',
      exampleRight: 'if True:\n    print("Hi")',
      rawMessage: stderr,
    };
  }

  if (errorType === 'NameError') {
    const nameMatch = detail.match(/name '([^']+)' is not defined/);
    const missingName = nameMatch?.[1] || '';
    const suggestion = missingName ? findClosestName(missingName, findDefinedNames(code)) : null;

    let quickFix: PythonErrorFixSuggestion | undefined;
    if (suggestion && lineNumber && codeLine !== null) {
      const escaped = missingName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const updatedLine = codeLine.replace(new RegExp(`\\b${escaped}\\b`, 'g'), suggestion);
      if (updatedLine !== codeLine) {
        quickFix = {
          label: `Replace "${missingName}" with "${suggestion}" on Line ${lineNumber}`,
          patchedCode: replaceLineInCode(code, lineNumber, updatedLine),
        };
      }
    }

    return {
      errorType,
      lineNumber,
      codeLine,
      plainTitle: missingName
        ? `"${missingName}" is not defined${lineLabel}`
        : `Unknown variable or name${lineLabel}`,
      whatWentWrong: suggestion
        ? `Python doesn't recognize "${missingName}". Did you mean "${suggestion}"?`
        : `Python tried to use "${missingName || 'a variable'}", but it hasn't been created yet (or has a spelling/capitalization typo).`,
      howToFixSteps: [
        suggestion
          ? `Fix the spelling from "${missingName}" to "${suggestion}", or define ${missingName} = ... above line ${lineNumber ?? 'this line'}.`
          : `Create the variable first (for example: ${missingName || 'value'} = 0) before using it.`,
        'Remember Python is case-sensitive: Score and score are treated as different names.',
      ],
      exampleWrong: 'print(scors)',
      exampleRight: 'scores = [10, 20]\nprint(scores)',
      quickFix,
      rawMessage: stderr,
    };
  }

  if (errorType === 'ZeroDivisionError') {
    return {
      errorType,
      lineNumber,
      codeLine,
      plainTitle: `Cannot divide by zero${lineLabel}`,
      whatWentWrong: 'Math in Python cannot divide a number by 0 using / , // , or %.',
      howToFixSteps: [
        'Check the number or variable on the right side of / or // to make sure it is not 0.',
        'If it comes from user input or a list length, add an if divisor != 0: check before dividing.',
      ],
      exampleWrong: 'average = total / 0',
      exampleRight: 'if count != 0:\n    average = total / count',
      rawMessage: stderr,
    };
  }

  if (errorType === 'TypeError') {
    return {
      errorType,
      lineNumber,
      codeLine,
      plainTitle: `Value types don't match${lineLabel}`,
      whatWentWrong:
        detail.includes('can only concatenate str') || detail.includes('unsupported operand type')
          ? 'You tried to combine or do math on two incompatible types (for example, adding text "5" and number 2).'
          : 'A function or operator received a type of data it does not work with.',
      howToFixSteps: [
        'Use int(...) or float(...) if you want to do math with text, or str(...) / f-strings to join a number into text.',
        'Check how many arguments your function expects when you call it.',
      ],
      exampleWrong: 'print("Score: " + 10)',
      exampleRight: 'print(f"Score: {10}")',
      rawMessage: stderr,
    };
  }

  if (errorType === 'IndexError') {
    return {
      errorType,
      lineNumber,
      codeLine,
      plainTitle: `List index out of range${lineLabel}`,
      whatWentWrong: 'You asked for a position in a list that does not exist (remember Python counts from 0).',
      howToFixSteps: [
        'Remember a list with 3 items has valid positions 0, 1, and 2 (never 3).',
        'Use len(my_list) to check the length before accessing an index, or loop with for item in my_list:.',
      ],
      exampleWrong: 'items = [10, 20]\nprint(items[2])',
      exampleRight: 'items = [10, 20]\nprint(items[1])',
      rawMessage: stderr,
    };
  }

  if (errorType === 'KeyError') {
    return {
      errorType,
      lineNumber,
      codeLine,
      plainTitle: `Dictionary key not found${lineLabel}`,
      whatWentWrong: `The key ${detail || ''} is not inside your dictionary.`,
      howToFixSteps: [
        'Check spelling and quotes on the dictionary key.',
        'Use my_dict.get("key", 0) so Python returns a safe default instead of crashing when a key is missing.',
      ],
      exampleWrong: 'counts = {"python": 1}\nprint(counts["sql"])',
      exampleRight: 'counts = {"python": 1}\nprint(counts.get("sql", 0))',
      rawMessage: stderr,
    };
  }

  if (errorType === 'ValueError') {
    return {
      errorType,
      lineNumber,
      codeLine,
      plainTitle: `Invalid value conversion${lineLabel}`,
      whatWentWrong: 'A function received the right type (like text), but its content could not be converted (for example, int("abc")).',
      howToFixSteps: [
        'If converting input with int(...), make sure the Program Input box contains valid numbers.',
        'Check for extra spaces or words inside the value you are converting.',
      ],
      exampleWrong: 'age = int("twenty")',
      exampleRight: 'age = int("20")',
      rawMessage: stderr,
    };
  }

  if (errorType === 'EOFError') {
    return {
      errorType,
      lineNumber,
      codeLine,
      plainTitle: `Waiting for input() data${lineLabel}`,
      whatWentWrong: 'Your code called input(), but there were no more lines in the Program Input box.',
      howToFixSteps: [
        'Open the "Program Input" box on the right and type one line for each input() call in your code.',
        'Or replace input() with a test value directly while practicing (for example: name = "Maya").',
      ],
      exampleWrong: 'name = input()  # with empty input box',
      exampleRight: '# Type "Maya" in Program Input box, then run again',
      rawMessage: stderr,
    };
  }

  if (errorType === 'TimeoutError') {
    return {
      errorType,
      lineNumber,
      codeLine,
      plainTitle: 'Code took too long (possible infinite loop)',
      whatWentWrong: 'Python stopped your program after 2.5 seconds because a loop never finished.',
      howToFixSteps: [
        'Check any while loop to make sure its condition eventually becomes False (for example, count += 1).',
        'Check recursive functions to make sure they have a working base case that stops.',
      ],
      exampleWrong: 'n = 5\nwhile n > 0:\n    print(n)',
      exampleRight: 'n = 5\nwhile n > 0:\n    print(n)\n    n -= 1',
      rawMessage: stderr,
    };
  }

  if (errorType === 'SecurityError') {
    return {
      errorType,
      lineNumber,
      codeLine,
      plainTitle: 'Feature not allowed in Practice Lab',
      whatWentWrong: detail || 'This Python Practice space restricts system/file modules to keep the workspace safe.',
      howToFixSteps: [
        'Stick to standard learning modules like math, random, collections, itertools, functools, re, json, datetime, and statistics.',
        'Use print() and the Program Input box instead of reading/writing local files.',
      ],
      rawMessage: stderr,
    };
  }

  return {
    errorType,
    lineNumber,
    codeLine,
    plainTitle: `${errorType}${lineLabel}`,
    whatWentWrong: detail || 'Something went wrong while running your Python code.',
    howToFixSteps: [
      `Check${lineNumber ? ` line ${lineNumber}` : ' the error details below'} to see which expression failed.`,
      'Try printing intermediate values with print(...) to see what variables hold right before the error.',
    ],
    rawMessage: stderr,
  };
}
