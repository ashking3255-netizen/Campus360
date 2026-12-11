import React, { useCallback, useEffect, useState } from "react";
import { request } from "./api.js";

const initialStudentForm = { name: "", email: "", department: "" };

function today() {
    const date = new Date();
    date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
    return date.toISOString().slice(0, 10);
}

function App() {
    const [students, setStudents] = useState([]);
    const [attendance, setAttendance] = useState([]);
    const [exams, setExams] = useState([]);
    const [analytics, setAnalytics] = useState(null);
    const [studentForm, setStudentForm] = useState(initialStudentForm);
    const [attendanceForm, setAttendanceForm] = useState({
        student_id: "",
        attendance_date: today(),
        status: "Present"
    });
    const [examForm, setExamForm] = useState({
        student_id: "",
        exam_name: "",
        subject: "",
        score: "",
        max_score: "100",
        exam_date: today()
    });
    const [editingStudent, setEditingStudent] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");

    const refreshDashboard = useCallback(async () => {
        const [studentRows, attendanceRows, examRows, summary] = await Promise.all([
            request("/api/students"),
            request("/api/attendance"),
            request("/api/exams"),
            request("/analytics/summary")
        ]);
        setStudents(studentRows);
        setAttendance(attendanceRows);
        setExams(examRows);
        setAnalytics(summary);
    }, []);

    useEffect(() => {
        refreshDashboard()
            .catch((loadError) => setError(loadError.message))
            .finally(() => setLoading(false));
    }, [refreshDashboard]);

    useEffect(() => {
        const sections = document.querySelectorAll("main section");

        if (!("IntersectionObserver" in window)) {
            sections.forEach((section) => section.classList.add("is-visible"));
            return undefined;
        }

        const sectionObserver = new IntersectionObserver(
            (entries, observer) => {
                entries.forEach((entry) => {
                    if (entry.isIntersecting) {
                        entry.target.classList.add("is-visible");
                        observer.unobserve(entry.target);
                    }
                });
            },
            { threshold: 0.12 }
        );

        sections.forEach((section) => sectionObserver.observe(section));
        return () => sectionObserver.disconnect();
    }, []);

    const [showBackToTop, setShowBackToTop] = useState(false);

    useEffect(() => {
        const updateBackToTop = () => setShowBackToTop(window.scrollY > 300);
        window.addEventListener("scroll", updateBackToTop, { passive: true });
        updateBackToTop();
        return () => window.removeEventListener("scroll", updateBackToTop);
    }, []);

    async function performMutation(action, successMessage) {
        setError("");
        setNotice("");

        try {
            await action();
            await refreshDashboard();
            setNotice(successMessage);
            return true;
        } catch (mutationError) {
            setError(mutationError.message);
            return false;
        }
    }

    async function saveStudent(event) {
        event.preventDefault();
        const isEditing = editingStudent !== null;

        const saved = await performMutation(
            () => request(
                isEditing ? `/api/students/${editingStudent}` : "/api/students",
                {
                    method: isEditing ? "PUT" : "POST",
                    body: studentForm
                }
            ),
            isEditing ? "Student updated." : "Student added."
        );
        if (saved) {
            setStudentForm(initialStudentForm);
            setEditingStudent(null);
        }
    }

    function editStudent(student) {
        setEditingStudent(student.id);
        setStudentForm({
            name: student.name,
            email: student.email,
            department: student.department
        });
        setError("");
        setNotice("");
    }

    async function deleteStudent(student) {
        if (!window.confirm(`Delete ${student.name}? Their attendance and exam records will also be deleted.`)) {
            return;
        }

        const deleted = await performMutation(
            () => request(`/api/students/${student.id}`, { method: "DELETE" }),
            "Student and related records deleted."
        );

        if (deleted && editingStudent === student.id) {
            setEditingStudent(null);
            setStudentForm(initialStudentForm);
        }
    }

    async function saveAttendance(event) {
        event.preventDefault();
        await performMutation(
            () => request("/api/attendance", {
                method: "POST",
                body: {
                    ...attendanceForm,
                    student_id: Number(attendanceForm.student_id)
                }
            }),
            "Attendance recorded."
        );
    }

    async function saveExam(event) {
        event.preventDefault();
        await performMutation(
            () => request("/api/exams", {
                method: "POST",
                body: {
                    ...examForm,
                    student_id: Number(examForm.student_id),
                    score: Number(examForm.score),
                    max_score: Number(examForm.max_score)
                }
            }),
            "Exam result recorded."
        );
    }

    const hasStudents = students.length > 0;

    return (
        <>
            <main className="container">
                <header className="hero">
                    <p className="eyebrow">Campus360</p>
                    <h1>Student Management</h1>
                    <p>Manage student records, attendance, and exam results in one place.</p>
                </header>

                <section aria-labelledby="overview-heading">
                    <div className="section-heading">
                        <div>
                            <p className="eyebrow">Overview</p>
                            <h2 id="overview-heading">Campus at a glance</h2>
                        </div>
                        <button
                            className="button button-secondary"
                            type="button"
                            onClick={() => {
                                setError("");
                                refreshDashboard().catch((loadError) => setError(loadError.message));
                            }}
                        >
                            Refresh data
                        </button>
                    </div>

                    {loading ? (
                        <p role="status">Connecting to the Campus360 backend…</p>
                    ) : (
                        <div className="metrics-grid">
                            <article className="metric-card">
                                <span className="metric-label">Students</span>
                                <strong>{analytics?.student_count ?? students.length}</strong>
                            </article>
                            <article className="metric-card">
                                <span className="metric-label">Attendance rate</span>
                                <strong>{analytics?.attendance_rate ?? 0}%</strong>
                            </article>
                            <article className="metric-card">
                                <span className="metric-label">Exam records</span>
                                <strong>{analytics?.exam_records ?? exams.length}</strong>
                            </article>
                            <article className="metric-card">
                                <span className="metric-label">Average score</span>
                                <strong>{analytics?.average_score ?? 0}%</strong>
                            </article>
                        </div>
                    )}
                </section>

                {(error || notice) && (
                    <div
                        className={`feedback ${error ? "feedback-error" : "feedback-success"}`}
                        role={error ? "alert" : "status"}
                    >
                        {error || notice}
                    </div>
                )}

                <section aria-labelledby="students-heading">
                    <div className="section-heading">
                        <div>
                            <p className="eyebrow">Directory</p>
                            <h2 id="students-heading">Students</h2>
                        </div>
                    </div>
                    <form className="form-grid" onSubmit={saveStudent}>
                        <label>
                            Full name
                            <input
                                autoComplete="name"
                                maxLength="120"
                                required
                                value={studentForm.name}
                                onChange={(event) => setStudentForm({ ...studentForm, name: event.target.value })}
                            />
                        </label>
                        <label>
                            Email
                            <input
                                autoComplete="email"
                                maxLength="120"
                                required
                                type="email"
                                value={studentForm.email}
                                onChange={(event) => setStudentForm({ ...studentForm, email: event.target.value })}
                            />
                        </label>
                        <label>
                            Department
                            <input
                                maxLength="120"
                                required
                                value={studentForm.department}
                                onChange={(event) => setStudentForm({ ...studentForm, department: event.target.value })}
                            />
                        </label>
                        <div className="form-actions">
                            <button className="button" type="submit">
                                {editingStudent === null ? "Add student" : "Save changes"}
                            </button>
                            {editingStudent !== null && (
                                <button
                                    className="button button-secondary"
                                    type="button"
                                    onClick={() => {
                                        setEditingStudent(null);
                                        setStudentForm(initialStudentForm);
                                    }}
                                >
                                    Cancel
                                </button>
                            )}
                        </div>
                    </form>

                    <div className="table-wrap">
                        <table>
                            <thead>
                                <tr>
                                    <th>Name</th>
                                    <th>Email</th>
                                    <th>Department</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {students.map((student) => (
                                    <tr key={student.id}>
                                        <td>{student.name}</td>
                                        <td>{student.email}</td>
                                        <td>{student.department}</td>
                                        <td className="row-actions">
                                            <button className="text-button" type="button" onClick={() => editStudent(student)}>
                                                Edit
                                            </button>
                                            <button
                                                className="text-button text-button-danger"
                                                type="button"
                                                onClick={() => deleteStudent(student)}
                                            >
                                                Delete
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                                {!students.length && (
                                    <tr>
                                        <td className="empty-state" colSpan="4">No students yet. Add the first student above.</td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </section>

                <div className="two-column">
                    <section aria-labelledby="attendance-heading">
                        <p className="eyebrow">Daily records</p>
                        <h2 id="attendance-heading">Attendance</h2>
                        <form className="stacked-form" onSubmit={saveAttendance}>
                            <label>
                                Student
                                <select
                                    required
                                    value={attendanceForm.student_id}
                                    onChange={(event) => setAttendanceForm({ ...attendanceForm, student_id: event.target.value })}
                                >
                                    <option value="">Select a student</option>
                                    {students.map((student) => (
                                        <option key={student.id} value={student.id}>{student.name}</option>
                                    ))}
                                </select>
                            </label>
                            <label>
                                Date
                                <input
                                    required
                                    type="date"
                                    value={attendanceForm.attendance_date}
                                    onChange={(event) => setAttendanceForm({ ...attendanceForm, attendance_date: event.target.value })}
                                />
                            </label>
                            <label>
                                Status
                                <select
                                    value={attendanceForm.status}
                                    onChange={(event) => setAttendanceForm({ ...attendanceForm, status: event.target.value })}
                                >
                                    <option>Present</option>
                                    <option>Absent</option>
                                    <option>Late</option>
                                </select>
                            </label>
                            <button className="button" disabled={!hasStudents} type="submit">Record attendance</button>
                        </form>
                        <div className="record-list">
                            {attendance.slice(0, 6).map((record) => (
                                <div className="record-row" key={record.id}>
                                    <span><strong>{record.student_name}</strong><small>{record.attendance_date}</small></span>
                                    <span className={`status-pill status-${record.status.toLowerCase()}`}>{record.status}</span>
                                </div>
                            ))}
                            {!attendance.length && <p className="muted">Attendance records will appear here.</p>}
                        </div>
                    </section>

                    <section aria-labelledby="exams-heading">
                        <p className="eyebrow">Academic records</p>
                        <h2 id="exams-heading">Exams and results</h2>
                        <form className="stacked-form" onSubmit={saveExam}>
                            <label>
                                Student
                                <select
                                    required
                                    value={examForm.student_id}
                                    onChange={(event) => setExamForm({ ...examForm, student_id: event.target.value })}
                                >
                                    <option value="">Select a student</option>
                                    {students.map((student) => (
                                        <option key={student.id} value={student.id}>{student.name}</option>
                                    ))}
                                </select>
                            </label>
                            <label>
                                Exam name
                                <input
                                    maxLength="120"
                                    required
                                    value={examForm.exam_name}
                                    onChange={(event) => setExamForm({ ...examForm, exam_name: event.target.value })}
                                />
                            </label>
                            <label>
                                Subject
                                <input
                                    maxLength="120"
                                    required
                                    value={examForm.subject}
                                    onChange={(event) => setExamForm({ ...examForm, subject: event.target.value })}
                                />
                            </label>
                            <div className="form-grid form-grid-two">
                                <label>
                                    Score
                                    <input
                                        min="0"
                                        required
                                        step="any"
                                        type="number"
                                        value={examForm.score}
                                        onChange={(event) => setExamForm({ ...examForm, score: event.target.value })}
                                    />
                                </label>
                                <label>
                                    Out of
                                    <input
                                        min="0.01"
                                        required
                                        step="any"
                                        type="number"
                                        value={examForm.max_score}
                                        onChange={(event) => setExamForm({ ...examForm, max_score: event.target.value })}
                                    />
                                </label>
                            </div>
                            <label>
                                Exam date
                                <input
                                    required
                                    type="date"
                                    value={examForm.exam_date}
                                    onChange={(event) => setExamForm({ ...examForm, exam_date: event.target.value })}
                                />
                            </label>
                            <button className="button" disabled={!hasStudents} type="submit">Save exam result</button>
                        </form>
                        <div className="record-list">
                            {exams.slice(0, 6).map((exam) => (
                                <div className="record-row" key={exam.id}>
                                    <span>
                                        <strong>{exam.student_name} · {exam.subject}</strong>
                                        <small>{exam.exam_name} · {exam.exam_date}</small>
                                    </span>
                                    <span className="score-pill">{exam.score}/{exam.max_score}</span>
                                </div>
                            ))}
                            {!exams.length && <p className="muted">Exam results will appear here.</p>}
                        </div>
                    </section>
                </div>

                <section className="developer">
                    <p className="eyebrow">About</p>
                    <h2>Campus360</h2>
                    <p>Student information, attendance, examination results, and academic records.</p>
                </section>
            </main>

            <footer>
                <p>Copyright 2026 Campus360. All rights reserved.</p>
            </footer>

            <button
                type="button"
                className={`back-to-top${showBackToTop ? " is-visible" : ""}`}
                aria-label="Back to top"
                onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            >
                ↑
            </button>
        </>
    );
}

export default App;
