import React, { useMemo, useRef, useState } from 'react';

interface DslCodeEditorProps {
  value: string;
  onChange: (nextValue: string) => void;
  errorLines?: number[];
  readOnly?: boolean;
  minHeight?: string;
}

const DSL_KEYWORDS = new Set([
  'REGISTER',
  'PATIENT',
  'AGE',
  'GENDER',
  'PHONE',
  'BOOK',
  'APPOINTMENT',
  'DOCTOR',
  'DATE',
  'TIME',
]);

function highlightLine(line: string): React.ReactNode[] {
  if (!line) return [' '];

  const nodes: React.ReactNode[] = [];
  let i = 0;
  let key = 0;

  while (i < line.length) {
    const ch = line[i];

    // Comment
    if (ch === '#') {
      nodes.push(
        <span key={key++} className="text-slate-500 italic">
          {line.slice(i)}
        </span>
      );
      break;
    }

    // String literal
    if (ch === '"') {
      let j = i + 1;
      let closed = false;
      while (j < line.length) {
        if (line[j] === '\\' && j + 1 < line.length) {
          j += 2;
          continue;
        }
        if (line[j] === '"') {
          j++;
          closed = true;
          break;
        }
        j++;
      }
      nodes.push(
        <span
          key={key++}
          className={closed ? 'text-emerald-300' : 'text-red-400 underline decoration-wavy'}
        >
          {line.slice(i, j)}
        </span>
      );
      i = j;
      continue;
    }

    // Semicolon
    if (ch === ';') {
      nodes.push(
        <span key={key++} className="text-slate-400 font-semibold">
          ;
        </span>
      );
      i++;
      continue;
    }

    // Number (with optional -)
    if (
      (ch >= '0' && ch <= '9') ||
      (ch === '-' && i + 1 < line.length && line[i + 1] >= '0' && line[i + 1] <= '9')
    ) {
      let j = i + 1;
      while (j < line.length && /[0-9.]/.test(line[j])) j++;
      nodes.push(
        <span key={key++} className="text-amber-300">
          {line.slice(i, j)}
        </span>
      );
      i = j;
      continue;
    }

    // Identifier / keyword
    if (/[A-Za-z_]/.test(ch)) {
      let j = i + 1;
      while (j < line.length && /[A-Za-z0-9_]/.test(line[j])) j++;
      const word = line.slice(i, j);
      if (DSL_KEYWORDS.has(word)) {
        nodes.push(
          <span key={key++} className="text-sky-400 font-semibold">
            {word}
          </span>
        );
      } else {
        nodes.push(
          <span key={key++} className="text-rose-300 underline decoration-rose-400/70 decoration-dotted">
            {word}
          </span>
        );
      }
      i = j;
      continue;
    }

    // Whitespace
    if (ch === ' ' || ch === '\t') {
      let j = i + 1;
      while (j < line.length && (line[j] === ' ' || line[j] === '\t')) j++;
      nodes.push(<span key={key++}>{line.slice(i, j)}</span>);
      i = j;
      continue;
    }

    // Invalid symbol
    nodes.push(
      <span key={key++} className="text-red-400 bg-red-500/20 rounded-xs">
        {ch}
      </span>
    );
    i++;
  }

  return nodes;
}

export const DslCodeEditor: React.FC<DslCodeEditorProps> = ({
  value,
  onChange,
  errorLines = [],
  readOnly = false,
  minHeight = '320px',
}) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const preRef = useRef<HTMLPreElement>(null);
  const gutterRef = useRef<HTMLDivElement>(null);
  const [activeLine, setActiveLine] = useState<number>(1);

  const lines = useMemo(() => value.split('\n'), [value]);
  const errorSet = useMemo(() => new Set(errorLines), [errorLines]);

  const handleScroll = () => {
    if (!textareaRef.current) return;
    const { scrollTop, scrollLeft } = textareaRef.current;
    if (preRef.current) {
      preRef.current.scrollTop = scrollTop;
      preRef.current.scrollLeft = scrollLeft;
    }
    if (gutterRef.current) {
      gutterRef.current.scrollTop = scrollTop;
    }
  };

  const updateActiveLine = () => {
    const el = textareaRef.current;
    if (!el) return;
    const pos = el.selectionStart ?? 0;
    const currentLine = el.value.slice(0, pos).split('\n').length;
    setActiveLine(currentLine);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const el = e.currentTarget;
      const start = el.selectionStart;
      const end = el.selectionEnd;
      const next = value.slice(0, start) + '  ' + value.slice(end);
      onChange(next);
      requestAnimationFrame(() => {
        if (textareaRef.current) {
          textareaRef.current.selectionStart = start + 2;
          textareaRef.current.selectionEnd = start + 2;
        }
      });
    }
  };

  return (
    <div
      className="relative flex rounded-lg border border-slate-800 bg-[#0F1E33] text-slate-100 overflow-hidden"
      style={{ minHeight }}
    >
      {/* Line numbers gutter */}
      <div
        ref={gutterRef}
        aria-hidden="true"
        className="w-12 shrink-0 select-none bg-[#0B1728] border-r border-slate-800/90 py-4 overflow-hidden text-right pr-3 dsl-editor-layer tabular-nums"
      >
        {lines.map((_, index) => {
          const lineNum = index + 1;
          const hasError = errorSet.has(lineNum);
          const isActive = activeLine === lineNum;
          return (
            <div
              key={lineNum}
              className={`h-6 leading-6 text-xs ${
                hasError
                  ? 'text-red-400 font-semibold'
                  : isActive
                    ? 'text-sky-300 font-medium'
                    : 'text-slate-500'
              }`}
            >
              {lineNum}
            </div>
          );
        })}
      </div>

      {/* Highlighted layer + editable textarea */}
      <div className="relative flex-1 overflow-hidden">
        <pre
          ref={preRef}
          aria-hidden="true"
          className="dsl-editor-layer m-0 p-4 h-full w-full overflow-hidden pointer-events-none whitespace-pre"
        >
          {lines.map((line, index) => {
            const lineNum = index + 1;
            const hasError = errorSet.has(lineNum);
            const isActive = activeLine === lineNum;
            return (
              <div
                key={lineNum}
                className={`h-6 px-1 -mx-1 rounded-xs ${
                  hasError
                    ? 'bg-red-500/15'
                    : isActive
                      ? 'bg-white/[0.03]'
                      : ''
                }`}
              >
                {highlightLine(line)}
              </div>
            );
          })}
        </pre>

        <textarea
          ref={textareaRef}
          value={value}
          readOnly={readOnly}
          onChange={(e) => {
            onChange(e.target.value);
            updateActiveLine();
          }}
          onScroll={handleScroll}
          onClick={updateActiveLine}
          onKeyUp={updateActiveLine}
          onKeyDown={handleKeyDown}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          aria-label="Hospital DSL Source Code Editor"
          placeholder='REGISTER PATIENT "Arun Kumar" AGE 25 GENDER "Male" PHONE "9876543210";'
          className="dsl-editor-layer absolute inset-0 w-full h-full p-4 m-0 bg-transparent text-transparent caret-sky-300 resize-none focus:outline-none whitespace-pre overflow-auto selection:bg-sky-500/30"
        />
      </div>
    </div>
  );
};
