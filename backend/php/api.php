<?php
declare(strict_types=1);

final class ApiException extends RuntimeException
{
    public function __construct(string $message, public readonly int $status)
    {
        parent::__construct($message);
    }
}

function sendJson(array $payload, int $status = 200): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($payload, JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES);
    exit;
}

function database(): PDO
{
    $backendDirectory = dirname(__DIR__);
    $databasePath = getenv('CAMPUS360_DB') ?: $backendDirectory . '/data/campus360.sqlite';
    $databaseDirectory = dirname($databasePath);

    if (!is_dir($databaseDirectory) && !mkdir($databaseDirectory, 0775, true) && !is_dir($databaseDirectory)) {
        throw new RuntimeException('Unable to create the database directory.');
    }

    $pdo = new PDO('sqlite:' . $databasePath, null, null, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);
    $pdo->exec('PRAGMA foreign_keys = ON');
    $schema = file_get_contents($backendDirectory . '/schema.sql');

    if ($schema === false) {
        throw new RuntimeException('Unable to read the database schema.');
    }

    $pdo->exec($schema);
    return $pdo;
}

function requestBody(): array
{
    try {
        $decoded = json_decode((string) file_get_contents('php://input'), false, 512, JSON_THROW_ON_ERROR);
    } catch (JsonException) {
        throw new ApiException('Request body must be valid JSON.', 400);
    }

    if (!$decoded instanceof stdClass) {
        throw new ApiException('Request body must be a JSON object.', 400);
    }

    return get_object_vars($decoded);
}

function requiredText(array $data, string $key, int $maximumLength = 120): string
{
    $value = $data[$key] ?? null;

    if (!is_string($value)) {
        throw new ApiException("$key must be a string.", 422);
    }

    $value = trim($value);
    if ($value === '' || strlen($value) > $maximumLength) {
        throw new ApiException("$key is required and must be at most $maximumLength characters.", 422);
    }

    return $value;
}

function requiredPositiveInteger(array $data, string $key): int
{
    $value = filter_var($data[$key] ?? null, FILTER_VALIDATE_INT);

    if ($value === false || $value < 1) {
        throw new ApiException("$key must be a positive integer.", 422);
    }

    return $value;
}

function requiredNumber(array $data, string $key, bool $allowZero = true): float
{
    $value = $data[$key] ?? null;

    if (!is_int($value) && !is_float($value) && !(is_string($value) && is_numeric($value))) {
        throw new ApiException("$key must be a number.", 422);
    }

    $number = (float) $value;
    if (!is_finite($number) || ($allowZero ? $number < 0 : $number <= 0)) {
        throw new ApiException("$key is outside the allowed range.", 422);
    }

    return $number;
}

function requiredDate(array $data, string $key): string
{
    $value = requiredText($data, $key, 10);
    $date = DateTimeImmutable::createFromFormat('!Y-m-d', $value);

    if ($date === false || $date->format('Y-m-d') !== $value) {
        throw new ApiException("$key must use the YYYY-MM-DD format.", 422);
    }

    return $value;
}

function studentIdFromPath(string $path): ?int
{
    if (!preg_match('#^/api/students/([1-9][0-9]*)$#', $path, $matches)) {
        return null;
    }

    return (int) $matches[1];
}

function handleRequest(): never
{
    $path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);
    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
    $pdo = database();

    if ($path === '/api/students') {
        handleStudents($pdo, $method);
    }

    if ($path === '/api/attendance') {
        handleAttendance($pdo, $method);
    }

    if ($path === '/api/exams') {
        handleExams($pdo, $method);
    }

    $studentId = studentIdFromPath((string) $path);
    if ($studentId !== null) {
        handleStudent($pdo, $method, $studentId);
    }

    throw new ApiException('Endpoint not found.', 404);
}

function handleStudents(PDO $pdo, string $method): never
{
    if ($method === 'GET') {
        $students = $pdo->query('SELECT id, name, email, department, created_at FROM students ORDER BY name, id')
            ->fetchAll();
        sendJson($students);
    }

    if ($method === 'POST') {
        $data = requestBody();
        $name = requiredText($data, 'name');
        $email = strtolower(requiredText($data, 'email'));
        $department = requiredText($data, 'department');

        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            throw new ApiException('email must be a valid email address.', 422);
        }

        $statement = $pdo->prepare('INSERT INTO students (name, email, department) VALUES (:name, :email, :department)');
        $statement->execute(['name' => $name, 'email' => $email, 'department' => $department]);
        $student = $pdo->query('SELECT id, name, email, department, created_at FROM students WHERE id = ' . (int) $pdo->lastInsertId())
            ->fetch();
        sendJson($student, 201);
    }

    throw new ApiException('Method not allowed.', 405);
}

function handleStudent(PDO $pdo, string $method, int $studentId): never
{
    if ($method === 'PUT') {
        $data = requestBody();
        $name = requiredText($data, 'name');
        $email = strtolower(requiredText($data, 'email'));
        $department = requiredText($data, 'department');

        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            throw new ApiException('email must be a valid email address.', 422);
        }

        $statement = $pdo->prepare(
            'UPDATE students SET name = :name, email = :email, department = :department WHERE id = :id'
        );
        $statement->execute([
            'name' => $name,
            'email' => $email,
            'department' => $department,
            'id' => $studentId,
        ]);

        if ($statement->rowCount() === 0 && !studentExists($pdo, $studentId)) {
            throw new ApiException('Student not found.', 404);
        }

        $student = $pdo->prepare('SELECT id, name, email, department, created_at FROM students WHERE id = :id');
        $student->execute(['id' => $studentId]);
        sendJson($student->fetch());
    }

    if ($method === 'DELETE') {
        $statement = $pdo->prepare('DELETE FROM students WHERE id = :id');
        $statement->execute(['id' => $studentId]);

        if ($statement->rowCount() === 0) {
            throw new ApiException('Student not found.', 404);
        }

        sendJson(['deleted' => true]);
    }

    throw new ApiException('Method not allowed.', 405);
}

function studentExists(PDO $pdo, int $studentId): bool
{
    $statement = $pdo->prepare('SELECT 1 FROM students WHERE id = :id');
    $statement->execute(['id' => $studentId]);
    return $statement->fetchColumn() !== false;
}

function handleAttendance(PDO $pdo, string $method): never
{
    if ($method === 'GET') {
        $records = $pdo->query(
            'SELECT attendance.id, attendance.student_id, students.name AS student_name,
                    attendance.attendance_date, attendance.status
             FROM attendance
             JOIN students ON students.id = attendance.student_id
             ORDER BY attendance.attendance_date DESC, attendance.id DESC'
        )->fetchAll();
        sendJson($records);
    }

    if ($method === 'POST') {
        $data = requestBody();
        $studentId = requiredPositiveInteger($data, 'student_id');
        $date = requiredDate($data, 'attendance_date');
        $status = requiredText($data, 'status', 10);

        if (!in_array($status, ['Present', 'Absent', 'Late'], true)) {
            throw new ApiException('status must be Present, Absent, or Late.', 422);
        }

        $statement = $pdo->prepare(
            'INSERT INTO attendance (student_id, attendance_date, status)
             VALUES (:student_id, :attendance_date, :status)'
        );
        $statement->execute([
            'student_id' => $studentId,
            'attendance_date' => $date,
            'status' => $status,
        ]);
        sendJson(['id' => (int) $pdo->lastInsertId()], 201);
    }

    throw new ApiException('Method not allowed.', 405);
}

function handleExams(PDO $pdo, string $method): never
{
    if ($method === 'GET') {
        $records = $pdo->query(
            'SELECT exams.id, exams.student_id, students.name AS student_name,
                    exams.exam_name, exams.subject, exams.score, exams.max_score, exams.exam_date
             FROM exams
             JOIN students ON students.id = exams.student_id
             ORDER BY exams.exam_date DESC, exams.id DESC'
        )->fetchAll();
        sendJson($records);
    }

    if ($method === 'POST') {
        $data = requestBody();
        $studentId = requiredPositiveInteger($data, 'student_id');
        $examName = requiredText($data, 'exam_name');
        $subject = requiredText($data, 'subject');
        $score = requiredNumber($data, 'score');
        $maxScore = requiredNumber($data, 'max_score', false);
        $date = requiredDate($data, 'exam_date');

        if ($score > $maxScore) {
            throw new ApiException('score cannot exceed max_score.', 422);
        }

        $statement = $pdo->prepare(
            'INSERT INTO exams (student_id, exam_name, subject, score, max_score, exam_date)
             VALUES (:student_id, :exam_name, :subject, :score, :max_score, :exam_date)'
        );
        $statement->execute([
            'student_id' => $studentId,
            'exam_name' => $examName,
            'subject' => $subject,
            'score' => $score,
            'max_score' => $maxScore,
            'exam_date' => $date,
        ]);
        sendJson(['id' => (int) $pdo->lastInsertId()], 201);
    }

    throw new ApiException('Method not allowed.', 405);
}
