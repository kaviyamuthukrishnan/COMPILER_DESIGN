import ply.yacc as yacc
from lexer import tokens, build_lexer

syntax_errors = []


def p_program(p):
    '''program : statement_list'''
    p[0] = p[1]


def p_statement_list_multi(p):
    '''statement_list : statement_list statement'''
    p[0] = p[1] + ([p[2]] if p[2] is not None else [])


def p_statement_list_single(p):
    '''statement_list : statement'''
    p[0] = [p[1]] if p[1] is not None else []


def p_statement_register(p):
    '''statement : REGISTER PATIENT STRING AGE NUMBER GENDER STRING PHONE STRING SEMICOLON'''
    p[0] = {
        'kind': 'REGISTER_PATIENT',
        'line': p.lineno(1),
        'name': p[3],
        'age': p[5],
        'gender': p[7],
        'phone': p[9],
    }


def p_statement_book(p):
    '''statement : BOOK APPOINTMENT PATIENT STRING DOCTOR STRING DATE STRING TIME STRING SEMICOLON'''
    p[0] = {
        'kind': 'BOOK_APPOINTMENT',
        'line': p.lineno(1),
        'patientName': p[4],
        'doctorName': p[6],
        'date': p[8],
        'time': p[10],
    }


def p_error(p):
    if p:
        syntax_errors.append({
            'stage': 'Syntax Analysis',
            'errorType': 'SyntaxError',
            'line': p.lineno,
            'column': p.lexpos + 1,
            'message': f"Unexpected token '{p.value}' ({p.type}) on line {p.lineno}.",
        })
    else:
        syntax_errors.append({
            'stage': 'Syntax Analysis',
            'errorType': 'UnexpectedEOFError',
            'line': 1,
            'column': 1,
            'message': 'Unexpected end of input (check for missing semicolon or incomplete instruction).',
        })


parser = yacc.yacc(write_tables=False, debug=False)


def parse_source(source: str):
    syntax_errors.clear()
    lexer = build_lexer()
    ast = parser.parse(source, lexer=lexer) or []
    return ast, list(syntax_errors)
