import re


def normalize_code(submission: str) -> str:
    if not submission:
        return ''
    unified = submission.replace('\r\n', '\n').replace('"', "'").strip()
    lines = [line.rstrip() for line in unified.split('\n')]
    while lines and lines[0] == '':
        lines.pop(0)
    while lines and lines[-1] == '':
        lines.pop()
    return '\n'.join(lines)


def normalize_loose_python(submission: str) -> str:
    base = normalize_code(submission)
    normalized_lines = []
    for line in base.split('\n'):
        indent_match = re.match(r'^(\s*)', line)
        indent = indent_match.group(1) if indent_match else ''
        body = line[len(indent):]
        body = re.sub(r'\s*,\s*', ',', body)
        body = re.sub(r'\s*:\s*', ':', body)
        body = re.sub(r'\s*([=<>!+\-*/%&|^]+)\s*', r'\1', body)
        body = re.sub(r'\s+', ' ', body).strip()
        if body:
            normalized_lines.append(f'{indent}{body}')
    return '\n'.join(normalized_lines)


def normalize_sql(submission: str) -> str:
    text = normalize_code(submission)
    text = re.sub(r';\s*$', '', text)
    text = re.sub(r'\s+', ' ', text)
    text = re.sub(r'\s*,\s*', ',', text)
    text = re.sub(r'\s*\(\s*', '(', text)
    text = re.sub(r'\s*\)\s*', ')', text)
    text = re.sub(r'\s*([=<>!+\-*/]+)\s*', r'\1', text)
    return text.lower().strip()


def normalize_html_css(submission: str) -> str:
    text = normalize_code(submission)
    text = text.replace('/>', '>')
    text = re.sub(r'>\s+<', '><', text)
    text = re.sub(r'\s+', ' ', text)
    text = re.sub(r'\s*\{\s*', '{', text)
    text = re.sub(r'\s*\}\s*', '}', text)
    text = re.sub(r'\s*:\s*', ':', text)
    text = re.sub(r'\s*;\s*', ';', text)
    text = text.replace(';}', '}')
    text = re.sub(r'\s*,\s*', ',', text)
    return text.lower().strip()


def normalize_javascript(submission: str) -> str:
    text = normalize_code(submission).replace('`', "'")
    text = re.sub(r';\s*$', '', text, flags=re.MULTILINE)
    text = re.sub(r'\s+', ' ', text)
    text = re.sub(r'\s*\{\s*', '{', text)
    text = re.sub(r'\s*\}\s*', '}', text)
    text = re.sub(r'\s*\(\s*', '(', text)
    text = re.sub(r'\s*\)\s*', ')', text)
    text = re.sub(r'\s*,\s*', ',', text)
    text = re.sub(r'\s*:\s*', ':', text)
    text = re.sub(r'\s*(=>|[=<>!+\-*/%&|^]+)\s*', r'\1', text)
    text = text.replace(';}', '}')
    return text.strip()


def normalize_for_language(submission: str, language: str) -> str:
    if language == 'sql':
        return normalize_sql(submission)
    if language == 'html_css':
        return normalize_html_css(submission)
    if language == 'javascript':
        return normalize_javascript(submission)
    return normalize_loose_python(submission)


def evaluate_question(question, user_submission: str) -> bool:
    clean_user = normalize_code(user_submission)
    if not clean_user:
        return False

    lang = getattr(question, 'language', 'python') or 'python'
    variants = list(getattr(question, 'accepted_variants', []) or [])
    candidates = [question.canonical_answer, *variants]

    for candidate in candidates:
        if clean_user == normalize_code(candidate):
            return True
        if normalize_for_language(clean_user, lang) == normalize_for_language(candidate, lang):
            return True

    if getattr(question, 'question_type', '') == 'fill_in' and lang in ('python', 'javascript'):
        for candidate in candidates:
            match = re.search(r'return\s+(.+)$', candidate, flags=re.MULTILINE)
            if match:
                expr_only = match.group(1).strip()
                with_return = f'return {expr_only}'
                if (
                    normalize_for_language(clean_user, lang) == normalize_for_language(expr_only, lang)
                    or normalize_for_language(clean_user, lang) == normalize_for_language(with_return, lang)
                ):
                    return True

    return False


def extract_first_solution_line(full_solution: str) -> str:
    lines = [
        line.rstrip()
        for line in full_solution.split('\n')
        if line.strip() and not line.strip().startswith('#') and not line.strip().startswith('--')
    ]
    if not lines:
        return ''
    if len(lines) >= 2 and (lines[0].startswith('def ') or lines[0].startswith('function ')):
        return f'{lines[0]}\n{lines[1]}'
    return lines[0]
