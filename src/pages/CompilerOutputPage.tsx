import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  Code2,
  RefreshCw,
} from 'lucide-react';
import { fetchCompilerHistory } from '../api';
import { PipelineStagePanels } from '../components/PipelineStagePanels';
import type { CompilationHistoryRecord, CompilationResponse } from '../types';

interface CompilerOutputPageProps {
  lastResult: CompilationResponse | null;
  sourceCode: string;
  refreshSignal: number;
  onLoadIntoStudio: (code: string) => void;
}

export const CompilerOutputPage: React.FC<CompilerOutputPageProps> = ({
  lastResult,
  sourceCode,
  refreshSignal,
  onLoadIntoStudio,
}) => {
  const [history, setHistory] = useState<CompilationHistoryRecord[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);

  const loadHistory = async () => {
    try {
      setLoadingHistory(true);
      const rows = await fetchCompilerHistory();
      setHistory(rows);
    } finally {
      setLoadingHistory(false);
    }
  };

  useEffect(() => {
    loadHistory();
  }, [refreshSignal]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#142B4A] tracking-tight">
            Compiler Pipeline Output &amp; Diagnostics
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Complete stage-by-stage trace from source code through lexical, syntax, semantic, intermediate code, and SQLite execution.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onLoadIntoStudio(lastResult?.sourceCode || sourceCode)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#2878D0] hover:bg-[#1E60AA] rounded-lg transition-colors whitespace-nowrap"
        >
          <Code2 className="w-3.5 h-3.5" />
          Edit in Compiler Studio
        </button>
      </div>

      {/* Section 1: Source Code */}
      <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200">
          <h2 className="text-sm font-semibold text-[#142B4A]">1. Source Code</h2>
          {lastResult && lastResult.status !== 'EMPTY' && (
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                lastResult.success ? 'text-emerald-700' : 'text-red-700'
              }`}
            >
              {lastResult.success ? (
                <CheckCircle2 className="w-4 h-4" />
              ) : (
                <AlertCircle className="w-4 h-4" />
              )}
              {lastResult.summary}
            </span>
          )}
        </div>
        <pre className="rounded-md border border-slate-800 bg-[#0F1E33] text-slate-100 p-4 font-mono text-xs overflow-x-auto whitespace-pre-wrap">
          {lastResult?.sourceCode || sourceCode || '// No source code loaded.'}
        </pre>

        {/* Consolidated Error Diagnostics */}
        {lastResult && lastResult.errors.length > 0 && (
          <div className="rounded-md border border-red-200 bg-red-50 p-4 space-y-2.5">
            <div className="text-xs font-semibold text-red-900">
              Diagnostic Summary ({lastResult.errors.length} error{lastResult.errors.length === 1 ? '' : 's'})
            </div>
            <div className="space-y-2">
              {lastResult.errors.map((err, idx) => (
                <div key={idx} className="text-xs border-t border-red-200/80 pt-2 first:border-t-0 first:pt-0">
                  <div className="font-semibold text-red-900">
                    [{err.stage}] {err.errorType} · Line {err.line}, Col {err.column}
                  </div>
                  <div className="text-red-800 mt-0.5">{err.message}</div>
                  {err.suggestion && (
                    <div className="text-red-700 mt-0.5">Suggested fix: {err.suggestion}</div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Sections 2-6: Lexical, Syntax, Semantic, Intermediate Code, Execution Result */}
      <PipelineStagePanels result={lastResult} showAllSections />

      {/* Execution History Table */}
      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200">
          <div>
            <h2 className="text-sm font-semibold text-[#142B4A]">Compiler Execution History</h2>
            <p className="text-xs text-slate-500">
              Persisted in SQLite <span className="font-mono">compilation_history</span>
            </p>
          </div>
          <button
            type="button"
            onClick={loadHistory}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 hover:bg-slate-100 rounded-md"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingHistory ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        {history.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            No compilation history recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                  <th className="py-2.5 px-4 w-20">Run ID</th>
                  <th className="py-2.5 px-4">Source Code</th>
                  <th className="py-2.5 px-4">Compilation</th>
                  <th className="py-2.5 px-4">Execution</th>
                  <th className="py-2.5 px-4">Timestamp</th>
                  <th className="py-2.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {history.map((row) => {
                  const ok = row.compilation_status === 'SUCCESS';
                  return (
                    <tr key={row.compilation_id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-4 font-mono tabular-nums text-slate-600">
                        #{row.compilation_id}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-slate-900 max-w-md truncate">
                        {row.source_code.replace(/\n/g, ' ')}
                      </td>
                      <td className="py-2.5 px-4">
                        <span
                          className={`inline-flex items-center gap-1 font-medium ${
                            ok ? 'text-emerald-700' : 'text-red-700'
                          }`}
                        >
                          {ok ? (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          ) : (
                            <AlertCircle className="w-3.5 h-3.5" />
                          )}
                          {row.compilation_status}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 font-mono text-slate-700">
                        {row.execution_status}
                      </td>
                      <td className="py-2.5 px-4 font-mono tabular-nums text-slate-500">
                        {row.created_at}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => onLoadIntoStudio(row.source_code)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#2878D0] hover:underline whitespace-nowrap"
                        >
                          Load <ArrowUpRight className="w-3 h-3" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
