import React, { useState } from 'react';
import { ArrowRight, Check, Code2, Copy } from 'lucide-react';
import { SAMPLE_PROGRAMS } from '../types';

interface DocumentationPageProps {
  onLoadIntoStudio: (code: string) => void;
}

export const DocumentationPage: React.FC<DocumentationPageProps> = ({ onLoadIntoStudio }) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopy = (id: string, code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1600);
  };

  const keywords = [
    { kw: 'REGISTER', role: 'Statement starter for patient registration' },
    { kw: 'PATIENT', role: 'Identifies the patient entity or target patient name' },
    { kw: 'AGE', role: 'Introduces numeric age integer (1–120)' },
    { kw: 'GENDER', role: 'Introduces gender string ("Male", "Female", "Other")' },
    { kw: 'PHONE', role: 'Introduces 10–15 digit phone number string' },
    { kw: 'BOOK', role: 'Statement starter for appointment scheduling' },
    { kw: 'APPOINTMENT', role: 'Identifies appointment booking operation' },
    { kw: 'DOCTOR', role: 'Introduces attending doctor name string' },
    { kw: 'DATE', role: 'Introduces ISO calendar date string ("YYYY-MM-DD")' },
    { kw: 'TIME', role: 'Introduces 24-hour time string ("HH:MM")' },
  ];

  const pipelineStages = [
    {
      step: '01. Lexical Analysis',
      detail: 'Scans source text character-by-character into tokens (KEYWORD, STRING, NUMBER, SYMBOL, UNKNOWN_KEYWORD, INVALID) with line & column coordinates.',
    },
    {
      step: '02. Syntax Analysis',
      detail: 'Recursive-descent Context-Free Grammar (CFG) parser checks token order, required delimiters (;), builds an AST, and reports syntax errors with recovery.',
    },
    {
      step: '03. Semantic Analysis',
      detail: 'Maintains a live symbol table synced with SQLite to validate age bounds, gender enums, phone digits, calendar dates, duplicate patients, and patient existence.',
    },
    {
      step: '04. Intermediate Code Generation',
      detail: 'Lowers valid AST nodes into portable IR function calls (CREATE_PATIENT, CREATE_APPOINTMENT) and 3-address code instructions.',
    },
    {
      step: '05. Execution Engine',
      detail: 'Executes valid IR atomically inside a SQLite transaction using parameterized SQL queries, rolling back completely on any failure.',
    },
  ];

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h1 className="text-xl font-bold text-[#142B4A] tracking-tight">
          Hospital DSL Language &amp; Compiler Documentation
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Specification, Context-Free Grammar, semantic validation rules, and execution architecture for MediCompiler.
        </p>
      </div>

      {/* Introduction & Runtime Note */}
      <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
        <h2 className="text-sm font-semibold text-[#142B4A]">Introduction &amp; Compiler Architecture</h2>
        <p className="text-xs leading-relaxed text-slate-700">
          The <strong>Hospital Workflow Domain-Specific Language (HDSL)</strong> enables clinical staff to express patient onboarding and appointment scheduling in concise, deterministic, human-readable statements. Every instruction passes through a real five-stage compiler pipeline before any record touches the SQLite database:
        </p>
        <div className="rounded-md bg-[#142B4A] text-white px-4 py-3 font-mono text-[11px] overflow-x-auto whitespace-nowrap">
          SOURCE CODE → LEXICAL ANALYSIS → SYNTAX ANALYSIS (AST) → SEMANTIC ANALYSIS → INTERMEDIATE CODE → EXECUTION ENGINE → SQLITE DB
        </div>
        <p className="text-xs leading-relaxed text-slate-600">
          <strong>Runtime Architecture Note:</strong> Because this cloud preview environment runs Node.js v22 without Python <span className="font-mono">pip</span>/<span className="font-mono">flask</span>/<span className="font-mono">ply</span> installed, the live running backend executes a genuine server-side TypeScript compiler and native <span className="font-mono">node:sqlite</span> database on Express. For local academic submission in Python, an equivalent Flask + PLY (<span className="font-mono">ply.lex</span> &amp; <span className="font-mono">ply.yacc</span>) + <span className="font-mono">sqlite3</span> implementation is included in <span className="font-mono">python_backend/</span>.
        </p>
      </div>

      {/* Grammar & Syntax Rules */}
      <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
        <h2 className="text-sm font-semibold text-[#142B4A]">Context-Free Grammar (BNF)</h2>
        <pre className="rounded-md border border-slate-800 bg-[#0F1E33] text-slate-100 p-4 font-mono text-xs overflow-x-auto leading-relaxed">
{`<program>        ::= <statement>* EOF
<statement>      ::= <register_stmt> ";" | <book_stmt> ";"
<register_stmt>  ::= "REGISTER" "PATIENT" STRING "AGE" NUMBER "GENDER" STRING "PHONE" STRING
<book_stmt>      ::= "BOOK" "APPOINTMENT" "PATIENT" STRING "DOCTOR" STRING "DATE" STRING "TIME" STRING`}
        </pre>
      </div>

      {/* Supported Keywords */}
      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200">
          <h2 className="text-sm font-semibold text-[#142B4A]">Supported Reserved Keywords</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                <th className="py-2.5 px-4 w-44">Keyword</th>
                <th className="py-2.5 px-4">Purpose</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {keywords.map((item) => (
                <tr key={item.kw}>
                  <td className="py-2.5 px-4 font-mono font-semibold text-[#2878D0]">{item.kw}</td>
                  <td className="py-2.5 px-4 text-slate-700">{item.role}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pipeline Stages */}
      <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
        <h2 className="text-sm font-semibold text-[#142B4A]">Compiler Stages Explained</h2>
        <div className="divide-y divide-slate-100">
          {pipelineStages.map((st) => (
            <div key={st.step} className="py-3 first:pt-0 last:pb-0">
              <div className="text-xs font-semibold text-[#142B4A]">{st.step}</div>
              <p className="text-xs text-slate-600 mt-1">{st.detail}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Example Programs with Copy & Open in Studio */}
      <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
        <h2 className="text-sm font-semibold text-[#142B4A]">Example Programs &amp; Error Demonstrations</h2>
        <div className="space-y-4">
          {SAMPLE_PROGRAMS.map((sample) => (
            <div key={sample.id} className="rounded-md border border-slate-200 overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-slate-50 border-b border-slate-200">
                <div>
                  <span className="text-xs font-semibold text-[#142B4A]">{sample.title}</span>
                  <span className="text-xs text-slate-500 ml-2">— {sample.description}</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopy(sample.id, sample.code)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded"
                  >
                    {copiedId === sample.id ? (
                      <Check className="w-3 h-3 text-emerald-600" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                    {copiedId === sample.id ? 'Copied' : 'Copy'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onLoadIntoStudio(sample.code)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-white bg-[#2878D0] hover:bg-[#1E60AA] rounded"
                  >
                    <Code2 className="w-3 h-3" />
                    Try in Studio
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
              <pre className="p-3.5 bg-[#0F1E33] text-emerald-300 font-mono text-xs overflow-x-auto">
                {sample.code}
              </pre>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
