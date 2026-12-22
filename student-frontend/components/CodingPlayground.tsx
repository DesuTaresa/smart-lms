'use client';

import React, { useEffect, useState } from 'react';
import { Play, RotateCcw, CheckCircle2, Sparkles, Terminal, AlertCircle, Wand2 } from 'lucide-react';
import { apiRequest } from '@/lib/api';

export interface PlaygroundProps {
  lessonId?: string;
  initialLanguage?: string;
  starterCode?: Record<string, string>;
  challengePrompt?: string | null;
  onChallengePassed?: () => void;
  onAskAi?: (code: string, hintMode: boolean) => void;
}

const DEFAULT_SAMPLES: Record<string, string> = {
  html: '<main class="card">\n  <h1>Hello SmartLMS!</h1>\n  <p>Edit HTML, CSS & JS and press Run.</p>\n</main>',
  css: '.card { padding: 20px; border-radius: 12px; background: #eff6ff; font-family: sans-serif; }\nh1 { color: #1d4ed8; }',
  js: 'console.log("Interactive Web Playground Ready!");',
  python: 'def greet(name: str):\n    return f"Hello from Python Sandbox, {name}!"\n\nprint(greet("Developer"))',
  javascript: 'const nums = [1, 2, 3, 4];\nconsole.log("Squares:", nums.map(n => n * n));',
  c: '#include <stdio.h>\nint main() {\n    printf("Hello from isolated C compiler!\\n");\n    return 0;\n}',
  cpp: '#include <iostream>\nint main() {\n    std::cout << "Hello from C++17 Sandbox!" << std::endl;\n    return 0;\n}',
  java: 'public class Main {\n  public static void main(String[] args) {\n    System.out.println("Hello from Java Sandbox!");\n  }\n}',
  php: '<?php\necho "Hello from PHP Sandbox!\\n";'
};

export function CodingPlayground({
  lessonId,
  initialLanguage = 'html',
  starterCode,
  challengePrompt,
  onChallengePassed,
  onAskAi
}: PlaygroundProps) {
  const isWebInitial = initialLanguage === 'html' || initialLanguage === 'css';
  const [mode, setMode] = useState<'WEB' | 'SANDBOX'>(isWebInitial ? 'WEB' : 'SANDBOX');
  const [activeWebTab, setActiveWebTab] = useState<'html' | 'css' | 'js'>('html');

  const [htmlCode, setHtmlCode] = useState(starterCode?.html || DEFAULT_SAMPLES.html);
  const [cssCode, setCssCode] = useState(starterCode?.css || DEFAULT_SAMPLES.css);
  const [jsCode, setJsCode] = useState(starterCode?.js || DEFAULT_SAMPLES.js);
  const [srcDoc, setSrcDoc] = useState('');
  const [webLogs, setWebLogs] = useState<string[]>([]);

  const normalizedInitialLang = ['python', 'javascript', 'c', 'cpp', 'java', 'php'].includes(initialLanguage)
    ? initialLanguage
    : 'python';
  const [sandboxLang, setSandboxLang] = useState(normalizedInitialLang);
  const [sandboxCode, setSandboxCode] = useState(
    starterCode?.[normalizedInitialLang] || DEFAULT_SAMPLES[normalizedInitialLang]
  );

  const [stdout, setStdout] = useState('');
  const [stderr, setStderr] = useState('');
  const [execMeta, setExecMeta] = useState('');
  const [running, setRunning] = useState(false);
  const [checkResult, setCheckResult] = useState<{ passed: boolean; feedback: string } | null>(null);

  useEffect(() => {
    const web = initialLanguage === 'html' || initialLanguage === 'css';
    setMode(web ? 'WEB' : 'SANDBOX');
    if (web) {
      setHtmlCode(starterCode?.html || DEFAULT_SAMPLES.html);
      setCssCode(starterCode?.css || DEFAULT_SAMPLES.css);
      setJsCode(starterCode?.js || DEFAULT_SAMPLES.js);
    } else {
      const lang = ['python', 'javascript', 'c', 'cpp', 'java', 'php'].includes(initialLanguage)
        ? initialLanguage
        : 'python';
      setSandboxLang(lang);
      setSandboxCode(starterCode?.[lang] || DEFAULT_SAMPLES[lang]);
    }
    setCheckResult(null);
    setStdout('');
    setStderr('');
  }, [lessonId, initialLanguage, starterCode]);

  useEffect(() => {
    const listener = (ev: MessageEvent) => {
      if (ev.data?.source === 'smartlms-preview') {
        setWebLogs((prev) => [...prev.slice(-15), String(ev.data.message)]);
      }
    };
    window.addEventListener('message', listener);
    return () => window.removeEventListener('message', listener);
  }, []);

  const buildWebDoc = (h: string, c: string, j: string) => `<!DOCTYPE html>
<html>
<head><style>${c}</style></head>
<body>
${h}
<script>
const send = (m) => parent.postMessage({ source: 'smartlms-preview', message: m }, '*');
const origLog = console.log;
console.log = (...args) => { send(args.map(a => typeof a === 'object' ? JSON.stringify(a) : String(a)).join(' ')); origLog(...args); };
window.onerror = (msg) => { send('Error: ' + msg); };
try { ${j} } catch (err) { send('Runtime Error: ' + err.message); }
</script>
</body>
</html>`;

  const runWebPreview = () => {
    setWebLogs([]);
    setSrcDoc(buildWebDoc(htmlCode, cssCode, jsCode));
  };

  useEffect(() => {
    if (mode === 'WEB') {
      setSrcDoc(buildWebDoc(htmlCode, cssCode, jsCode));
    }
  }, [mode]);

  const formatCurrentCode = () => {
    if (mode === 'WEB') {
      if (activeWebTab === 'html') setHtmlCode((s) => s.replace(/></g, '>\n<').trim());
      if (activeWebTab === 'css') setCssCode((s) => s.replace(/;\s*/g, ';\n  ').replace(/\{\s*/g, ' {\n  ').trim());
      if (activeWebTab === 'js') setJsCode((s) => s.replace(/;\s*/g, ';\n').trim());
    } else {
      setSandboxCode((s) => s.split('\n').map((l) => l.trimEnd()).join('\n').trim());
    }
  };

  const resetCode = () => {
    setCheckResult(null);
    if (mode === 'WEB') {
      const h = starterCode?.html || DEFAULT_SAMPLES.html;
      const c = starterCode?.css || DEFAULT_SAMPLES.css;
      const j = starterCode?.js || DEFAULT_SAMPLES.js;
      setHtmlCode(h);
      setCssCode(c);
      setJsCode(j);
      setSrcDoc(buildWebDoc(h, c, j));
    } else {
      setSandboxCode(starterCode?.[sandboxLang] || DEFAULT_SAMPLES[sandboxLang]);
      setStdout('');
      setStderr('');
    }
  };

  const runSandbox = async () => {
    setRunning(true);
    setStderr('');
    setStdout('');
    setExecMeta('');
    try {
      const res = await apiRequest<{
        stdout: string;
        stderr: string;
        exitCode: number;
        executionMs: number;
        runtimeMode: string;
      }>('/playground/run', {
        method: 'POST',
        body: JSON.stringify({ language: sandboxLang, code: sandboxCode })
      });
      setStdout(res.stdout || '');
      setStderr(res.stderr || '');
      setExecMeta(`Exit ${res.exitCode} · ${res.executionMs}ms · ${res.runtimeMode}`);
    } catch (err) {
      setStderr(err instanceof Error ? err.message : 'Execution failed');
    } finally {
      setRunning(false);
    }
  };

  const submitChallenge = async () => {
    setRunning(true);
    setCheckResult(null);
    try {
      const payload =
        mode === 'WEB'
          ? {
              lessonId,
              language: 'html',
              code: `${htmlCode}\n<style>${cssCode}</style>\n<script>${jsCode}</script>`,
              clientOutput: `${htmlCode} ${cssCode} ${webLogs.join(' ')}`
            }
          : {
              lessonId,
              language: sandboxLang,
              code: sandboxCode
            };

      const res = await apiRequest<{ passed: boolean; feedback: string; output: string; stderr: string }>(
        '/playground/submit',
        {
          method: 'POST',
          body: JSON.stringify(payload)
        }
      );
      if (mode === 'SANDBOX') {
        setStdout(res.output || '');
        setStderr(res.stderr || '');
      }
      setCheckResult({ passed: res.passed, feedback: res.feedback });
      if (res.passed && onChallengePassed) onChallengePassed();
    } catch (err) {
      setCheckResult({ passed: false, feedback: err instanceof Error ? err.message : 'Challenge check failed' });
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 overflow-hidden shadow-sm">
      {/* Header Toolbar */}
      <div className="px-4 py-3 bg-slate-950 text-white flex flex-wrap items-center justify-between gap-2 border-b border-slate-800">
        <div className="flex items-center gap-2">
          <Terminal className="h-4 w-4 text-emerald-400" />
          <span className="font-bold text-xs sm:text-sm">Interactive Coding Playground</span>
          <div className="ml-2 flex rounded-lg bg-slate-800 p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setMode('WEB')}
              className={`px-2.5 py-1 rounded-md font-semibold ${mode === 'WEB' ? 'bg-blue-600 text-white' : 'text-slate-300'}`}
            >
              HTML / CSS / JS
            </button>
            <button
              type="button"
              onClick={() => setMode('SANDBOX')}
              className={`px-2.5 py-1 rounded-md font-semibold ${mode === 'SANDBOX' ? 'bg-blue-600 text-white' : 'text-slate-300'}`}
            >
              Python / C / C++ / Java / PHP
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={formatCurrentCode}
            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs flex items-center gap-1"
          >
            <Wand2 className="h-3.5 w-3.5" /> Format
          </button>
          <button
            type="button"
            onClick={resetCode}
            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs flex items-center gap-1"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset
          </button>
          {onAskAi && (
            <button
              type="button"
              onClick={() => onAskAi(mode === 'WEB' ? `${htmlCode}\n${cssCode}\n${jsCode}` : sandboxCode, true)}
              className="px-2.5 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-xs font-semibold flex items-center gap-1"
            >
              <Sparkles className="h-3.5 w-3.5" /> AI Hint
            </button>
          )}
          <button
            type="button"
            onClick={mode === 'WEB' ? runWebPreview : runSandbox}
            disabled={running}
            className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-bold flex items-center gap-1"
          >
            <Play className="h-3.5 w-3.5" /> {running ? 'Running...' : 'Run'}
          </button>
          {challengePrompt && (
            <button
              type="button"
              onClick={submitChallenge}
              disabled={running}
              className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-bold flex items-center gap-1"
            >
              <CheckCircle2 className="h-3.5 w-3.5" /> Check Solution
            </button>
          )}
        </div>
      </div>

      {challengePrompt && (
        <div className="px-4 py-2.5 bg-blue-50 dark:bg-blue-950/50 border-b border-blue-200 dark:border-blue-800 text-xs text-blue-900 dark:text-blue-200">
          <strong>Coding Exercise:</strong> {challengePrompt}
        </div>
      )}

      {checkResult && (
        <div
          className={`px-4 py-2.5 border-b text-xs font-semibold flex items-center gap-2 ${
            checkResult.passed
              ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
              : 'bg-red-50 dark:bg-red-950/60 border-red-200 dark:border-red-800 text-red-700 dark:text-red-200'
          }`}
        >
          {checkResult.passed ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <AlertCircle className="h-4 w-4 shrink-0" />}
          <span>{checkResult.feedback}</span>
        </div>
      )}

      {mode === 'WEB' ? (
        <div className="grid grid-cols-1 lg:grid-cols-2">
          <div className="border-r border-slate-200 dark:border-slate-700 flex flex-col">
            <div className="flex border-b border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-xs font-bold">
              {(['html', 'css', 'js'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setActiveWebTab(tab)}
                  className={`px-4 py-2 uppercase ${
                    activeWebTab === tab
                      ? 'bg-white dark:bg-slate-900 text-blue-600 border-b-2 border-blue-600'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
            <textarea
              spellCheck={false}
              rows={12}
              value={activeWebTab === 'html' ? htmlCode : activeWebTab === 'css' ? cssCode : jsCode}
              onChange={(e) => {
                if (activeWebTab === 'html') setHtmlCode(e.target.value);
                else if (activeWebTab === 'css') setCssCode(e.target.value);
                else setJsCode(e.target.value);
              }}
              className="w-full p-4 font-mono text-xs bg-slate-950 text-emerald-300 focus:outline-none resize-y min-h-[260px]"
            />
          </div>

          <div className="flex flex-col bg-white">
            <div className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              Live Output Preview (Sandboxed Iframe)
            </div>
            <iframe
              sandbox="allow-scripts"
              srcDoc={srcDoc}
              title="Live Output Preview"
              className="w-full flex-1 min-h-[210px] bg-white border-0"
            />
            {webLogs.length > 0 && (
              <div className="p-2.5 bg-slate-950 text-slate-200 font-mono text-[11px] border-t border-slate-800 max-h-24 overflow-y-auto">
                {webLogs.map((l, i) => (
                  <div key={i}>{`> ${l}`}</div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2">
          <div className="border-r border-slate-200 dark:border-slate-700 flex flex-col">
            <div className="px-3 py-2 bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">Language Runtime:</span>
              <select
                value={sandboxLang}
                onChange={(e) => {
                  const next = e.target.value;
                  setSandboxLang(next);
                  setSandboxCode(starterCode?.[next] || DEFAULT_SAMPLES[next] || '');
                }}
                className="rounded-md border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs font-semibold"
              >
                <option value="python">Python 3</option>
                <option value="javascript">Node.js JavaScript</option>
                <option value="c">C (GCC)</option>
                <option value="cpp">C++ 17 (G++)</option>
                <option value="java">Java (OpenJDK)</option>
                <option value="php">PHP</option>
              </select>
            </div>
            <textarea
              spellCheck={false}
              rows={12}
              value={sandboxCode}
              onChange={(e) => setSandboxCode(e.target.value)}
              className="w-full p-4 font-mono text-xs bg-slate-950 text-emerald-300 focus:outline-none resize-y min-h-[260px]"
            />
          </div>

          <div className="flex flex-col bg-slate-950 text-slate-100 p-4 font-mono text-xs space-y-2 min-h-[260px]">
            <div className="flex items-center justify-between text-[11px] text-slate-400 border-b border-slate-800 pb-1.5">
              <span>Isolated Sandbox Console Output</span>
              <span>{execMeta}</span>
            </div>
            {stdout && <pre className="whitespace-pre-wrap text-emerald-300">{stdout}</pre>}
            {stderr && <pre className="whitespace-pre-wrap text-red-400">{stderr}</pre>}
            {!stdout && !stderr && <div className="text-slate-500">Click &ldquo;Run&rdquo; to execute code in an isolated sandbox.</div>}
          </div>
        </div>
      )}
    </div>
  );
}
