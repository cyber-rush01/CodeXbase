import unittest
from types import SimpleNamespace
from apps.curriculum.grader import evaluate_question, extract_first_solution_line


class GraderTests(unittest.TestCase):
    def test_python_fill_in_accepts_expression_and_full_def(self):
        q = SimpleNamespace(
            language='python',
            question_type='fill_in',
            canonical_answer='def calibrate_signal(raw_signal: str) -> int:\n    return int(raw_signal) * 8',
            accepted_variants=['return int(raw_signal) * 8'],
        )
        self.assertTrue(evaluate_question(q, 'int(raw_signal)*8'))
        self.assertTrue(evaluate_question(q, 'def calibrate_signal(raw_signal: str) -> int:\n    return int(raw_signal) * 8'))
        self.assertFalse(evaluate_question(q, 'int(raw_signal) * 2'))

    def test_sql_normalizes_case_and_trailing_semicolon(self):
        q = SimpleNamespace(
            language='sql',
            question_type='fill_in',
            canonical_answer='SELECT name FROM users WHERE active = 1;',
            accepted_variants=[],
        )
        self.assertTrue(evaluate_question(q, 'select name from users where active=1'))

    def test_extract_first_solution_line_skips_comments(self):
        sol = '# helper comment\ndef solve(x):\n    return x + 1'
        self.assertEqual(extract_first_solution_line(sol), 'def solve(x):\n    return x + 1')


if __name__ == '__main__':
    unittest.main()
