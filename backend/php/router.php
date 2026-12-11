<?php
declare(strict_types=1);

require_once __DIR__ . '/api.php';

try {
    handleRequest();
} catch (ApiException $error) {
    sendJson(['error' => $error->getMessage()], $error->status);
} catch (PDOException $error) {
    error_log($error->getMessage());

    if ($error->getCode() === '23000' && str_contains($error->getMessage(), 'UNIQUE constraint failed')) {
        sendJson(['error' => 'A record with the same unique value already exists.'], 409);
    }

    if ($error->getCode() === '23000' && str_contains($error->getMessage(), 'FOREIGN KEY constraint failed')) {
        sendJson(['error' => 'The selected student does not exist.'], 422);
    }

    sendJson(['error' => 'The database request failed. Check that PHP has the PDO SQLite extension enabled.'], 500);
} catch (Throwable $error) {
    error_log($error->getMessage());
    sendJson(['error' => 'An unexpected server error occurred.'], 500);
}
