import {
  AlertTriangle,
  ArrowRight,
  BookmarkPlus,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Code2,
  Copy,
  FilePlus2,
  Lightbulb,
  Play,
  RotateCcw,
  Sparkles,
  Terminal,
  Trash2,
  Wrench,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import type { GeminiErrorExplanation } from '../core/geminiErrorExplainer';
import { analyzePythonError, type PythonErrorHelp } from '../core/pythonErrorHelper';
import {
  PYTHON_QUICK_BLOCKS,
  insertPythonBlockAtCursor,
  type PythonQuickBlock,
} from '../core/pythonLabHelpers';
import {
  PYTHON_PRACTICE_LIMITS,
  PYTHON_PRACTICE_TEMPLATES,
  type PythonPracticeSnippet,
  type PythonPracticeTemplate,
  type PythonRunResult,
} from '../core/pythonPractice';
import { api } from './api';
import { InlineSpinner } from './MotionPrimitives';

interface PythonPlaygroundViewProps {
  onOpenPythonLessons: () => void;
}

const DEFAULT_TEMPLATE = PYTHON_PRACTICE_TEMPLATES[0];

export function PythonPlaygroundView({ onOpenPythonLessons }: PythonPlaygroundViewProps) {
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(DEFAULT_TEMPLATE.id);
  const [activeSnippetId, setActiveSnippetId] = useState<string | null>(null);
  const [snippetTitle, setSnippetTitle] = useState<string>(DEFAULT_TEMPLATE.title);
  const [code, setCode] = useState<string>(DEFAULT_TEMPLATE.code);
  const [stdinText, setStdinText] = useState<string>(DEFAULT_TEMPLATE.stdin);
  const [drawerTab, setDrawerTab] = useState<'saved' | 'inputs'>('saved');

  const [running, setRunning] = useState(false);
  const [runResult, setRunResult] = useState<PythonRunResult | null>(null);
  const [runError, setRunError] = useState<string | null>(null);
  const [showRawError, setShowRawError] = useState(false);
  const [fixAppliedBanner, setFixAppliedBanner] = useState<string | null>(null);

  const [explainingError, setExplainingError] = useState(false);
  const [aiExplanation, setAiExplanation] = useState<GeminiErrorExplanation | null>(null);
  const [aiExplainError, setAiExplainError] = useState<string | null>(null);

  const [snippets, setSnippets] = useState<PythonPracticeSnippet[]>([]);
  const [loadingSnippets, setLoadingSnippets] = useState(true);
  const [savingSnippet, setSavingSnippet] = useState(false);
  const [saveNotice, setSaveNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const editorRef = useRef<HTMLTextAreaElement | null>(null);
  const gutterRef = useRef<HTMLDivElement | null>(null);
  const explainRequestIdRef = useRef(0);

  useEffect(() => {
    let active = true;
    api
      .getPythonSnippets()
      .then((res) => {
        if (active) {
          setSnippets(res.snippets || []);
        }
      })
      .catch(() => {
        // Non-blocking: editor remains immediately usable even if snippet list fails to load
      })
      .finally(() => {
        if (active) setLoadingSnippets(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const lineCount = useMemo(() => Math.max(12, code.split('\n').length), [code]);
  const lineNumbers = useMemo(
    () => Array.from({ length: lineCount }, (_, idx) => idx + 1),
    [lineCount],
  );

  const activeTemplate = useMemo(
    () => PYTHON_PRACTICE_TEMPLATES.find((t) => t.id === selectedTemplateId) || DEFAULT_TEMPLATE,
    [selectedTemplateId],
  );

  const errorHelp: PythonErrorHelp | null = useMemo(() => {
    if (runError) {
      return analyzePythonError(runError, code);
    }
    if (runResult && !runResult.ok) {
      return analyzePythonError(runResult.stderr || 'Your Python code stopped with an error.', code);
    }
    return null;
  }, [runError, runResult, code]);

  const codeUsesInput = useMemo(() => /\binput\s*\(/.test(code), [code]);

  const resetAiExplanation = () => {
    explainRequestIdRef.current += 1;
    setExplainingError(false);
    setAiExplanation(null);
    setAiExplainError(null);
  };

  const executeCode = async (sourceCode: string, inputLines: string) => {
    resetAiExplanation();
    setRunning(true);
    setRunError(null);
    setShowRawError(false);
    setFixAppliedBanner(null);
    try {
      const res = await api.runPythonPractice(sourceCode, inputLines);
      setRunResult(res);
      if (!res.ok && res.stderr.includes('EOFError')) {
        setDrawerTab('inputs');
      }
    } catch (err) {
      setRunError(err instanceof Error ? err.message : 'Could not run Python code.');
    } finally {
      setRunning(false);
    }
  };

  const handleRunPython = () => {
    void executeCode(code, stdinText);
  };

  const handleExplainError = async () => {
    if (!errorHelp) return;
    const stderrText = errorHelp.rawMessage.trim();
    if (!stderrText) return;

    const requestId = explainRequestIdRef.current + 1;
    explainRequestIdRef.current = requestId;
    setExplainingError(true);
    setAiExplainError(null);

    try {
      const explanation = await api.explainPythonError({
        code,
        stderr: stderrText,
        stdout: runResult?.stdout ?? '',
      });
      if (explainRequestIdRef.current === requestId) {
        setAiExplanation(explanation);
      }
    } catch (err) {
      if (explainRequestIdRef.current === requestId) {
        setAiExplanation(null);
        setAiExplainError(
          err instanceof Error ? err.message : 'Could not get an AI explanation right now.',
        );
      }
    } finally {
      if (explainRequestIdRef.current === requestId) {
        setExplainingError(false);
      }
    }
  };

  const handleApplyAiFix = async () => {
    if (!aiExplanation?.fixedCode) return;
    const patched = aiExplanation.fixedCode;
    setCode(patched);
    setRunError(null);
    setShowRawError(false);
    await executeCode(patched, stdinText);
    setFixAppliedBanner('Applied suggested debugging fix and re-ran your code.');
  };

  const handleApplyQuickFix = async () => {
    if (!errorHelp?.quickFix) return;
    const patched = errorHelp.quickFix.patchedCode;
    const fixLabel = errorHelp.quickFix.label;
    setCode(patched);
    setRunError(null);
    setShowRawError(false);
    await executeCode(patched, stdinText);
    setFixAppliedBanner(`Applied fix: ${fixLabel}`);
  };

  const handleClearError = () => {
    resetAiExplanation();
    setRunResult(null);
    setRunError(null);
    setShowRawError(false);
    setFixAppliedBanner(null);
    editorRef.current?.focus();
  };

  const handleJumpToLine = (targetLine: number) => {
    const editor = editorRef.current;
    if (!editor) return;
    const lines = code.split('\n');
    const clamped = Math.max(1, Math.min(targetLine, lines.length));
    let startOffset = 0;
    for (let i = 0; i < clamped - 1; i += 1) {
      startOffset += lines[i].length + 1;
    }
    const endOffset = startOffset + lines[clamped - 1].length;
    editor.focus();
    editor.setSelectionRange(startOffset, endOffset);
  };

  const handleSelectTemplate = (template: PythonPracticeTemplate) => {
    resetAiExplanation();
    setSelectedTemplateId(template.id);
    setActiveSnippetId(null);
    setSnippetTitle(template.title);
    setCode(template.code);
    setStdinText(template.stdin);
    if (template.stdin.length > 0 || /\binput\s*\(/.test(template.code)) {
      setDrawerTab('inputs');
    }
    setRunResult(null);
    setRunError(null);
    setShowRawError(false);
    setFixAppliedBanner(null);
    setSaveNotice(null);
  };

  const handleResetEditor = () => {
    resetAiExplanation();
    setCode(activeTemplate.code);
    setStdinText(activeTemplate.stdin);
    setRunResult(null);
    setRunError(null);
    setShowRawError(false);
    setFixAppliedBanner(null);
    setSaveNotice(null);
  };

  const handleNewBlank = () => {
    resetAiExplanation();
    setSelectedTemplateId('scratchpad');
    setActiveSnippetId(null);
    setSnippetTitle('My Python Practice');
    setCode('print("Hello, Python!")\n');
    setStdinText('');
    setRunResult(null);
    setRunError(null);
    setShowRawError(false);
    setFixAppliedBanner(null);
    setSaveNotice(null);
    editorRef.current?.focus();
  };

  const handleInsertQuickBlock = (block: PythonQuickBlock) => {
    const editor = editorRef.current;
    const start = editor ? editor.selectionStart : code.length;
    const end = editor ? editor.selectionEnd : code.length;
    const { nextCode, nextCursor } = insertPythonBlockAtCursor(code, start, end, block.snippet);
    setCode(nextCode);
    window.requestAnimationFrame(() => {
      if (editorRef.current) {
        editorRef.current.focus();
        editorRef.current.setSelectionRange(nextCursor, nextCursor);
      }
    });
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable in restricted contexts
    }
  };

  const handleSaveSnippet = async () => {
    setSavingSnippet(true);
    setSaveNotice(null);
    try {
      const res = await api.savePythonSnippet({
        id: activeSnippetId ?? undefined,
        title: snippetTitle,
        code,
        stdinText,
      });
      setSnippets(res.snippets);
      setActiveSnippetId(res.snippet.id);
      setSnippetTitle(res.snippet.title);
      setSaveNotice({ ok: true, text: `Saved "${res.snippet.title}".` });
    } catch (err) {
      setSaveNotice({
        ok: false,
        text: err instanceof Error ? err.message : 'Unable to save script.',
      });
    } finally {
      setSavingSnippet(false);
    }
  };

  const handleLoadSnippet = (snippet: PythonPracticeSnippet) => {
    resetAiExplanation();
    setActiveSnippetId(snippet.id);
    setSnippetTitle(snippet.title);
    setCode(snippet.code);
    setStdinText(snippet.stdinText);
    if (snippet.stdinText.length > 0 || /\binput\s*\(/.test(snippet.code)) {
      setDrawerTab('inputs');
    }
    setRunResult(null);
    setRunError(null);
    setShowRawError(false);
    setFixAppliedBanner(null);
    setSaveNotice(null);
  };

  const handleDeleteSnippet = async (snippet: PythonPracticeSnippet) => {
    try {
      const res = await api.deletePythonSnippet(snippet.id);
      setSnippets(res.snippets);
      if (activeSnippetId === snippet.id) {
        setActiveSnippetId(null);
      }
      setSaveNotice({ ok: true, text: `Deleted "${snippet.title}".` });
    } catch (err) {
      setSaveNotice({
        ok: false,
        text: err instanceof Error ? err.message : 'Unable to delete script.',
      });
    }
  };

  const handleEditorKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      if (!running) {
        handleRunPython();
      }
      return;
    }

    if (e.key === 'Tab') {
      e.preventDefault();
      const target = e.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const nextValue = `${code.slice(0, start)}    ${code.slice(end)}`;
      setCode(nextValue);
      window.requestAnimationFrame(() => {
        if (editorRef.current) {
          editorRef.current.selectionStart = start + 4;
          editorRef.current.selectionEnd = start + 4;
        }
      });
    }
  };

  const handleEditorScroll = () => {
    if (editorRef.current && gutterRef.current) {
      gutterRef.current.scrollTop = editorRef.current.scrollTop;
    }
  };

  const formatTimestamp = (iso: string) => {
    const parsed = new Date(iso);
    if (Number.isNaN(parsed.getTime())) return '';
    return parsed.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  };

  return (
    <div
      data-testid="python-playground-view"
      className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6 sm:py-10 space-y-6"
    >
      {/* Simple, Calm Header */}
      <header className="flex flex-col gap-4 border-b border-zinc-200 pb-5 sm:flex-row sm:items-end sm:justify-between dark:border-[#3F5859]/60">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#D11936] dark:text-[#E84366]">
            Python Practice
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-zinc-950 sm:text-3xl text-balance dark:text-zinc-100">
            Python Lab
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-zinc-600 dark:text-[#90A7A8]">
            Write Python on the left, click <strong className="font-semibold text-zinc-900 dark:text-zinc-100">Run Code</strong>, and see what it prints on the right. Mistakes include plain-English steps to fix them.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleNewBlank}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 hover:text-zinc-950 dark:border-[#3F5859] dark:bg-[#10181A] dark:text-zinc-200 dark:hover:bg-[#182528] cursor-pointer whitespace-nowrap"
          >
            <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />
            Start Blank
          </button>
          <button
            type="button"
            onClick={onOpenPythonLessons}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#D11936] hover:bg-zinc-50 dark:border-[#3F5859] dark:bg-[#10181A] dark:text-[#E84366] dark:hover:bg-[#182528] cursor-pointer whitespace-nowrap"
          >
            Python Lessons
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Anchored Starter Examples Strip */}
      <section
        aria-labelledby="python-examples-heading"
        className="flex flex-col gap-3 rounded-xl border border-zinc-200 bg-white px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between dark:border-[#3F5859]/60 dark:bg-[#080D0F]"
      >
        <div className="flex flex-wrap items-center gap-2">
          <span
            id="python-examples-heading"
            className="mr-1 text-xs font-semibold text-zinc-600 dark:text-[#C8D5D6]"
          >
            Examples:
          </span>
          <div role="group" aria-label="Python Starter Examples" className="flex flex-wrap items-center gap-1.5">
            {PYTHON_PRACTICE_TEMPLATES.map((template) => {
              const isSelected = selectedTemplateId === template.id && !activeSnippetId;
              return (
                <button
                  key={template.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => handleSelectTemplate(template)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-[#D11936] bg-[#D11936]/10 font-semibold text-[#D11936] dark:border-[#C02042] dark:bg-[#340F15] dark:text-[#E84366]'
                      : 'border-zinc-200 bg-zinc-50 text-zinc-700 hover:border-zinc-300 hover:bg-white dark:border-[#3F5859]/60 dark:bg-[#10181A] dark:text-[#C8D5D6] dark:hover:border-[#90A7A8]/70 dark:hover:bg-[#182528]'
                  }`}
                >
                  {template.title}
                </button>
              );
            })}
          </div>
        </div>

        <p className="text-xs text-zinc-500 dark:text-[#90A7A8]">
          {activeSnippetId ? `Saved script: ${snippetTitle}` : activeTemplate.description}
        </p>
      </section>

      {/* Balanced Two-Column Practice Studio */}
      <div className="grid gap-6 lg:grid-cols-12 lg:items-stretch">
        {/* Left: Interactive Python Code Studio */}
        <section
          aria-label="Your Python Code"
          className="flex min-w-0 flex-col justify-between rounded-xl border border-zinc-200 bg-white p-5 sm:p-6 dark:border-[#3F5859]/60 dark:bg-[#080D0F] lg:col-span-7 space-y-4"
        >
          <div className="space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 pb-3.5 dark:border-[#3F5859]/60">
              <div className="flex items-center gap-2.5 min-w-0">
                <Code2 className="h-4 w-4 shrink-0 text-[#D11936] dark:text-[#E84366]" aria-hidden="true" />
                <h2 className="font-display text-sm font-bold text-zinc-950 dark:text-zinc-100">
                  Your Python Code
                </h2>
                <span className="font-mono text-[11px] text-zinc-400 tabular-nums dark:text-[#90A7A8]">
                  {code.split('\n').length} lines · {code.length} chars
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyCode}
                  aria-label="Copy Python code"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-[#3F5859] dark:bg-[#10181A] dark:text-zinc-200 dark:hover:bg-[#182528] cursor-pointer whitespace-nowrap"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
                <button
                  type="button"
                  onClick={handleResetEditor}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-[#3F5859] dark:bg-[#10181A] dark:text-zinc-200 dark:hover:bg-[#182528] cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Reset
                </button>
                <button
                  type="button"
                  disabled={running}
                  onClick={handleRunPython}
                  data-testid="run-python-btn"
                  className="tactile-press btn-sheen inline-flex items-center gap-2 rounded-lg bg-[#D11936] dark:bg-[#C02042] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#B91530] dark:hover:bg-[#90132F] transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  {running ? <InlineSpinner className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" aria-hidden="true" />}
                  {running ? 'Running...' : 'Run Code'}
                </button>
              </div>
            </div>

            {/* Quick Beginner Building Blocks */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[11px] font-semibold uppercase tracking-wide text-zinc-500 dark:text-[#90A7A8]">
                Insert:
              </span>
              {PYTHON_QUICK_BLOCKS.map((block) => (
                <button
                  key={block.id}
                  type="button"
                  title={block.hint}
                  onClick={() => handleInsertQuickBlock(block)}
                  className="rounded-md border border-zinc-200 bg-zinc-50 px-2.5 py-1 font-mono text-[11px] font-medium text-zinc-700 hover:border-[#D11936] hover:bg-white hover:text-[#D11936] dark:border-[#3F5859] dark:bg-[#10181A] dark:text-[#C8D5D6] dark:hover:border-[#C02042] dark:hover:bg-[#182528] dark:hover:text-[#E84366] cursor-pointer whitespace-nowrap transition-colors"
                >
                  {block.label}
                </button>
              ))}
            </div>

            <div>
              <label htmlFor="python-lab-editor" className="sr-only">
                Python Practice Code Editor
              </label>
              <div className="flex overflow-hidden rounded-lg border border-zinc-800 bg-[#09090B] dark:bg-[#020103] focus-within:border-[#D11936] dark:border-[#3F5859] dark:focus-within:border-[#E11D48]">
                <div
                  ref={gutterRef}
                  aria-hidden="true"
                  className="select-none overflow-hidden border-r border-zinc-800/90 bg-[#101014] px-2.5 py-3.5 text-right font-mono text-xs leading-6 text-zinc-500 tabular-nums"
                >
                  {lineNumbers.map((num) => {
                    const isErrorLine = errorHelp?.lineNumber === num;
                    return (
                      <div
                        key={num}
                        className={
                          isErrorLine
                            ? 'rounded bg-rose-500/25 px-1 font-bold text-rose-300'
                            : 'px-1'
                        }
                      >
                        {num}
                      </div>
                    );
                  })}
                </div>
                <textarea
                  ref={editorRef}
                  id="python-lab-editor"
                  data-testid="python-lab-editor"
                  rows={15}
                  spellCheck={false}
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  onKeyDown={handleEditorKeyDown}
                  onScroll={handleEditorScroll}
                  placeholder="# Type your Python code here..."
                  className="code-editor min-h-[360px] w-full resize-y bg-transparent px-4 py-3.5 font-mono text-sm leading-6 text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
                />
              </div>
              <p className="mt-1.5 text-[11px] text-zinc-500 dark:text-[#90A7A8]">
                Shortcut: press <span className="font-mono font-semibold text-zinc-700 dark:text-[#C8D5D6]">Ctrl + Enter</span> (or <span className="font-mono font-semibold text-zinc-700 dark:text-[#C8D5D6]">⌘ + Enter</span>) to run · <span className="font-mono font-semibold text-zinc-700 dark:text-[#C8D5D6]">Tab</span> indents 4 spaces
              </p>
            </div>
          </div>

          {/* Save Practice Script Bar */}
          <div className="border-t border-zinc-100 pt-4 dark:border-[#3F5859]/60">
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-end">
              <div className="min-w-0 flex-1">
                <label
                  htmlFor="python-snippet-title"
                  className="block text-xs font-medium text-zinc-600 dark:text-[#90A7A8]"
                >
                  Script name (save to keep this code for later)
                </label>
                <input
                  id="python-snippet-title"
                  type="text"
                  maxLength={PYTHON_PRACTICE_LIMITS.maxTitleLength}
                  value={snippetTitle}
                  onChange={(e) => setSnippetTitle(e.target.value)}
                  placeholder="Give your script a name"
                  className="mt-1 w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-[#D11936] focus:bg-white focus:outline-none dark:border-[#3F5859] dark:bg-[#10181A] dark:text-zinc-100 dark:focus:border-[#C02042] dark:focus:bg-[#05090A]"
                />
              </div>
              <button
                type="button"
                disabled={savingSnippet}
                onClick={handleSaveSnippet}
                data-testid="save-python-snippet-btn"
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-4 py-2 text-xs font-semibold text-zinc-900 hover:bg-zinc-50 dark:border-[#3F5859] dark:bg-[#10181A] dark:text-zinc-100 dark:hover:bg-[#182528] cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                <BookmarkPlus className="h-3.5 w-3.5 text-[#D11936] dark:text-[#E84366]" aria-hidden="true" />
                {savingSnippet
                  ? 'Saving...'
                  : activeSnippetId
                    ? 'Update Saved'
                    : 'Save Code'}
              </button>
            </div>

            {saveNotice && (
              <p
                role={saveNotice.ok ? 'status' : 'alert'}
                className={`mt-2 text-xs font-medium ${
                  saveNotice.ok
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-rose-700 dark:text-rose-400'
                }`}
              >
                {saveNotice.text}
              </p>
            )}
          </div>
        </section>

        {/* Right: Output Coach + Unified Saved Code / Test Inputs Drawer */}
        <div className="flex min-w-0 flex-col gap-5 lg:col-span-5">
          {/* Output & Error Helper Card */}
          <section
            aria-label="Your Output"
            className="flex flex-1 flex-col rounded-xl border border-zinc-200 bg-white p-5 sm:p-6 dark:border-[#3F5859]/60 dark:bg-[#080D0F]"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 pb-3.5 dark:border-[#3F5859]/60">
              <div className="flex items-center gap-2">
                <Terminal className="h-4 w-4 text-[#D11936] dark:text-[#E84366]" aria-hidden="true" />
                <h2 className="font-display text-sm font-bold text-zinc-950 dark:text-zinc-100">
                  Your Output
                </h2>
              </div>

              <div className="flex items-center gap-3">
                {running ? (
                  <span className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-zinc-600 dark:text-[#C8D5D6]">
                    <InlineSpinner className="h-3 w-3" />
                    Running...
                  </span>
                ) : errorHelp ? (
                  <span
                    data-testid="python-run-status"
                    className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-rose-700 dark:text-rose-400"
                  >
                    <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                    Needs a fix
                  </span>
                ) : runResult ? (
                  <span
                    data-testid="python-run-status"
                    className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold tabular-nums text-emerald-700 dark:text-emerald-400"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Success · {runResult.durationMs}ms
                  </span>
                ) : (
                  <span className="font-mono text-xs text-zinc-500 dark:text-[#90A7A8]">Ready</span>
                )}

                {(runResult || runError) && (
                  <button
                    type="button"
                    onClick={handleClearError}
                    className="text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:text-[#90A7A8] dark:hover:text-zinc-100 cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>

            {fixAppliedBanner && (
              <div
                role="status"
                className="mt-3 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-900 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-200"
              >
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                <span>{fixAppliedBanner}</span>
              </div>
            )}

            {/* Friendly Error Help View */}
            {errorHelp ? (
              <div className="mt-4 space-y-3" data-testid="python-error-help">
                <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-4 text-zinc-900 dark:border-rose-900/60 dark:bg-rose-950/25 dark:text-zinc-100">
                  <div className="flex items-start gap-2.5">
                    <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-[#D11936] dark:text-[#E84366]" aria-hidden="true" />
                    <div className="min-w-0 flex-1 space-y-2.5">
                      <div>
                        <h3 className="font-display text-sm font-bold text-zinc-950 dark:text-zinc-100">
                          {errorHelp.plainTitle}
                        </h3>
                        <p className="mt-1 text-xs leading-relaxed text-zinc-700 dark:text-[#C8D5D6]">
                          {errorHelp.whatWentWrong}
                        </p>
                      </div>

                      {errorHelp.lineNumber !== null && errorHelp.codeLine !== null && (
                        <div className="overflow-x-auto rounded-lg border border-rose-200/80 bg-[#09090B] dark:bg-[#020103] px-3 py-2 font-mono text-xs text-rose-200 dark:border-rose-900/60">
                          <span className="mr-2.5 text-rose-400">Line {errorHelp.lineNumber}:</span>
                          <span>{errorHelp.codeLine || '(empty line)'}</span>
                        </div>
                      )}

                      <div>
                        <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                          How to clear this error:
                        </p>
                        <ol className="mt-1.5 list-decimal space-y-1 pl-4 text-xs leading-relaxed text-zinc-700 dark:text-[#C8D5D6]">
                          {errorHelp.howToFixSteps.map((step, idx) => (
                            <li key={idx}>{step}</li>
                          ))}
                        </ol>
                      </div>

                      {errorHelp.exampleWrong && errorHelp.exampleRight && (
                        <div className="grid gap-2 rounded-lg border border-zinc-200/80 bg-white/90 p-3 font-mono text-[11px] dark:border-[#3F5859]/60 dark:bg-[#0C1315]">
                          <div className="text-rose-700 dark:text-rose-400">
                            <span className="font-sans font-semibold">Mistake: </span>
                            <span className="whitespace-pre-wrap">{errorHelp.exampleWrong}</span>
                          </div>
                          <div className="text-emerald-700 dark:text-emerald-400">
                            <span className="font-sans font-semibold">Working: </span>
                            <span className="whitespace-pre-wrap">{errorHelp.exampleRight}</span>
                          </div>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {errorHelp.quickFix && (
                          <button
                            type="button"
                            onClick={handleApplyQuickFix}
                            data-testid="apply-python-fix-btn"
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#D11936] dark:bg-[#C02042] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#B91530] dark:hover:bg-[#90132F] cursor-pointer"
                          >
                            <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
                            {errorHelp.quickFix.label}
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={explainingError}
                          onClick={handleExplainError}
                          data-testid="explain-python-error-btn"
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#D11936]/35 bg-white px-3 py-1.5 text-xs font-semibold text-[#D11936] hover:bg-[#D11936]/5 dark:border-[#90132F] dark:bg-[#10181A] dark:text-[#E84366] dark:hover:bg-[#182528] cursor-pointer disabled:opacity-60"
                        >
                          {explainingError ? (
                            <InlineSpinner className="h-3.5 w-3.5" />
                          ) : (
                            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          {explainingError ? 'Explaining...' : 'Explain Error'}
                        </button>
                        {errorHelp.lineNumber !== null && (
                          <button
                            type="button"
                            onClick={() => handleJumpToLine(errorHelp.lineNumber!)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-800 hover:bg-zinc-50 dark:border-[#3F5859] dark:bg-[#10181A] dark:text-zinc-100 dark:hover:bg-[#182528] cursor-pointer"
                          >
                            Jump to Line {errorHelp.lineNumber}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={handleClearError}
                          data-testid="clear-python-error-btn"
                          className="inline-flex items-center gap-1 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-[#3F5859] dark:bg-[#10181A] dark:text-zinc-200 dark:hover:bg-[#182528] cursor-pointer"
                        >
                          Clear Error
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Gemini AI Debugging Explanation */}
                {aiExplainError && (
                  <div
                    role="alert"
                    data-testid="python-ai-error"
                    className="rounded-xl border border-amber-200 bg-amber-50/80 p-3.5 text-xs leading-relaxed text-amber-950 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-200"
                  >
                    <p className="font-semibold">Could not load AI explanation</p>
                    <p className="mt-1">{aiExplainError}</p>
                  </div>
                )}

                {aiExplanation && (
                  <div
                    data-testid="python-ai-explanation"
                    className="rounded-xl border border-zinc-200 bg-zinc-50/90 p-4 text-zinc-900 dark:border-[#3F5859] dark:bg-[#0C1315] dark:text-zinc-100 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Sparkles className="h-4 w-4 shrink-0 text-[#D11936] dark:text-[#E84366]" aria-hidden="true" />
                        <h4 className="font-display text-sm font-bold text-zinc-950 dark:text-zinc-100">
                          AI Debugging Tips
                        </h4>
                      </div>
                      <button
                        type="button"
                        onClick={() => setAiExplanation(null)}
                        className="text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:text-[#90A7A8] dark:hover:text-zinc-100 cursor-pointer"
                      >
                        Hide
                      </button>
                    </div>

                    <p className="text-xs font-medium leading-relaxed text-zinc-900 dark:text-zinc-100">
                      {aiExplanation.summary}
                    </p>

                    <div className="rounded-lg border border-zinc-200 bg-white p-3 text-xs leading-relaxed text-zinc-700 dark:border-[#3F5859] dark:bg-[#05090A] dark:text-[#C8D5D6]">
                      <span className="font-semibold text-zinc-950 dark:text-zinc-100">
                        Why it happened:{' '}
                      </span>
                      {aiExplanation.rootCause}
                    </div>

                    <div>
                      <p className="text-xs font-semibold text-zinc-950 dark:text-zinc-100">
                        Debugging tips:
                      </p>
                      <ol className="mt-1.5 list-decimal space-y-1.5 pl-4 text-xs leading-relaxed text-zinc-700 dark:text-[#C8D5D6]">
                        {aiExplanation.debuggingTips.map((tip, idx) => (
                          <li key={idx}>{tip}</li>
                        ))}
                      </ol>
                    </div>

                    {aiExplanation.fixedCode && (
                      <div className="space-y-2 pt-1">
                        <p className="text-xs font-semibold text-zinc-950 dark:text-zinc-100">
                          Suggested working code:
                        </p>
                        <pre className="overflow-x-auto rounded-lg border border-zinc-800 bg-[#09090B] dark:bg-[#020103] p-3 font-mono text-xs leading-relaxed text-emerald-300 whitespace-pre-wrap break-words">
                          {aiExplanation.fixedCode}
                        </pre>
                        <button
                          type="button"
                          onClick={handleApplyAiFix}
                          data-testid="apply-ai-fix-btn"
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#D11936] dark:bg-[#C02042] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#B91530] dark:hover:bg-[#90132F] cursor-pointer"
                        >
                          <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
                          Use This Fix &amp; Run
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* Printed output before the crash, if any */}
                {runResult && runResult.stdout.length > 0 && (
                  <div className="rounded-lg border border-zinc-800 bg-[#09090B] dark:bg-[#020103] p-3.5 font-mono text-xs">
                    <p className="mb-1.5 text-[11px] font-sans font-medium text-zinc-400">
                      Printed before error:
                    </p>
                    <pre className="whitespace-pre-wrap break-words text-emerald-300">
                      {runResult.stdout}
                    </pre>
                  </div>
                )}

                {/* Collapsible raw traceback for advanced learners */}
                <div>
                  <button
                    type="button"
                    aria-expanded={showRawError}
                    onClick={() => setShowRawError((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:text-[#90A7A8] dark:hover:text-zinc-100 cursor-pointer"
                  >
                    {showRawError ? (
                      <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    {showRawError ? 'Hide raw Python error' : 'Show raw Python error'}
                  </button>

                  {showRawError && (
                    <pre
                      data-testid="python-stderr"
                      role="alert"
                      className="mt-2 overflow-x-auto rounded-lg border border-zinc-800 bg-[#09090B] dark:bg-[#020103] p-3.5 font-mono text-xs leading-relaxed text-rose-400 whitespace-pre-wrap break-words"
                    >
                      {errorHelp.rawMessage}
                    </pre>
                  )}
                </div>
              </div>
            ) : (
              <div className="mt-4 flex-1 rounded-lg border border-zinc-800 bg-[#09090B] dark:bg-[#020103] p-4 font-mono text-xs leading-relaxed text-zinc-100 min-h-[210px]">
                {!runResult ? (
                  <div className="font-sans space-y-2.5 text-xs text-zinc-400">
                    <p className="font-semibold text-zinc-200">
                      How to practice here:
                    </p>
                    <ol className="list-decimal space-y-1.5 pl-4">
                      <li>Pick an example above or tap an <span className="font-mono text-zinc-200">+ Insert</span> block.</li>
                      <li>Edit the code on the left to experiment.</li>
                      <li>Click <strong className="text-zinc-100">Run Code</strong> (or press <span className="font-mono text-zinc-200">Ctrl/⌘ + Enter</span>) to see results here.</li>
                    </ol>
                  </div>
                ) : runResult.stdout.length > 0 ? (
                  <pre
                    data-testid="python-stdout"
                    className="whitespace-pre-wrap break-words text-emerald-300"
                  >
                    {runResult.stdout}
                  </pre>
                ) : (
                  <p className="font-sans text-xs text-zinc-400">
                    Your code ran with no errors, and didn&apos;t print anything yet. Add{' '}
                    <code className="font-mono text-zinc-200">print(...)</code> to display values here.
                  </p>
                )}
              </div>
            )}
          </section>

          {/* Unified Tabbed Workspace Drawer: Saved Code & Test Inputs */}
          <section
            aria-label="Saved Code and Test Inputs"
            className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-[#3F5859]/60 dark:bg-[#080D0F]"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 pb-3 dark:border-[#3F5859]/60">
              <div role="tablist" aria-label="Python Lab Workspace Drawer" className="flex items-center gap-1 rounded-lg bg-zinc-100 p-1 dark:bg-[#10181A]">
                <button
                  type="button"
                  role="tab"
                  aria-selected={drawerTab === 'saved'}
                  onClick={() => setDrawerTab('saved')}
                  className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    drawerTab === 'saved'
                      ? 'bg-white text-[#D11936] shadow-xs dark:bg-[#05090A] dark:text-[#E84366]'
                      : 'text-zinc-600 hover:text-zinc-950 dark:text-[#C8D5D6] dark:hover:text-white'
                  }`}
                >
                  Saved Code ({snippets.length})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={drawerTab === 'inputs'}
                  onClick={() => setDrawerTab('inputs')}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    drawerTab === 'inputs'
                      ? 'bg-white text-[#D11936] shadow-xs dark:bg-[#05090A] dark:text-[#E84366]'
                      : 'text-zinc-600 hover:text-zinc-950 dark:text-[#C8D5D6] dark:hover:text-white'
                  }`}
                >
                  Test Inputs (input())
                  {(codeUsesInput || stdinText.trim().length > 0) && (
                    <span className="h-1.5 w-1.5 rounded-full bg-[#D11936] dark:bg-[#C02042]" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            {drawerTab === 'saved' ? (
              <div data-testid="saved-python-snippets" className="pt-3">
                {loadingSnippets ? (
                  <p className="text-xs text-zinc-500 dark:text-[#90A7A8]">Loading saved code...</p>
                ) : snippets.length === 0 ? (
                  <p className="text-xs leading-relaxed text-zinc-500 dark:text-[#90A7A8]">
                    Nothing saved yet. Click <strong className="text-zinc-700 dark:text-zinc-200">Save Code</strong> under the editor to keep scripts here.
                  </p>
                ) : (
                  <ul className="divide-y divide-zinc-100 dark:divide-[#3F5859]/45 max-h-[190px] overflow-y-auto pr-1">
                    {snippets.map((snippet) => {
                      const isActive = activeSnippetId === snippet.id;
                      const lines = snippet.code.split('\n').length;
                      return (
                        <li key={snippet.id} className="flex items-center justify-between gap-2 py-2.5 first:pt-1 last:pb-1">
                          <button
                            type="button"
                            onClick={() => handleLoadSnippet(snippet)}
                            className="min-w-0 flex-1 text-left cursor-pointer group"
                          >
                            <p
                              className={`truncate text-xs font-semibold ${
                                isActive
                                  ? 'text-[#D11936] dark:text-[#E84366]'
                                  : 'text-zinc-900 group-hover:text-[#D11936] dark:text-zinc-100 dark:group-hover:text-[#E84366]'
                              }`}
                            >
                              {snippet.title}
                            </p>
                            <p className="font-mono text-[11px] text-zinc-500 tabular-nums dark:text-[#90A7A8]">
                              {lines} {lines === 1 ? 'line' : 'lines'} · {formatTimestamp(snippet.updatedAt)}
                            </p>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDeleteSnippet(snippet)}
                            aria-label={`Delete '${snippet.title}'`}
                            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-zinc-400 hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-950/50 dark:hover:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            ) : (
              <div className="pt-3 space-y-2">
                <p className="text-xs text-zinc-500 dark:text-[#90A7A8]">
                  {codeUsesInput
                    ? 'Your code uses input() — type one value per line below before running:'
                    : 'Optional — leave empty unless your code calls input().'}
                </p>
                <label htmlFor="python-stdin-input" className="sr-only">
                  Test Inputs for input()
                </label>
                <textarea
                  id="python-stdin-input"
                  data-testid="python-stdin-input"
                  rows={3}
                  spellCheck={false}
                  value={stdinText}
                  onChange={(e) => setStdinText(e.target.value)}
                  placeholder="Type one value per line for each input() call..."
                  className="w-full rounded-lg border border-zinc-200 bg-zinc-50 p-3 font-mono text-xs leading-relaxed text-zinc-900 placeholder:text-zinc-400 focus:border-[#D11936] focus:bg-white focus:outline-none dark:border-[#3F5859] dark:bg-[#020103] dark:text-zinc-100 dark:focus:border-[#C02042]"
                />
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
