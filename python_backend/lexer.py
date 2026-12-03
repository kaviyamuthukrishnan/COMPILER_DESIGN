import ply.lex as lex

reserved = {
    'REGISTER': 'REGISTER',
    'PATIENT': 'PATIENT',
    'AGE': 'AGE',
    'GENDER': 'GENDER',
    'PHONE': 'PHONE',
    'BOOK': 'BOOK',
    'APPOINTMENT': 'APPOINTMENT',
    'DOCTOR': 'DOCTOR',
    'DATE': 'DATE',
    'TIME': 'TIME',
}

tokens = [
    'STRING',
    'NUMBER',
    'SEMICOLON',
    'UNKNOWN_KEYWORD',
] + list(reserved.values())

t_ignore = ' \t\r'


def t_COMMENT(t):
    r'\#[^\n]*'
    pass


def t_newline(t):
    r'\n+'
    t.lexer.lineno += len(t.value)


def t_SEMICOLON(t):
    r';'
    return t


def t_STRING(t):
    r'"([^"\\]|\\.)*"'
    t.value = t.value[1:-1].replace('\\"', '"')
    return t


def t_NUMBER(t):
    r'-?\d+'
    t.value = int(t.value)
    return t


def t_ID(t):
    r'[A-Za-z_][A-Za-z0-9_]*'
    if t.value in reserved:
        t.type = reserved[t.value]
    else:
        t.type = 'UNKNOWN_KEYWORD'
        t.lexer.lex_errors.append({
            'stage': 'Lexical Analysis',
            'errorType': 'UnknownKeywordError',
            'line': t.lineno,
            'column': t.lexpos,
            'message': f"Unknown keyword or unquoted identifier '{t.value}' on line {t.lineno}.",
        })
    return t


def t_error(t):
    t.lexer.lex_errors.append({
        'stage': 'Lexical Analysis',
        'errorType': 'InvalidCharacterError',
        'line': t.lineno,
        'column': t.lexpos,
        'message': f"Illegal character '{t.value[0]}' on line {t.lineno}.",
    })
    t.lexer.skip(1)


def build_lexer():
    lexer = lex.lex()
    lexer.lex_errors = []
    return lexer


def tokenize_source(source: str):
    lexer = build_lexer()
    lexer.input(source)
    token_list = []
    idx = 1
    while True:
        tok = lexer.token()
        if not tok:
            break
        tok_type = 'KEYWORD' if tok.type in reserved.values() else ('SYMBOL' if tok.type == 'SEMICOLON' else tok.type)
        token_list.append({
            'tokenNumber': idx,
            'value': str(tok.value),
            'type': tok_type,
            'line': tok.lineno,
            'column': tok.lexpos + 1,
        })
        idx += 1
    return token_list, lexer.lex_errors
