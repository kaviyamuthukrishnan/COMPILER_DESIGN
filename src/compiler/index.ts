import { getDb } from '../db/database.ts';
import { executeIntermediateCode } from './executor.ts';
import { generateIntermediateCode } from './irGenerator.ts';
import { tokenize } from './lexer.ts';
import { parseTokens } from './parser.ts';
import { analyzeSemantics } from './semantic.ts';
import type { CompilationResult, CompilerDiagnostic, ExecutionResult } from './types.ts';

function recordCompilationHistory(
  sourceCode: string,
  compilationStatus: 'SUCCESS' | 'FAILED',
  executionStatus: 'NOT_RUN' | 'EXECUTED' | 'BLOCKED' | 'FAILED',
  summary: string
): number {
  const db = getDb();
  const info = db
    .prepare(
      'INSERT INTO compilation_history (source_code, compilation_status, execution_status, summary) VALUES (?, ?, ?, ?)'
    )
    .run(sourceCode, compilationStatus, executionStatus, summary);
  return Number(info.lastInsertRowid);
}

export function compileProgram(
  sourceCode: string,
  options: { saveHistory?: boolean } = {}
): CompilationResult {
  const startTime = performance.now();
  const saveHistory = options.saveHistory !== false;

  // Stage 1: Lexical Analysis
  const lexResult = tokenize(sourceCode);

  if (lexResult.tokens.length === 0) {
    const durationMs = Math.round((performance.now() - startTime) * 100) / 100;
    return {
      success: false,
      status: 'EMPTY',
      sourceCode,
      tokens: [],
      lexicalErrors: [],
      syntax: {
        status: 'EMPTY',
        totalStatements: 0,
        validStatements: [],
        invalidStatements: [],
        ast: [],
        errors: [],
      },
      semantic: {
        status: 'SKIPPED',
        checks: [],
        errors: [],
      },
      intermediateCode: [],
      errors: [],
      summary: 'No instructions entered. Write REGISTER PATIENT or BOOK APPOINTMENT statements.',
      durationMs,
    };
  }

  // Stage 2: Syntax Analysis
  const syntaxResult = parseTokens(lexResult.tokens);

  const hasLexOrSyntaxErrors = lexResult.errors.length > 0 || syntaxResult.errors.length > 0;

  // Stage 3: Semantic Analysis (runs on parsed AST statements)
  const semanticResult = analyzeSemantics(syntaxResult.ast, hasLexOrSyntaxErrors);

  const allErrors: CompilerDiagnostic[] = [
    ...lexResult.errors,
    ...syntaxResult.errors,
    ...semanticResult.errors,
  ];

  const isSuccess = allErrors.length === 0 && syntaxResult.ast.length > 0;

  // Stage 4: Intermediate Code Generation (only when stages 1-3 succeed cleanly)
  const intermediateCode = isSuccess ? generateIntermediateCode(syntaxResult.ast) : [];

  const summary = isSuccess
    ? `Compiled ${syntaxResult.ast.length} statement${syntaxResult.ast.length === 1 ? '' : 's'} with 0 errors.`
    : `Compilation failed with ${allErrors.length} error${allErrors.length === 1 ? '' : 's'}.`;

  let compilationId: number | undefined;
  if (saveHistory) {
    compilationId = recordCompilationHistory(
      sourceCode,
      isSuccess ? 'SUCCESS' : 'FAILED',
      'NOT_RUN',
      summary
    );
  }

  const durationMs = Math.round((performance.now() - startTime) * 100) / 100;

  return {
    success: isSuccess,
    status: isSuccess ? 'COMPILATION_SUCCESS' : 'COMPILATION_FAILED',
    compilationId,
    sourceCode,
    tokens: lexResult.tokens,
    lexicalErrors: lexResult.errors,
    syntax: syntaxResult,
    semantic: semanticResult,
    intermediateCode,
    errors: allErrors,
    summary,
    durationMs,
  };
}

export function compileAndExecuteProgram(sourceCode: string): ExecutionResult {
  // Run stages 1-4 without saving yet; we'll record final compilation+execution status together
  const compileResult = compileProgram(sourceCode, { saveHistory: false });

  if (compileResult.status === 'EMPTY') {
    return {
      ...compileResult,
      executed: false,
      executionStatus: 'BLOCKED',
      executionResults: [],
    };
  }

  if (!compileResult.success) {
    const compilationId = recordCompilationHistory(
      sourceCode,
      'FAILED',
      'BLOCKED',
      `Execution blocked: ${compileResult.errors.length} compiler error(s) detected.`
    );
    return {
      ...compileResult,
      compilationId,
      executed: false,
      executionStatus: 'BLOCKED',
      executionResults: [],
    };
  }

  try {
    const executionResults = executeIntermediateCode(compileResult.intermediateCode);
    const summary = `Compiled & executed ${executionResults.length} instruction${executionResults.length === 1 ? '' : 's'} into SQLite.`;
    const compilationId = recordCompilationHistory(sourceCode, 'SUCCESS', 'EXECUTED', summary);
    return {
      ...compileResult,
      compilationId,
      summary,
      executed: true,
      executionStatus: 'EXECUTED',
      executionResults,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Database execution error.';
    const execError: CompilerDiagnostic = {
      stage: 'Execution Engine',
      errorType: 'ExecutionTransactionError',
      line: 1,
      column: 1,
      message,
      suggestion: 'Verify database constraints and retry execution.',
    };
    const compilationId = recordCompilationHistory(sourceCode, 'SUCCESS', 'FAILED', message);
    return {
      ...compileResult,
      compilationId,
      success: false,
      errors: [...compileResult.errors, execError],
      executed: false,
      executionStatus: 'FAILED',
      executionResults: [],
      summary: message,
    };
  }
}
