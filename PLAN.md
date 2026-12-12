This assessment is an **Incubyte-style Full-Stack TDD Kata** designed to evaluate engineering discipline, test-first habits, clean architecture, and transparent AI collaboration—not just whether the final app works.

---

### 1. Core Architectural & Stack Strategy

* **Backend:** Node.js + TypeScript + Express + PostgreSQL + Prisma.
* *Why:* Matches your core stack, gives strict type safety, and makes database-level transactions and constraints straightforward.
* *Testing Stack:* **Vitest** (or Jest) + **Supertest** against a dedicated test PostgreSQL database (`DATABASE_URL_TEST`). An in-memory mock/SQLite shortcut violates the prompt and weakens transaction testing.


* **Frontend:** React (Vite) + TypeScript + Tailwind CSS + TanStack Query + React Hook Form / Zod.
* *Why:* Vite + React + Tailwind directly satisfies the SPA requirement cleanly without Next.js SSR overhead.



---

### 2. Critical Business Logic & Edge Cases (Where Evaluators Look Closest)

1. **Concurrency & Atomic Seat Updates (Crucial):**
* Booking tickets (`POST /api/events/:id/book`) and cancelling bookings (`POST /api/bookings/:id/cancel`) **must** run inside a database transaction (`prisma.$transaction`).
* Use atomic decrements/increments or row-level locking (`SELECT ... FOR UPDATE`) so two simultaneous requests for the last ticket cannot overbook an event.


2. **Strict Validation & Error Responses:**
* **Unique `eventCode`:** Enforce a `@unique` constraint in Prisma *and* catch Prisma's `P2002` error to return a clean `409 Conflict` (or `400`) message on both `POST /api/events` and `PUT /api/events/:id`.
* **Ticket Count:** Reject `0`, negative numbers, floats (`1.5`), strings, or numbers exceeding `seatsAvailable` with `400 Bad Request`. Ensure `seatsAvailable` remains untouched on failure.
* **Past Events:** Compare `event.dateTime <= new Date()` on both booking and cancellation. Reject with `400 Bad Request`.
* **Price Snapshot:** Store `totalPrice = event.ticketPrice * tickets` at booking time so future event price edits don't alter historical booking receipts.
* **Idempotent Cancellation:** Check `booking.status === 'CANCELLED'` and `booking.userId !== req.user.id` (`403 Forbidden` vs `400 Bad Request`). Never allow double-cancelling.


3. **Query Filtering (`GET /api/events/search`):**
* Support partial case-insensitive matching (`mode: 'insensitive'`) for `name` and `venue`, exact match for `category`, and inclusive bounds (`gte` / `lte`) for `startDate`/`endDate` and `minPrice`/`maxPrice`.
* *Routing Gotcha:* Register `GET /api/events/search` **before** `GET /api/events/:id` (if added) so `"search"` isn't parsed as an `:id`.



---

### 3. Non-Negotiable Process & Submission Rules

Evaluators often auto-screen or immediately reject submissions that miss these process rules:

* **Strict Red-Green-Refactor Git History:**
* Do **not** squash commits or push one giant commit at the end.
* Follow a visible cadence:
1. `test: add failing tests for user registration` (Red)
2. `feat: implement user registration endpoint` (Green)
3. `refactor: extract auth validation middleware` (Refactor)




* **AI Co-Authorship Trailers:**
* Every commit where AI assisted must include two blank lines before the trailer:
```text
feat: implement event booking transaction logic

Used Gemini to structure atomic Prisma transaction handling for seat deductions.


Co-authored-by: Gemini <gemini@users.noreply.github.com>

```




* **Raw Chat Logs in `/prompts`:**
* Export this entire conversation (and any other AI sessions) verbatim into `/prompts/` (e.g., `prompts/gemini-session-1.md` or `.json`). **Never summarize or edit the prompts**—only redact secrets/local paths if needed.


* **Fresh Repository:**
* Initialize a brand-new repo (`git init`) with commits dated strictly after receiving this prompt.


* **README Requirements:**
* Setup instructions (`.env.example` for backend & frontend), test report output/screenshot, app screenshots, and the **"My AI Usage"** section.



---

### 4. Recommended Phased Execution Roadmap

1. **Phase 1: Repo & Environment Setup**
* Monorepo structure (`/backend`, `/frontend`, `/prompts`, `README.md`), TypeScript configs, Prisma schema (`User`, `Event`, `Booking`), and test database setup.


2. **Phase 2: Backend TDD — Auth & Events**
* Red-Green-Refactor for `POST /api/auth/register`, `POST /api/auth/login`, JWT middleware, Role guard (`ADMIN` vs `USER`), and full Event CRUD + Search.


3. **Phase 3: Backend TDD — Bookings & Concurrency**
* Red-Green-Refactor for `POST /api/events/:id/book`, `POST /api/events/:id/add-seats`, `GET /api/bookings/me`, and `POST /api/bookings/:id/cancel`, including edge-case and race-condition tests.


4. **Phase 4: Frontend SPA (React + Tailwind)**
* Auth screens, Upcoming Events dashboard with live search/filter bar, Booking modal with seat validation, "My Bookings" view with cancellation, and Admin Event/Seat management UI.


5. **Phase 5: Polish, Audit & Packaging**
* Run full test suite with coverage report, capture screenshots, export unedited chat history to `/prompts/`, finalize `README.md`, and optionally deploy (Render/Railway + Vercel).
