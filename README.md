# Event Ticket Booking System
REST API (Node, Express, SQLite, JWT). Business rules live in `backend/src/service.js`.

## Run
    cd backend && npm install
    JWT_SECRET=change-me ADMIN_EMAIL=admin@x.com ADMIN_PASSWORD=password123 npm start
Tests (Node 22.13+): `npm test`. Report: `test-report.txt` (service layer only).

## Still to do
HTTP tests, React + Tailwind frontend, screenshots.

## My AI Usage
- Tool: Claude.
- How: Claude wrote the tests, service layer, Express routes and this README from the assessment PDF.
- Reflection: (write your own after reviewing and extending the code)
