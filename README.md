# Simple Developer Exercise 

The savvy cats over at SMART Pump would like to be able to allow users to login to their account, check their balance and update their personal details. Write a simple web application (API and UI) using node.js and lowdb that lets users accomplish those tasks. 

Feel free to use any other libraries or tool chains as long as the core code is javascript and node.js. npm (https://www.npmjs.org) is your friend - no need to recreate the wheel. 

You will find the base data file in `/data`

Wireframes: `assets/wireframes.png`

## Time limits

This exercise is meant showcase your creativity and talent in problem solving against a real world scenario. To that end it should not consume your every waking moment. We recommend at max spending 3 evenings of time on the exercise. 

## Requirements

* Login to the app via email and password
* Restrict access to valid a User
* Once logged in show the details of the user on the page
* Authorized users can check their account balance
* Allow the user to change their details
* lowdb (DB) -> https://github.com/typicode/lowdb
* node.js -> http://nodejs.org/ 

## Bonus Points

* Fully responsive UI
* Unit Tests of the API
* Functional Tests of the UI

---

## Solution Overview

### Stack
- **API (`api/`)**: Node.js (ESM), Express, `lowdb` (persisting to `data/users.json`), JWT `HttpOnly` cookie sessions (`SameSite=Lax`), `helmet`, timing-safe password verification, inactive account blocking (`403`), and mass-assignment protection.
- **UI (`client/`)**: React + Vite (JavaScript), fully responsive *Aqua Crisp* interface with custom animated SVG SMART PUMP logo (`idle → loading → complete`), smooth animated panels & view transitions, and accessible forms.
- **Tests**:
  - **API Unit/Integration (`api/tests/`)**: Vitest + Supertest (13 tests against isolated temp copies of `data/users.json`).
  - **UI Functional E2E (`e2e/tests/`)**: Playwright (7 end-to-end tests covering auth, inactive users, balance, profile edits + reload persistence, logout, and mobile/desktop responsiveness).

### Quick Start
```bash
# Install dependencies (Bun or npm)
bun install --cwd api && bun install --cwd client && bun install --cwd e2e

# Build client & run full-stack Node.js server on http://localhost:3001
npm run build
npm start
```

For local development with hot reload:
```bash
# Terminal 1 — Node.js API (port 3001)
npm run dev:api

# Terminal 2 — Vite client (port 5173, proxies /api -> 3001)
npm run dev:client
```

### Running Tests
```bash
# API unit & integration tests (Vitest + Supertest)
npm run test:api

# UI functional E2E tests (Playwright)
npm run test:e2e
```
