export type TokenType =
  | 'KEYWORD'
  | 'STRING'
  | 'NUMBER'
  | 'SYMBOL'
  | 'UNKNOWN_KEYWORD'
  | 'INVALID';

export interface Token {
  tokenNumber: number;
  value: string;
  literal?: string | number;
  type: TokenType;
  line: number;
  column: number;
}

export type CompilerStage =
  | 'Lexical Analysis'
  | 'Syntax Analysis'
  | 'Semantic Analysis'
  | 'Intermediate Code Generation'
  | 'Execution Engine';

export interface CompilerDiagnostic {
  stage: CompilerStage;
  errorType: string;
  line: number;
  column: number;
  message: string;
  suggestion?: string;
}

export interface RegisterPatientAstNode {
  kind: 'REGISTER_PATIENT';
  line: number;
  column: number;
  name: string;
  age: number;
  ageRaw: string;
  gender: string;
  phone: string;
}

export interface BookAppointmentAstNode {
  kind: 'BOOK_APPOINTMENT';
  line: number;
  column: number;
  patientName: string;
  doctorName: string;
  date: string;
  time: string;
}

export type StatementAstNode = RegisterPatientAstNode | BookAppointmentAstNode;

export interface ParsedStatementSummary {
  statementNumber: number;
  line: number;
  kind: 'REGISTER_PATIENT' | 'BOOK_APPOINTMENT' | 'UNKNOWN';
  valid: boolean;
  summary: string;
  ast?: StatementAstNode;
}

export interface SyntaxAnalysisResult {
  status: 'VALID' | 'INVALID' | 'EMPTY';
  totalStatements: number;
  validStatements: ParsedStatementSummary[];
  invalidStatements: ParsedStatementSummary[];
  ast: StatementAstNode[];
  errors: CompilerDiagnostic[];
}

export interface SemanticCheckItem {
  statementNumber: number;
  line: number;
  operation: string;
  valid: boolean;
  checks: Array<{
    rule: string;
    passed: boolean;
    detail: string;
  }>;
}

export interface SemanticAnalysisResult {
  status: 'VALID' | 'INVALID' | 'SKIPPED';
  checks: SemanticCheckItem[];
  errors: CompilerDiagnostic[];
}

export interface IntermediateInstruction {
  index: number;
  line: number;
  op: 'CREATE_PATIENT' | 'CREATE_APPOINTMENT';
  targetRegister: string;
  args: Record<string, string | number>;
  callText: string;
  threeAddressCode: string;
}

export interface ExecutionOperationResult {
  index: number;
  line: number;
  op: 'CREATE_PATIENT' | 'CREATE_APPOINTMENT';
  status: 'SUCCESS' | 'ERROR';
  recordId: number;
  displayId: string;
  message: string;
  data: Record<string, string | number>;
}

export interface CompilationResult {
  success: boolean;
  status: 'COMPILATION_SUCCESS' | 'COMPILATION_FAILED' | 'EMPTY';
  compilationId?: number;
  sourceCode: string;
  tokens: Token[];
  lexicalErrors: CompilerDiagnostic[];
  syntax: SyntaxAnalysisResult;
  semantic: SemanticAnalysisResult;
  intermediateCode: IntermediateInstruction[];
  errors: CompilerDiagnostic[];
  summary: string;
  durationMs: number;
}

export interface ExecutionResult extends CompilationResult {
  executed: boolean;
  executionStatus: 'EXECUTED' | 'BLOCKED' | 'FAILED';
  executionResults: ExecutionOperationResult[];
}
