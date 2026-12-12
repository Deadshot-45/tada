# Tada — Event Ticketing Full-Stack TDD Kata

Full-stack event ticketing application built with strict Red-Green-Refactor TDD, transactional PostgreSQL concurrency control, and transparent AI collaboration.

## Architecture

- **Backend (`/backend`):** Node.js, TypeScript, Express, PostgreSQL, Prisma, Zod, Vitest + Supertest
- **Frontend (`/frontend`):** React (Vite), TypeScript, Tailwind CSS, TanStack Query, React Hook Form + Zod
- **AI Logs (`/prompts`):** Verbatim, unedited AI session transcripts

## Prerequisites

- Node.js 22+
- PostgreSQL 15+ (with separate development and test databases)

## Setup

### 1. Backend

```bash
cd backend
cp .env.example .env
# Edit .env with your PostgreSQL DATABASE_URL, DATABASE_URL_TEST, and JWT_SECRET
npm install
npx prisma generate
npx prisma migrate dev
npm run dev
```

### 2. Frontend

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

## Running Tests

```bash
cd backend
npm test
```

## Test Coverage & Screenshots

> _To be added in Phase 5 after completing the full test suite and UI._

## My AI Usage

> _To be documented in Phase 5 alongside verbatim chat exports in `/prompts/`._
