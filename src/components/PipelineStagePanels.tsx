import React, { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Code2,
  Copy,
  Check,
  Database,
  FileCode2,
  GitBranch,
  ShieldCheck,
  Terminal,
} from 'lucide-react';
import type { CompilationResponse } from '../types';

export type PipelineStageTab = 'lexical' | 'syntax' | 'semantic' | 'ir' | 'execution';

interface PipelineStagePanelsProps {
  result: CompilationResponse | null;
  activeTab?: PipelineStageTab;
  onTabChange?: (tab: PipelineStageTab) => void;
  showAllSections?: boolean;
}

export const PipelineStagePanels: React.FC<PipelineStagePanelsProps> = ({
  result,
  activeTab = 'lexical',
  onTabChange,
  showAllSections = false,
}) => {
  const [copiedIr, setCopiedIr] = useState(false);

  const handleCopyIr = () => {
    if (!result || result.intermediateCode.length === 0) return;
    const text = result.intermediateCode.map((i) => i.callText).join('\n');
    navigator.clipboard.writeText(text);
    setCopiedIr(true);
    setTimeout(() => setCopiedIr(false), 1800);
  };

  if (!result || result.status === 'EMPTY') {
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-8 text-center">
        <Terminal className="w-8 h-8 text-slate-400 mx-auto mb-3" />
        <h3 className="text-sm font-semibold text-slate-900">Compiler Pipeline Idle</h3>
        <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
          Enter hospital DSL instructions or load an example program to inspect tokens, syntax parse results, semantic checks, and intermediate code.
        </p>
      </div>
    );
  }

  const lexPassed = result.lexicalErrors.length === 0;
  const syntaxPassed = result.syntax.status === 'VALID' && lexPassed;
  const semanticPassed = result.semantic.status === 'VALID' && syntaxPassed;
  const irReady = result.intermediateCode.length > 0 && semanticPassed;
  const execDone = result.executionStatus === 'EXECUTED';

  const stages: Array<{
    id: PipelineStageTab;
    step: string;
    label: string;
    passed: boolean;
    pending?: boolean;
    countLabel: string;
  }> = [
    {
      id: 'lexical',
      step: '1',
      label: 'Lexical',
      passed: lexPassed,
      countLabel: `${result.tokens.length} tokens`,
    },
    {
      id: 'syntax',
      step: '2',
      label: 'Syntax',
      passed: result.syntax.status === 'VALID',
      countLabel: `${result.syntax.validStatements.length}/${result.syntax.totalStatements} valid`,
    },
    {
      id: 'semantic',
      step: '3',
      label: 'Semantic',
      passed: result.semantic.status === 'VALID',
      pending: result.semantic.status === 'SKIPPED',
      countLabel: `${result.semantic.errors.length} err`,
    },
    {
      id: 'ir',
      step: '4',
      label: 'IR Code',
      passed: irReady,
      pending: !irReady && result.errors.length > 0,
      countLabel: `${result.intermediateCode.length} ops`,
    },
    {
      id: 'execution',
      step: '5',
      label: 'Execution',
      passed: execDone,
      pending: !execDone && result.executionStatus !== 'FAILED' && result.executionStatus !== 'BLOCKED',
      countLabel: execDone ? `${result.executionResults?.length ?? 0} committed` : result.executionStatus ?? 'Not run',
    },
  ];

  const renderLexical = () => (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
        <div className="flex items-center gap-2">
          <Code2 className="w-4 h-4 text-[#2878D0]" />
          <h3 className="text-sm font-semibold text-slate-900">Stage 1: Lexical Analysis (Token Stream)</h3>
        </div>
        <div className="flex items-center gap-2 text-xs tabular-nums">
          <span className="text-slate-600">{result.tokens.length} tokens</span>
          <span className="text-slate-300" aria-hidden="true">·</span>
          {lexPassed ? (
            <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
              <CheckCircle2 className="w-3.5 h-3.5" /> No lexical errors
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 font-medium text-red-700">
              <AlertCircle className="w-3.5 h-3.5" /> {result.lexicalErrors.length} lexical error(s)
            </span>
          )}
        </div>
      </div>

      {result.lexicalErrors.length > 0 && (
        <div className="rounded-md border border-red-200 bg-red-50 p-3 space-y-2">
          {result.lexicalErrors.map((err, i) => (
            <div key={i} className="text-xs text-red-900">
              <div className="font-semibold flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 text-red-600 shrink-0" />
                <span>Line {err.line}, Col {err.column} — {err.errorType}: {err.message}</span>
              </div>
              {err.suggestion && <p className="text-red-700 mt-0.5 pl-5">{err.suggestion}</p>}
            </div>
          ))}
        </div>
      )}

      <div className="overflow-x-auto border border-slate-200 rounded-md">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
              <th className="py-2 px-3 w-20 tabular-nums">#</th>
              <th className="py-2 px-3">Token Value</th>
              <th className="py-2 px-3">Token Type</th>
              <th className="py-2 px-3 w-24 text-right tabular-nums">Line</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {result.tokens.map((tok) => {
              const isInvalid = tok.type === 'INVALID';
              const isUnknownKw = tok.type === 'UNKNOWN_KEYWORD';
              return (
                <tr
                  key={tok.tokenNumber}
                  className={
                    isInvalid
                      ? 'bg-red-50/80 text-red-900'
                      : isUnknownKw
                        ? 'bg-amber-50/80 text-amber-900'
                        : 'hover:bg-slate-50 text-slate-800'
                  }
                >
                  <td className="py-2 px-3 font-mono tabular-nums text-slate-500">
                    {tok.tokenNumber}
                  </td>
                  <td className="py-2 px-3 font-mono font-medium">
                    {tok.type === 'STRING' ? `"${tok.value}"` : tok.value}
                  </td>
                  <td className="py-2 px-3 font-mono">
                    <span
                      className={
                        tok.type === 'KEYWORD'
                          ? 'text-[#2878D0] font-semibold'
                          : tok.type === 'STRING'
                            ? 'text-emerald-700 font-medium'
                            : tok.type === 'NUMBER'
                              ? 'text-amber-700 font-medium'
                              : tok.type === 'SYMBOL'
                                ? 'text-slate-600'
                                : isUnknownKw
                                  ? 'text-amber-700 font-semibold'
                                  : 'text-red-700 font-semibold'
                      }
                    >
                      {tok.type}
                    </span>
                  </td>
                  <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-600">
                    {tok.line}:{tok.column}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );

  const renderSyntax = () => (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
        <div className="flex items-center gap-2">
          <GitBranch className="w-4 h-4 text-[#2878D0]" />
          <h3 className="text-sm font-semibold text-slate-900">Stage 2: Syntax Analysis (CFG Parser)</h3>
        </div>
        {result.syntax.status === 'VALID' ? (
          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
            <CheckCircle2 className="w-3.5 h-3.5" /> Grammar Valid ({result.syntax.validStatements.length} statement{result.syntax.validStatements.length === 1 ? '' : 's'})
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 text-xs font-medium text-red-700">
            <AlertCircle className="w-3.5 h-3.5" /> Syntax Errors ({result.syntax.errors.length})
          </span>
        )}
      </div>

      {result.syntax.errors.length > 0 && (
        <div className="rounded-md border border-red-200 bg-red-50 p-3 space-y-2.5">
          {result.syntax.errors.map((err, i) => (
            <div key={i} className="text-xs text-red-900">
              <div className="font-semibold flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 text-red-600 shrink-0" />
                <span>Line {err.line} — {err.errorType}: {err.message}</span>
              </div>
              {err.suggestion && (
                <p className="text-red-700 mt-1 pl-5">Suggested fix: {err.suggestion}</p>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="space-y-2">
        {[...result.syntax.validStatements, ...result.syntax.invalidStatements]
          .sort((a, b) => a.statementNumber - b.statementNumber)
          .map((stmt) => (
            <div
              key={stmt.statementNumber}
              className={`flex items-start justify-between gap-3 rounded-md border p-3 text-xs ${
                stmt.valid
                  ? 'border-emerald-200 bg-emerald-50/40 text-slate-800'
                  : 'border-red-200 bg-red-50/50 text-red-900'
              }`}
            >
              <div className="flex items-start gap-2.5">
                {stmt.valid ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                )}
                <div>
                  <div className="font-medium text-slate-900">
                    Statement {stmt.statementNumber} · Line {stmt.line} · {stmt.kind}
                  </div>
                  <div className="font-mono text-slate-600 mt-0.5">{stmt.summary}</div>
                </div>
              </div>
              <span
                className={`font-medium whitespace-nowrap ${
                  stmt.valid ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                {stmt.valid ? 'Parsed OK' : 'Syntax Error'}
              </span>
            </div>
          ))}
      </div>

      {result.syntax.ast.length > 0 && (
        <div>
          <div className="text-xs font-semibold text-slate-700 mb-1.5">Abstract Syntax Tree (AST)</div>
          <pre className="rounded-md border border-slate-200 bg-slate-900 text-slate-100 p-3 text-xs font-mono overflow-x-auto max-h-52">
            {JSON.stringify(result.syntax.ast, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );

  const renderSemantic = () => (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[#2878D0]" />
          <h3 className="text-sm font-semibold text-slate-900">Stage 3: Semantic Analysis & Validation</h3>
        </div>
        {result.semantic.status === 'VALID' ? (
          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
            <CheckCircle2 className="w-3.5 h-3.5" /> All semantic constraints satisfied
          </span>
        ) : result.semantic.status === 'SKIPPED' ? (
          <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700">
            <AlertTriangle className="w-3.5 h-3.5" /> Skipped due to earlier syntax errors
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 text-xs font-medium text-red-700">
            <AlertCircle className="w-3.5 h-3.5" /> {result.semantic.errors.length} semantic violation(s)
          </span>
        )}
      </div>

      {result.semantic.errors.length > 0 && (
        <div className="rounded-md border border-red-200 bg-red-50 p-3 space-y-2.5">
          {result.semantic.errors.map((err, i) => (
            <div key={i} className="text-xs text-red-900">
              <div className="font-semibold flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 text-red-600 shrink-0" />
                <span>Line {err.line} — {err.errorType}: {err.message}</span>
              </div>
              {err.suggestion && (
                <p className="text-red-700 mt-1 pl-5">Suggested correction: {err.suggestion}</p>
              )}
            </div>
          ))}
        </div>
      )}

      {result.semantic.checks.length === 0 ? (
        <p className="text-xs text-slate-500 py-4">
          Fix lexical and syntax errors so AST nodes can undergo semantic analysis.
        </p>
      ) : (
        <div className="space-y-3">
          {result.semantic.checks.map((item) => (
            <div key={item.statementNumber} className="rounded-md border border-slate-200 overflow-hidden">
              <div className="flex items-center justify-between px-3 py-2 bg-slate-50 border-b border-slate-200 text-xs">
                <span className="font-semibold text-slate-900">
                  Statement {item.statementNumber} (Line {item.line}): <span className="font-mono font-normal">{item.operation}</span>
                </span>
                <span className={`font-medium ${item.valid ? 'text-emerald-700' : 'text-red-700'}`}>
                  {item.valid ? 'Passed' : 'Failed'}
                </span>
              </div>
              <div className="divide-y divide-slate-100">
                {item.checks.map((chk, idx) => (
                  <div key={idx} className="flex items-center justify-between gap-4 px-3 py-2 text-xs">
                    <div className="flex items-center gap-2">
                      {chk.passed ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      ) : (
                        <AlertCircle className="w-3.5 h-3.5 text-red-600 shrink-0" />
                      )}
                      <span className="font-medium text-slate-800">{chk.rule}</span>
                    </div>
                    <span className={chk.passed ? 'text-slate-600 text-right' : 'text-red-700 font-medium text-right'}>
                      {chk.detail}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  const renderIr = () => (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
        <div className="flex items-center gap-2">
          <FileCode2 className="w-4 h-4 text-[#2878D0]" />
          <h3 className="text-sm font-semibold text-slate-900">Stage 4: Intermediate Code Generation</h3>
        </div>
        {irReady && (
          <button
            type="button"
            onClick={handleCopyIr}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap"
          >
            {copiedIr ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedIr ? 'Copied' : 'Copy IR'}
          </button>
        )}
      </div>

      {!irReady ? (
        <div className="rounded-md border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <div className="font-semibold">Intermediate Code Generation Blocked</div>
            <p className="mt-0.5 text-amber-800">
              IR is emitted only when Lexical, Syntax, and Semantic stages pass with zero errors. Resolve the {result.errors.length} reported error(s) first.
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="rounded-md border border-slate-800 bg-[#0F1E33] p-4 font-mono text-xs text-slate-100 space-y-2 overflow-x-auto">
            {result.intermediateCode.map((instr) => (
              <div key={instr.index} className="leading-relaxed">
                <div className="text-emerald-300">{instr.callText}</div>
                <div className="text-slate-400 text-[11px]">
                  3AC [{instr.targetRegister}] → {instr.threeAddressCode}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );

  const renderExecution = () => (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
        <div className="flex items-center gap-2">
          <Database className="w-4 h-4 text-[#2878D0]" />
          <h3 className="text-sm font-semibold text-slate-900">Stage 5: Workflow Execution Engine (SQLite)</h3>
        </div>
        {execDone ? (
          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
            <CheckCircle2 className="w-3.5 h-3.5" /> Transaction Committed
          </span>
        ) : result.executionStatus === 'BLOCKED' ? (
          <span className="inline-flex items-center gap-1 text-xs font-medium text-red-700">
            <AlertCircle className="w-3.5 h-3.5" /> Execution Blocked (Invalid Program)
          </span>
        ) : (
          <span className="text-xs text-slate-500">Compile-only mode (database untouched)</span>
        )}
      </div>

      {execDone && result.executionResults && result.executionResults.length > 0 ? (
        <div className="space-y-2.5">
          {result.executionResults.map((op) => (
            <div
              key={op.index}
              className="flex items-start justify-between gap-3 rounded-md border border-emerald-200 bg-emerald-50/50 p-3 text-xs"
            >
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-slate-900">{op.message}</div>
                  <div className="font-mono text-slate-600 mt-1">
                    Operation: {op.op} · Record ID: {op.displayId} · Line {op.line}
                  </div>
                </div>
              </div>
              <span className="font-mono font-semibold text-emerald-700 whitespace-nowrap">
                {op.displayId}
              </span>
            </div>
          ))}
        </div>
      ) : result.executionStatus === 'BLOCKED' || result.executionStatus === 'FAILED' ? (
        <div className="rounded-md border border-red-200 bg-red-50 p-4 text-xs text-red-900">
          <div className="font-semibold flex items-center gap-1.5">
            <AlertCircle className="w-4 h-4 text-red-600" /> Execution Aborted Safely
          </div>
          <p className="mt-1 text-red-700">
            No database writes were performed. Fix all compiler errors before executing into SQLite.
          </p>
        </div>
      ) : (
        <div className="rounded-md border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600">
          Compilation succeeded in check-only mode. Click <strong>Compile &amp; Execute</strong> to commit generated instructions to SQLite.
        </div>
      )}
    </div>
  );

  if (showAllSections) {
    return (
      <div className="space-y-6">
        <div className="rounded-lg border border-slate-200 bg-white p-5">{renderLexical()}</div>
        <div className="rounded-lg border border-slate-200 bg-white p-5">{renderSyntax()}</div>
        <div className="rounded-lg border border-slate-200 bg-white p-5">{renderSemantic()}</div>
        <div className="rounded-lg border border-slate-200 bg-white p-5">{renderIr()}</div>
        <div className="rounded-lg border border-slate-200 bg-white p-5">{renderExecution()}</div>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
      {/* Stage pipeline tabs */}
      <div className="grid grid-cols-5 border-b border-slate-200 bg-slate-50">
        {stages.map((st) => {
          const isActive = activeTab === st.id;
          return (
            <button
              key={st.id}
              type="button"
              onClick={() => onTabChange?.(st.id)}
              className={`px-2.5 py-2.5 text-left border-b-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2878D0] ${
                isActive
                  ? 'border-[#2878D0] bg-white'
                  : 'border-transparent hover:bg-slate-100/70'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-semibold text-slate-900 truncate">
                  {st.step}. {st.label}
                </span>
                {st.pending ? (
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                ) : st.passed ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                ) : (
                  <AlertCircle className="w-3.5 h-3.5 text-red-600 shrink-0" />
                )}
              </div>
              <div className="text-[11px] text-slate-500 truncate mt-0.5 tabular-nums">
                {st.countLabel}
              </div>
            </button>
          );
        })}
      </div>

      {/* Stage body */}
      <div className="p-4">
        {activeTab === 'lexical' && renderLexical()}
        {activeTab === 'syntax' && renderSyntax()}
        {activeTab === 'semantic' && renderSemantic()}
        {activeTab === 'ir' && renderIr()}
        {activeTab === 'execution' && renderExecution()}
      </div>
    </div>
  );
};
