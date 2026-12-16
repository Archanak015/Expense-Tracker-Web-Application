# Testing Strategy & Verification

## Test Pyramid

| Layer | Tools | Location | Coverage Target |
| :--- | :--- | :--- | :--- |
| Backend Unit | Jest | `server/tests/unit/` | >= 90% |
| Backend Integration / API | Jest + Supertest + `mongodb-memory-server` | `server/tests/integration/` | >= 90% |
| Frontend Unit & Component | Vitest + React Testing Library + jsdom | `client/src/tests/` | >= 90% |
| End-to-End (E2E) | Playwright (Chromium) | `client/e2e/` | Critical User Journeys |

## Commands

```bash
# Run all backend tests + coverage report
npm run test:server

# Run all frontend tests + coverage report
npm run test:client

# Run ESLint across server & client
npm run lint

# Run Playwright E2E suite (with app running on :5173 and API on :5000)
npm run test:e2e
```
