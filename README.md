# Event Ticket Booking System
REST API (Node, Express, SQLite, JWT). Business rules live in `backend/src/service.js`.

## Run
    cd backend && npm install
    JWT_SECRET=change-me ADMIN_EMAIL=admin@x.com ADMIN_PASSWORD=password123 npm start
Tests (Node 22.13+): `npm test`. Report: `test-report.txt` (backend service layer and frontend rules).

## Frontend
    cd frontend && npm install && npm run dev
Start the backend first. Tests: `npm test`.

## Still to do
HTTP tests, running the UI end to end, screenshots, deployment.

## My AI Usage
- Tool: Claude.
- How: Claude wrote the tests, service layer, Express routes, React frontend and this README from the assessment PDF.
- Reflection: (write your own after reviewing and extending the code)
