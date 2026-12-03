import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileUp,
  Loader2,
  Play,
  RotateCcw,
  Terminal,
  Trash2,
} from 'lucide-react';
import { compileDsl, executeDsl } from '../api';
import { DslCodeEditor } from '../components/DslCodeEditor';
import { PipelineStagePanels, type PipelineStageTab } from '../components/PipelineStagePanels';
import { SAMPLE_PROGRAMS, type CompilationResponse } from '../types';

type StudioStatus =
  | 'Ready'
  | 'Compiling'
  | 'Compilation Successful'
  | 'Compilation Failed'
  | 'Executing'
  | 'Execution Completed';

interface CompilerStudioPageProps {
  sourceCode: string;
  onSourceCodeChange: (code: string) => void;
  lastResult: CompilationResponse | null;
  onResultChange: (res: CompilationResponse | null) => void;
  onDataMutated: () => void;
  onOpenOutputPage: () => void;
}

export const CompilerStudioPage: React.FC<CompilerStudioPageProps> = ({
  sourceCode,
  onSourceCodeChange,
  lastResult,
  onResultChange,
  onDataMutated,
  onOpenOutputPage,
}) => {
  const [selectedSampleId, setSelectedSampleId] = useState<string>(SAMPLE_PROGRAMS[0].id);
  const [status, setStatus] = useState<StudioStatus>('Ready');
  const [activeStageTab, setActiveStageTab] = useState<PipelineStageTab>('lexical');
  const [liveCheckEnabled, setLiveCheckEnabled] = useState(true);
  const [serverError, setServerError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  // Debounced live lexical/syntax/semantic validation (no DB writes, no history log spam)
  useEffect(() => {
    if (!liveCheckEnabled) return;
    const delay = lastResult === null ? 0 : 320;
    const timer = setTimeout(async () => {
      if (!sourceCode.trim()) {
        onResultChange(null);
        setStatus('Ready');
        return;
      }
      try {
        const res = await compileDsl(sourceCode, true);
        onResultChange(res);
        if (res.status === 'EMPTY') {
          setStatus('Ready');
        } else if (res.success) {
          setStatus('Compilation Successful');
        } else {
          setStatus('Compilation Failed');
        }
      } catch {
        // Silent ignore during live typing
      }
    }, delay);

    return () => clearTimeout(timer);
  }, [sourceCode, liveCheckEnabled]);

  const errorLines = useMemo(() => {
    if (!lastResult) return [];
    return Array.from(new Set(lastResult.errors.map((e) => e.line)));
  }, [lastResult]);

  const handleLoadExample = () => {
    const sample = SAMPLE_PROGRAMS.find((s) => s.id === selectedSampleId);
    if (sample) {
      onSourceCodeChange(sample.code);
      setServerError(null);
      setStatus('Ready');
    }
  };

  const handleClear = () => {
    onSourceCodeChange('');
    onResultChange(null);
    setServerError(null);
    setStatus('Ready');
  };

  const autoSelectRelevantTab = (res: CompilationResponse) => {
    if (res.lexicalErrors.length > 0) {
      setActiveStageTab('lexical');
    } else if (res.syntax.errors.length > 0) {
      setActiveStageTab('syntax');
    } else if (res.semantic.errors.length > 0) {
      setActiveStageTab('semantic');
    } else if (res.executionStatus === 'EXECUTED') {
      setActiveStageTab('execution');
    } else if (res.intermediateCode.length > 0) {
      setActiveStageTab('ir');
    }
  };

  const handleCompile = async () => {
    setIsBusy(true);
    setServerError(null);
    setStatus('Compiling');
    try {
      const res = await compileDsl(sourceCode, false);
      onResultChange(res);
      onDataMutated();
      if (res.status === 'EMPTY') {
        setStatus('Ready');
      } else if (res.success) {
        setStatus('Compilation Successful');
        setActiveStageTab('ir');
      } else {
        setStatus('Compilation Failed');
        autoSelectRelevantTab(res);
      }
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Compilation request failed.');
      setStatus('Compilation Failed');
    } finally {
      setIsBusy(false);
    }
  };

  const handleCompileAndExecute = async () => {
    setIsBusy(true);
    setServerError(null);
    setStatus('Executing');
    try {
      const res = await executeDsl(sourceCode);
      onResultChange(res);
      onDataMutated();
      if (res.executed) {
        setStatus('Execution Completed');
        setActiveStageTab('execution');
      } else {
        setStatus('Compilation Failed');
        autoSelectRelevantTab(res);
      }
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Execution request failed.');
      setStatus('Compilation Failed');
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Studio Title & Live Status */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#142B4A] tracking-tight">
            Hospital DSL Compiler Studio
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Write clinical workflow instructions, inspect all 5 compiler stages, and execute valid operations into SQLite.
          </p>
        </div>

        <div className="flex items-center gap-4">
          <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={liveCheckEnabled}
              onChange={(e) => setLiveCheckEnabled(e.target.checked)}
              className="rounded border-slate-300 text-[#2878D0] focus:ring-[#2878D0]"
            />
            Live validation
          </label>

          <div className="flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap">
            {status === 'Compiling' || status === 'Executing' ? (
              <>
                <Loader2 className="w-3.5 h-3.5 text-[#2878D0] animate-spin" />
                <span className="text-[#2878D0]">{status}</span>
              </>
            ) : status === 'Compilation Successful' || status === 'Execution Completed' ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                <span className="text-emerald-700">{status}</span>
              </>
            ) : status === 'Compilation Failed' ? (
              <>
                <AlertCircle className="w-3.5 h-3.5 text-red-600" />
                <span className="text-red-700">{status}</span>
              </>
            ) : (
              <>
                <Terminal className="w-3.5 h-3.5 text-slate-500" />
                <span className="text-slate-600">{status}</span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Studio Action Toolbar */}
      <div className="rounded-lg border border-slate-200 bg-white p-3 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Select example hospital DSL program"
            value={selectedSampleId}
            onChange={(e) => setSelectedSampleId(e.target.value)}
            className="text-xs border border-slate-200 rounded-md px-3 py-2 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#2878D0] min-w-[240px]"
          >
            {SAMPLE_PROGRAMS.map((sample) => (
              <option key={sample.id} value={sample.id}>
                {sample.title}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleLoadExample}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap"
          >
            <FileUp className="w-3.5 h-3.5" />
            Load Example
          </button>

          <button
            type="button"
            onClick={handleClear}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors whitespace-nowrap"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isBusy || !sourceCode.trim()}
            onClick={handleCompile}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#142B4A] bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 rounded-md transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Compile
          </button>

          <button
            type="button"
            disabled={isBusy || !sourceCode.trim()}
            onClick={handleCompileAndExecute}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#2878D0] hover:bg-[#1E60AA] disabled:opacity-50 rounded-md transition-colors whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5" />
            Compile &amp; Execute
          </button>
        </div>
      </div>

      {serverError && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-900 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
          <span>{serverError}</span>
        </div>
      )}

      {/* 2-Column IDE Split: Code Editor + Pipeline Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left: Source Code Editor */}
        <div className="xl:col-span-6 space-y-3">
          <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#142B4A]">Source Code (workflow.hdsl)</span>
              <span className="font-mono text-slate-500 tabular-nums">
                {sourceCode.split('\n').length} lines · {sourceCode.length} chars
              </span>
            </div>

            <DslCodeEditor
              value={sourceCode}
              onChange={onSourceCodeChange}
              errorLines={errorLines}
              minHeight="340px"
            />

            {/* Diagnostic Summary Strip */}
            {lastResult && lastResult.status !== 'EMPTY' && (
              <div
                className={`rounded-md border p-3 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                  lastResult.success
                    ? 'border-emerald-200 bg-emerald-50/70 text-emerald-900'
                    : 'border-red-200 bg-red-50/70 text-red-900'
                }`}
              >
                <div className="flex items-center gap-2">
                  {lastResult.success ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                  )}
                  <span className="font-medium">{lastResult.summary}</span>
                  <span className="text-slate-500 font-mono tabular-nums">
                    ({lastResult.durationMs} ms)
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onOpenOutputPage}
                  className="text-xs font-semibold underline hover:no-underline whitespace-nowrap text-left sm:text-right"
                >
                  Open full report
                </button>
              </div>
            )}
          </div>

          {/* Quick Syntax Cheat Sheet */}
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <h3 className="text-xs font-semibold text-[#142B4A] mb-2">DSL Grammar Reference</h3>
            <div className="space-y-1.5 font-mono text-[11.5px] text-slate-700">
              <div className="p-2 rounded bg-slate-50 border border-slate-100 overflow-x-auto whitespace-nowrap">
                REGISTER PATIENT "Name" AGE 25 GENDER "Male" PHONE "9876543210";
              </div>
              <div className="p-2 rounded bg-slate-50 border border-slate-100 overflow-x-auto whitespace-nowrap">
                BOOK APPOINTMENT PATIENT "Name" DOCTOR "Dr. Karthik Pandi" DATE "2026-12-10" TIME "10:30";
              </div>
            </div>
          </div>
        </div>

        {/* Right: 5-Stage Compiler Pipeline Inspector */}
        <div className="xl:col-span-6">
          <PipelineStagePanels
            result={lastResult}
            activeTab={activeStageTab}
            onTabChange={setActiveStageTab}
          />
        </div>
      </div>
    </div>
  );
};
