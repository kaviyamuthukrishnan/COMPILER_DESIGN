import { suggestKeyword } from './lexer.ts';
import type {
  BookAppointmentAstNode,
  CompilerDiagnostic,
  ParsedStatementSummary,
  RegisterPatientAstNode,
  StatementAstNode,
  SyntaxAnalysisResult,
  Token,
} from './types.ts';

class ParserCursor {
  private tokens: Token[];
  private pos = 0;

  constructor(tokens: Token[]) {
    this.tokens = tokens;
  }

  peek(offset = 0): Token | undefined {
    return this.tokens[this.pos + offset];
  }

  advance(): Token | undefined {
    const tok = this.tokens[this.pos];
    if (tok) this.pos++;
    return tok;
  }

  isAtEnd(): boolean {
    return this.pos >= this.tokens.length;
  }

  previous(): Token | undefined {
    return this.tokens[this.pos - 1];
  }

  synchronizeToNextStatement(): void {
    while (!this.isAtEnd()) {
      const curr = this.peek();
      if (!curr) break;
      if (curr.type === 'SYMBOL' && curr.value === ';') {
        this.advance();
        return;
      }
      if (curr.type === 'KEYWORD' && (curr.value === 'REGISTER' || curr.value === 'BOOK')) {
        return;
      }
      this.advance();
    }
  }
}

export function parseTokens(tokens: Token[]): SyntaxAnalysisResult {
  if (tokens.length === 0) {
    return {
      status: 'EMPTY',
      totalStatements: 0,
      validStatements: [],
      invalidStatements: [],
      ast: [],
      errors: [],
    };
  }

  const cursor = new ParserCursor(tokens);
  const validStatements: ParsedStatementSummary[] = [];
  const invalidStatements: ParsedStatementSummary[] = [];
  const ast: StatementAstNode[] = [];
  const errors: CompilerDiagnostic[] = [];

  let statementNumber = 1;

  while (!cursor.isAtEnd()) {
    const startTok = cursor.peek()!;

    // Skip stray semicolons gracefully or report empty statement?
    if (startTok.type === 'SYMBOL' && startTok.value === ';') {
      cursor.advance();
      continue;
    }

    if (startTok.type === 'KEYWORD' && startTok.value === 'REGISTER') {
      const result = parseRegisterStatement(cursor, statementNumber, errors);
      if (result.valid && result.ast) {
        validStatements.push(result);
        ast.push(result.ast);
      } else {
        invalidStatements.push(result);
        cursor.synchronizeToNextStatement();
      }
      statementNumber++;
    } else if (startTok.type === 'KEYWORD' && startTok.value === 'BOOK') {
      const result = parseBookStatement(cursor, statementNumber, errors);
      if (result.valid && result.ast) {
        validStatements.push(result);
        ast.push(result.ast);
      } else {
        invalidStatements.push(result);
        cursor.synchronizeToNextStatement();
      }
      statementNumber++;
    } else {
      const closest = startTok.type === 'UNKNOWN_KEYWORD' ? suggestKeyword(startTok.value) : undefined;
      errors.push({
        stage: 'Syntax Analysis',
        errorType: 'UnexpectedStatementStartError',
        line: startTok.line,
        column: startTok.column,
        message: `Expected statement starting with 'REGISTER' or 'BOOK', found '${startTok.value}' (${startTok.type}) on line ${startTok.line}.`,
        suggestion: closest
          ? `Did you mean '${closest}'? Statements must begin with REGISTER PATIENT or BOOK APPOINTMENT.`
          : 'Begin each instruction with REGISTER PATIENT ... or BOOK APPOINTMENT ...',
      });
      invalidStatements.push({
        statementNumber,
        line: startTok.line,
        kind: 'UNKNOWN',
        valid: false,
        summary: `Invalid statement starting with '${startTok.value}'`,
      });
      cursor.synchronizeToNextStatement();
      statementNumber++;
    }
  }

  return {
    status: errors.length === 0 ? 'VALID' : 'INVALID',
    totalStatements: validStatements.length + invalidStatements.length,
    validStatements,
    invalidStatements,
    ast,
    errors,
  };
}

function expectKeyword(
  cursor: ParserCursor,
  expected: string,
  errors: CompilerDiagnostic[],
  stmtLine: number
): Token | null {
  const tok = cursor.peek();
  if (!tok) {
    const prev = cursor.previous();
    errors.push({
      stage: 'Syntax Analysis',
      errorType: 'UnexpectedEOFError',
      line: prev?.line ?? stmtLine,
      column: (prev?.column ?? 1) + (prev?.value.length ?? 0),
      message: `Unexpected end of input: expected keyword '${expected}'.`,
      suggestion: `Complete the instruction by adding ${expected}.`,
    });
    return null;
  }
  if (tok.type === 'KEYWORD' && tok.value === expected) {
    return cursor.advance()!;
  }
  errors.push({
    stage: 'Syntax Analysis',
    errorType: 'ExpectedKeywordError',
    line: tok.line,
    column: tok.column,
    message: `Expected keyword '${expected}', found '${tok.value}' (${tok.type}) on line ${tok.line}.`,
    suggestion: `Insert or correct the keyword to '${expected}'.`,
  });
  return null;
}

function expectString(
  cursor: ParserCursor,
  fieldLabel: string,
  errors: CompilerDiagnostic[],
  stmtLine: number
): Token | null {
  const tok = cursor.peek();
  if (!tok) {
    const prev = cursor.previous();
    errors.push({
      stage: 'Syntax Analysis',
      errorType: 'MissingLiteralError',
      line: prev?.line ?? stmtLine,
      column: (prev?.column ?? 1) + (prev?.value.length ?? 0),
      message: `Expected quoted string for ${fieldLabel}, reached end of input.`,
      suggestion: `Provide a double-quoted string value for ${fieldLabel}, e.g. "...".`,
    });
    return null;
  }
  if (tok.type === 'STRING') {
    return cursor.advance()!;
  }
  errors.push({
    stage: 'Syntax Analysis',
    errorType: 'ExpectedStringError',
    line: tok.line,
    column: tok.column,
    message: `Expected STRING literal for ${fieldLabel}, found '${tok.value}' (${tok.type}) on line ${tok.line}.`,
    suggestion: `Wrap the ${fieldLabel} value in double quotes, e.g. "${tok.value}".`,
  });
  return null;
}

function expectNumber(
  cursor: ParserCursor,
  fieldLabel: string,
  errors: CompilerDiagnostic[],
  stmtLine: number
): Token | null {
  const tok = cursor.peek();
  if (!tok) {
    const prev = cursor.previous();
    errors.push({
      stage: 'Syntax Analysis',
      errorType: 'MissingNumberError',
      line: prev?.line ?? stmtLine,
      column: (prev?.column ?? 1) + (prev?.value.length ?? 0),
      message: `Expected numeric value for ${fieldLabel}, reached end of input.`,
      suggestion: `Provide an unquoted number for ${fieldLabel}, e.g. 25.`,
    });
    return null;
  }
  if (tok.type === 'NUMBER') {
    return cursor.advance()!;
  }
  errors.push({
    stage: 'Syntax Analysis',
    errorType: 'ExpectedNumberError',
    line: tok.line,
    column: tok.column,
    message: `Expected NUMBER for ${fieldLabel}, found '${tok.value}' (${tok.type}) on line ${tok.line}.`,
    suggestion: `Provide a numeric integer for ${fieldLabel} without quotes, e.g. AGE 25.`,
  });
  return null;
}

function expectSemicolon(
  cursor: ParserCursor,
  errors: CompilerDiagnostic[],
  stmtLine: number
): boolean {
  const tok = cursor.peek();
  if (tok && tok.type === 'SYMBOL' && tok.value === ';') {
    cursor.advance();
    return true;
  }
  const prev = cursor.previous();
  const errLine = prev?.line ?? stmtLine;
  const errCol = (prev?.column ?? 1) + (prev?.value.length ?? 0);
  errors.push({
    stage: 'Syntax Analysis',
    errorType: 'MissingSemicolonError',
    line: errLine,
    column: errCol,
    message: tok
      ? `Missing semicolon ';' after statement on line ${errLine} (found '${tok.value}' on line ${tok.line}).`
      : `Missing semicolon ';' at the end of statement on line ${errLine}.`,
    suggestion: `Append ';' at the end of the statement on line ${errLine}.`,
  });
  return false;
}

function parseRegisterStatement(
  cursor: ParserCursor,
  statementNumber: number,
  errors: CompilerDiagnostic[]
): ParsedStatementSummary {
  const registerTok = cursor.advance()!; // 'REGISTER'
  const line = registerTok.line;

  if (!expectKeyword(cursor, 'PATIENT', errors, line)) {
    return { statementNumber, line, kind: 'REGISTER_PATIENT', valid: false, summary: 'Invalid REGISTER syntax (expected PATIENT)' };
  }
  const nameTok = expectString(cursor, 'PATIENT name', errors, line);
  if (!nameTok) {
    return { statementNumber, line, kind: 'REGISTER_PATIENT', valid: false, summary: 'Invalid REGISTER syntax (missing patient name string)' };
  }

  if (!expectKeyword(cursor, 'AGE', errors, line)) {
    return { statementNumber, line, kind: 'REGISTER_PATIENT', valid: false, summary: 'Invalid REGISTER syntax (expected AGE)' };
  }
  const ageTok = expectNumber(cursor, 'AGE', errors, line);
  if (!ageTok) {
    return { statementNumber, line, kind: 'REGISTER_PATIENT', valid: false, summary: 'Invalid REGISTER syntax (missing numeric age)' };
  }

  if (!expectKeyword(cursor, 'GENDER', errors, line)) {
    return { statementNumber, line, kind: 'REGISTER_PATIENT', valid: false, summary: 'Invalid REGISTER syntax (expected GENDER)' };
  }
  const genderTok = expectString(cursor, 'GENDER', errors, line);
  if (!genderTok) {
    return { statementNumber, line, kind: 'REGISTER_PATIENT', valid: false, summary: 'Invalid REGISTER syntax (missing gender string)' };
  }

  if (!expectKeyword(cursor, 'PHONE', errors, line)) {
    return { statementNumber, line, kind: 'REGISTER_PATIENT', valid: false, summary: 'Invalid REGISTER syntax (expected PHONE)' };
  }
  const phoneTok = expectString(cursor, 'PHONE', errors, line);
  if (!phoneTok) {
    return { statementNumber, line, kind: 'REGISTER_PATIENT', valid: false, summary: 'Invalid REGISTER syntax (missing phone string)' };
  }

  if (!expectSemicolon(cursor, errors, line)) {
    return { statementNumber, line, kind: 'REGISTER_PATIENT', valid: false, summary: `Missing ';' after REGISTER PATIENT "${nameTok.value}"` };
  }

  const astNode: RegisterPatientAstNode = {
    kind: 'REGISTER_PATIENT',
    line,
    column: registerTok.column,
    name: String(nameTok.literal ?? nameTok.value),
    age: Number(ageTok.literal ?? ageTok.value),
    ageRaw: ageTok.value,
    gender: String(genderTok.literal ?? genderTok.value),
    phone: String(phoneTok.literal ?? phoneTok.value),
  };

  return {
    statementNumber,
    line,
    kind: 'REGISTER_PATIENT',
    valid: true,
    summary: `REGISTER PATIENT "${astNode.name}" (AGE ${astNode.ageRaw}, GENDER "${astNode.gender}")`,
    ast: astNode,
  };
}

function parseBookStatement(
  cursor: ParserCursor,
  statementNumber: number,
  errors: CompilerDiagnostic[]
): ParsedStatementSummary {
  const bookTok = cursor.advance()!; // 'BOOK'
  const line = bookTok.line;

  if (!expectKeyword(cursor, 'APPOINTMENT', errors, line)) {
    return { statementNumber, line, kind: 'BOOK_APPOINTMENT', valid: false, summary: 'Invalid BOOK syntax (expected APPOINTMENT)' };
  }
  if (!expectKeyword(cursor, 'PATIENT', errors, line)) {
    return { statementNumber, line, kind: 'BOOK_APPOINTMENT', valid: false, summary: 'Invalid BOOK syntax (expected PATIENT)' };
  }
  const patientTok = expectString(cursor, 'PATIENT name', errors, line);
  if (!patientTok) {
    return { statementNumber, line, kind: 'BOOK_APPOINTMENT', valid: false, summary: 'Invalid BOOK syntax (missing patient name string)' };
  }

  if (!expectKeyword(cursor, 'DOCTOR', errors, line)) {
    return { statementNumber, line, kind: 'BOOK_APPOINTMENT', valid: false, summary: 'Invalid BOOK syntax (expected DOCTOR)' };
  }
  const doctorTok = expectString(cursor, 'DOCTOR name', errors, line);
  if (!doctorTok) {
    return { statementNumber, line, kind: 'BOOK_APPOINTMENT', valid: false, summary: 'Invalid BOOK syntax (missing doctor name string)' };
  }

  if (!expectKeyword(cursor, 'DATE', errors, line)) {
    return { statementNumber, line, kind: 'BOOK_APPOINTMENT', valid: false, summary: 'Invalid BOOK syntax (expected DATE)' };
  }
  const dateTok = expectString(cursor, 'DATE', errors, line);
  if (!dateTok) {
    return { statementNumber, line, kind: 'BOOK_APPOINTMENT', valid: false, summary: 'Invalid BOOK syntax (missing date string)' };
  }

  if (!expectKeyword(cursor, 'TIME', errors, line)) {
    return { statementNumber, line, kind: 'BOOK_APPOINTMENT', valid: false, summary: 'Invalid BOOK syntax (expected TIME)' };
  }
  const timeTok = expectString(cursor, 'TIME', errors, line);
  if (!timeTok) {
    return { statementNumber, line, kind: 'BOOK_APPOINTMENT', valid: false, summary: 'Invalid BOOK syntax (missing time string)' };
  }

  if (!expectSemicolon(cursor, errors, line)) {
    return { statementNumber, line, kind: 'BOOK_APPOINTMENT', valid: false, summary: `Missing ';' after BOOK APPOINTMENT for "${patientTok.value}"` };
  }

  const astNode: BookAppointmentAstNode = {
    kind: 'BOOK_APPOINTMENT',
    line,
    column: bookTok.column,
    patientName: String(patientTok.literal ?? patientTok.value),
    doctorName: String(doctorTok.literal ?? doctorTok.value),
    date: String(dateTok.literal ?? dateTok.value),
    time: String(timeTok.literal ?? timeTok.value),
  };

  return {
    statementNumber,
    line,
    kind: 'BOOK_APPOINTMENT',
    valid: true,
    summary: `BOOK APPOINTMENT for "${astNode.patientName}" with ${astNode.doctorName} on ${astNode.date} at ${astNode.time}`,
    ast: astNode,
  };
}
