export type NavPage =
  | 'overview'
  | 'studio'
  | 'patients'
  | 'appointments'
  | 'output'
  | 'database'
  | 'docs';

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

export interface CompilerDiagnostic {
  stage: string;
  errorType: string;
  line: number;
  column: number;
  message: string;
  suggestion?: string;
}

export interface ParsedStatementSummary {
  statementNumber: number;
  line: number;
  kind: 'REGISTER_PATIENT' | 'BOOK_APPOINTMENT' | 'UNKNOWN';
  valid: boolean;
  summary: string;
}

export interface SyntaxAnalysisResult {
  status: 'VALID' | 'INVALID' | 'EMPTY';
  totalStatements: number;
  validStatements: ParsedStatementSummary[];
  invalidStatements: ParsedStatementSummary[];
  ast: unknown[];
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

export interface CompilationResponse {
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
  executed?: boolean;
  executionStatus?: 'EXECUTED' | 'BLOCKED' | 'FAILED';
  executionResults?: ExecutionOperationResult[];
}

export interface PatientRecord {
  patient_id: number;
  name: string;
  age: number;
  gender: string;
  phone: string;
  created_at: string;
}

export interface AppointmentRecord {
  appointment_id: number;
  patient_id: number;
  patient_name?: string;
  doctor_name: string;
  appointment_date: string;
  appointment_time: string;
  status: string;
  created_at: string;
}

export interface CompilationHistoryRecord {
  compilation_id: number;
  source_code: string;
  compilation_status: string;
  execution_status: string;
  summary: string | null;
  created_at: string;
}

export interface DashboardData {
  stats: {
    totalPatients: number;
    totalAppointments: number;
    scheduledAppointments: number;
    completedAppointments?: number;
    cancelledAppointments?: number;
    successfulCompilations: number;
    compilationErrors: number;
  };
  recentPatients: PatientRecord[];
  upcomingAppointments: AppointmentRecord[];
  recentCompilations: CompilationHistoryRecord[];
}

export interface SampleProgram {
  id: string;
  title: string;
  description: string;
  expectedOutcome: 'valid' | 'invalid';
  code: string;
}

export const SAMPLE_PROGRAMS: SampleProgram[] = [
  {
    id: 'ex1-register',
    title: 'Example 1 — Patient Registration',
    description: 'Registers a new patient record using REGISTER PATIENT.',
    expectedOutcome: 'valid',
    code: `REGISTER PATIENT "Arun Kumar" AGE 25 GENDER "Male" PHONE "9876543210";`,
  },
  {
    id: 'ex2-appointment',
    title: 'Example 2 — Appointment Booking',
    description: 'Schedules an appointment with Dr. Karthik Pandi for an existing registered patient.',
    expectedOutcome: 'valid',
    code: `BOOK APPOINTMENT PATIENT "Arun Kumar" DOCTOR "Dr. Karthik Pandi" DATE "2026-12-10" TIME "10:30";`,
  },
  {
    id: 'ex3-multi',
    title: 'Example 3 — Multiple Operations',
    description: 'Registers a patient and books an appointment with Dr. Karthik Pandi in one atomic transaction.',
    expectedOutcome: 'valid',
    code: `REGISTER PATIENT "Priya" AGE 30 GENDER "Female" PHONE "9876501234";\nBOOK APPOINTMENT PATIENT "Priya" DOCTOR "Dr. Karthik Pandi" DATE "2026-12-11" TIME "11:00";`,
  },
  {
    id: 'ex4-invalid-semantic',
    title: 'Example 4 — Invalid Semantic Program',
    description: 'Demonstrates semantic validation catching negative age and invalid phone.',
    expectedOutcome: 'invalid',
    code: `REGISTER PATIENT "Kumar" AGE -5 GENDER "Male" PHONE "123";`,
  },
  {
    id: 'ex5-syntax-error',
    title: 'Example 5 — Syntax & Keyword Error',
    description: 'Demonstrates unknown keyword and missing semicolon recovery.',
    expectedOutcome: 'invalid',
    code: `REGISTOR PATIENT "Suresh" AGE 40 GENDER "Male" PHONE "9876511122"\nBOOK APPOINTMENT PATIENT "Vikram Nair (Demo)" DOCTOR "Dr. Karthik Pandi" DATE "2026-12-15" TIME "09:45";`,
  },
];
