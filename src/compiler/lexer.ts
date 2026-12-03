import type { CompilerDiagnostic, Token } from './types.ts';

export const RESERVED_KEYWORDS = new Set<string>([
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

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

export function suggestKeyword(word: string): string | undefined {
  const upper = word.toUpperCase();
  if (RESERVED_KEYWORDS.has(upper)) {
    return upper;
  }
  let bestWord: string | undefined;
  let bestDist = 4;
  for (const kw of RESERVED_KEYWORDS) {
    const dist = levenshtein(upper, kw);
    if (dist < bestDist) {
      bestDist = dist;
      bestWord = kw;
    }
  }
  return bestDist <= 3 ? bestWord : undefined;
}

export interface LexerOutput {
  tokens: Token[];
  errors: CompilerDiagnostic[];
}

export function tokenize(source: string): LexerOutput {
  const tokens: Token[] = [];
  const errors: CompilerDiagnostic[] = [];

  let i = 0;
  let line = 1;
  let column = 1;
  let tokenNumber = 1;

  while (i < source.length) {
    const ch = source[i];

    // Whitespace
    if (ch === ' ' || ch === '\t' || ch === '\r') {
      i++;
      column++;
      continue;
    }

    if (ch === '\n') {
      i++;
      line++;
      column = 1;
      continue;
    }

    // Single-line comment starting with #
    if (ch === '#') {
      while (i < source.length && source[i] !== '\n') {
        i++;
        column++;
      }
      continue;
    }

    // Semicolon symbol
    if (ch === ';') {
      tokens.push({
        tokenNumber: tokenNumber++,
        value: ';',
        type: 'SYMBOL',
        line,
        column,
      });
      i++;
      column++;
      continue;
    }

    // String literal "..."
    if (ch === '"') {
      const startCol = column;
      const startLine = line;
      i++;
      column++;
      let literal = '';
      let closed = false;

      while (i < source.length) {
        const curr = source[i];
        if (curr === '\n') {
          break;
        }
        if (curr === '\\' && i + 1 < source.length) {
          const next = source[i + 1];
          if (next === '"' || next === '\\') {
            literal += next;
            i += 2;
            column += 2;
            continue;
          }
        }
        if (curr === '"') {
          closed = true;
          i++;
          column++;
          break;
        }
        literal += curr;
        i++;
        column++;
      }

      if (!closed) {
        tokens.push({
          tokenNumber: tokenNumber++,
          value: `"${literal}`,
          type: 'INVALID',
          line: startLine,
          column: startCol,
        });
        errors.push({
          stage: 'Lexical Analysis',
          errorType: 'UnterminatedStringError',
          line: startLine,
          column: startCol,
          message: `Unterminated string literal starting at line ${startLine}, column ${startCol}.`,
          suggestion: 'Add a closing double quote (") before the end of the line.',
        });
      } else {
        tokens.push({
          tokenNumber: tokenNumber++,
          value: literal,
          literal,
          type: 'STRING',
          line: startLine,
          column: startCol,
        });
      }
      continue;
    }

    // Number literal (supports optional leading negative sign for semantic testing e.g. -5)
    if ((ch >= '0' && ch <= '9') || (ch === '-' && i + 1 < source.length && source[i + 1] >= '0' && source[i + 1] <= '9')) {
      const startCol = column;
      let numStr = '';
      if (ch === '-') {
        numStr += '-';
        i++;
        column++;
      }
      while (i < source.length && source[i] >= '0' && source[i] <= '9') {
        numStr += source[i];
        i++;
        column++;
      }
      if (i < source.length && source[i] === '.' && i + 1 < source.length && source[i + 1] >= '0' && source[i + 1] <= '9') {
        numStr += '.';
        i++;
        column++;
        while (i < source.length && source[i] >= '0' && source[i] <= '9') {
          numStr += source[i];
          i++;
          column++;
        }
      }

      // Check if immediately followed by letters (e.g., 25abc)
      if (i < source.length && /[A-Za-z_]/.test(source[i])) {
        let invalidSeq = numStr;
        while (i < source.length && /[A-Za-z0-9_]/.test(source[i])) {
          invalidSeq += source[i];
          i++;
          column++;
        }
        tokens.push({
          tokenNumber: tokenNumber++,
          value: invalidSeq,
          type: 'INVALID',
          line,
          column: startCol,
        });
        errors.push({
          stage: 'Lexical Analysis',
          errorType: 'MalformedNumberError',
          line,
          column: startCol,
          message: `Malformed numeric token '${invalidSeq}' on line ${line}.`,
          suggestion: 'Use digits only for numeric values such as AGE 25.',
        });
      } else {
        tokens.push({
          tokenNumber: tokenNumber++,
          value: numStr,
          literal: Number(numStr),
          type: 'NUMBER',
          line,
          column: startCol,
        });
      }
      continue;
    }

    // Keywords or unknown identifiers
    if (/[A-Za-z_]/.test(ch)) {
      const startCol = column;
      let word = '';
      while (i < source.length && /[A-Za-z0-9_]/.test(source[i])) {
        word += source[i];
        i++;
        column++;
      }

      if (RESERVED_KEYWORDS.has(word)) {
        tokens.push({
          tokenNumber: tokenNumber++,
          value: word,
          type: 'KEYWORD',
          line,
          column: startCol,
        });
      } else {
        const suggestion = suggestKeyword(word);
        tokens.push({
          tokenNumber: tokenNumber++,
          value: word,
          type: 'UNKNOWN_KEYWORD',
          line,
          column: startCol,
        });
        errors.push({
          stage: 'Lexical Analysis',
          errorType: 'UnknownKeywordError',
          line,
          column: startCol,
          message: `Unknown keyword or unquoted identifier '${word}' at line ${line}, column ${startCol}.`,
          suggestion: suggestion
            ? `Did you mean the uppercase keyword '${suggestion}'? (Or wrap text values in double quotes "...")`
            : 'Use supported uppercase DSL keywords (REGISTER, PATIENT, AGE, GENDER, PHONE, BOOK, APPOINTMENT, DOCTOR, DATE, TIME) and wrap string values in quotes.',
        });
      }
      continue;
    }

    // Any other invalid character
    tokens.push({
      tokenNumber: tokenNumber++,
      value: ch,
      type: 'INVALID',
      line,
      column,
    });
    errors.push({
      stage: 'Lexical Analysis',
      errorType: 'InvalidCharacterError',
      line,
      column,
      message: `Invalid character '${ch}' at line ${line}, column ${column}.`,
      suggestion: 'Remove unexpected symbols or enclose text data inside double quotes ("...").',
    });
    i++;
    column++;
  }

  return { tokens, errors };
}
