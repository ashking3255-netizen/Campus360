import json
import os
import sqlite3
from contextlib import closing
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse


BACKEND_DIR = Path(__file__).resolve().parents[1]
DATABASE_PATH = Path(
    os.environ.get("CAMPUS360_DB", BACKEND_DIR / "data" / "campus360.sqlite")
)


def connect_database():
    DATABASE_PATH.parent.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(DATABASE_PATH, timeout=10)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")
    schema = (BACKEND_DIR / "schema.sql").read_text(encoding="utf-8")
    connection.executescript(schema)
    return connection


def build_summary(connection):
    students = connection.execute("SELECT COUNT(*) FROM students").fetchone()[0]
    attendance = connection.execute(
        """
        SELECT COUNT(*) AS record_count,
               COALESCE(SUM(CASE WHEN status IN ('Present', 'Late') THEN 1 ELSE 0 END), 0)
                   AS attended_count
        FROM attendance
        """
    ).fetchone()
    exams = connection.execute(
        """
        SELECT COUNT(*) AS exam_count,
               COALESCE(SUM(score), 0) AS total_score,
               COALESCE(SUM(max_score), 0) AS total_max_score
        FROM exams
        """
    ).fetchone()

    attendance_rate = (
        round(attendance["attended_count"] * 100 / attendance["record_count"], 1)
        if attendance["record_count"]
        else 0
    )
    average_score = (
        round(exams["total_score"] * 100 / exams["total_max_score"], 1)
        if exams["total_max_score"]
        else 0
    )

    return {
        "student_count": students,
        "attendance_records": attendance["record_count"],
        "attendance_rate": attendance_rate,
        "exam_records": exams["exam_count"],
        "average_score": average_score,
    }


class AnalyticsHandler(BaseHTTPRequestHandler):
    def send_json(self, payload, status=200):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if urlparse(self.path).path == "/health":
            self.send_json({"status": "ok"})
            return

        if urlparse(self.path).path != "/analytics/summary":
            self.send_json({"error": "Endpoint not found."}, 404)
            return

        try:
            with closing(connect_database()) as connection:
                self.send_json(build_summary(connection))
        except sqlite3.Error:
            self.log_error("Unable to read analytics from the shared SQLite database.")
            self.send_json({"error": "Unable to calculate analytics."}, 500)

    def log_message(self, format_string, *args):
        print("%s - %s" % (self.address_string(), format_string % args))


def main():
    host = os.environ.get("CAMPUS360_ANALYTICS_HOST", "127.0.0.1")
    port = int(os.environ.get("CAMPUS360_ANALYTICS_PORT", "8001"))
    with closing(connect_database()):
        pass

    server = ThreadingHTTPServer((host, port), AnalyticsHandler)
    print(f"Campus360 analytics listening on http://{host}:{port}")

    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopping Campus360 analytics.")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
