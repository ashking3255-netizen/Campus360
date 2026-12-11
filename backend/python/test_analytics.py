import sqlite3
import unittest
from pathlib import Path

from analytics import build_summary


class AnalyticsSummaryTests(unittest.TestCase):
    def setUp(self):
        self.connection = sqlite3.connect(":memory:")
        schema_path = Path(__file__).resolve().parents[1] / "schema.sql"
        self.connection.executescript(schema_path.read_text(encoding="utf-8"))
        self.connection.row_factory = sqlite3.Row

    def tearDown(self):
        self.connection.close()

    def test_empty_database_returns_zero_metrics(self):
        self.assertEqual(
            build_summary(self.connection),
            {
                "student_count": 0,
                "attendance_records": 0,
                "attendance_rate": 0,
                "exam_records": 0,
                "average_score": 0,
            },
        )

    def test_summary_calculates_attendance_and_weighted_exam_score(self):
        self.connection.executemany(
            "INSERT INTO students (name, email, department) VALUES (?, ?, ?)",
            [
                ("Ari", "ari@example.com", "Science"),
                ("Sam", "sam@example.com", "Arts"),
            ],
        )
        self.connection.executemany(
            "INSERT INTO attendance (student_id, attendance_date, status) VALUES (?, ?, ?)",
            [
                (1, "2026-01-01", "Present"),
                (2, "2026-01-01", "Absent"),
            ],
        )
        self.connection.executemany(
            """
            INSERT INTO exams (student_id, exam_name, subject, score, max_score, exam_date)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            [
                (1, "Midterm", "Math", 50, 100, "2026-01-01"),
                (2, "Midterm", "Math", 18, 20, "2026-01-01"),
            ],
        )

        self.assertEqual(
            build_summary(self.connection),
            {
                "student_count": 2,
                "attendance_records": 2,
                "attendance_rate": 50.0,
                "exam_records": 2,
                "average_score": 56.7,
            },
        )
