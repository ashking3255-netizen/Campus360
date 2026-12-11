# Campus360 backend

The React development server proxies API requests to two local services:

- PHP handles student, attendance, and exam records on `127.0.0.1:8000`.
- Python calculates dashboard analytics on `127.0.0.1:8001`.
- Both services initialize and use `backend/data/campus360.sqlite`.

## Requirements

- PHP 8.1+ with PDO SQLite enabled
- Python 3.9+
- Node.js and npm

## Run locally

Open three terminals in the `Campus360` directory:

1. Start the PHP API:

   ```powershell
   php -S 127.0.0.1:8000 -t . backend/php/router.php
   ```

2. Start the Python analytics service:

   ```powershell
   python backend/python/analytics.py
   ```

3. Start the React app:

   ```powershell
   npm run dev
   ```

Open the Vite URL shown in the third terminal. The SQLite database and tables are created automatically when either backend service first starts handling a request.

## API endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| GET, POST | `/api/students` | List or create students |
| PUT, DELETE | `/api/students/{id}` | Update or remove a student |
| GET, POST | `/api/attendance` | List or record attendance |
| GET, POST | `/api/exams` | List or record exam results |
| GET | `/analytics/summary` | Student, attendance, and exam summary |

This setup is intended for local development. Add authentication and deployment-specific access controls before exposing student data on a network.
