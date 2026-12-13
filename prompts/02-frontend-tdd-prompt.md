You are implementing the frontend Single-Page Application (SPA) for an Event Ticket Booking System using HTML5, CSS3, Tailwind CSS, and React (with TypeScript), working inside an ALREADY-CREATED repository. Do NOT recreate project scaffolding from scratch; first inspect the existing frontend setup, routing, API client, auth state, and UI components, then implement the features using strict Test-Driven Development (TDD: Red -> Green -> Refactor).

### Step 1: Check Existing Frontend Setup & API Contract First
Before writing components or tests:
1. Inspect `frontend/` (or existing React root, routes, state/query layer, Tailwind config, and test runner such as Vitest + React Testing Library).
2. Align API requests and TypeScript types with the Phase 1 backend contract:
   - Auth: `POST /api/auth/register`, `POST /api/auth/login` (storing/attaching JWT token and role `USER` | `ADMIN`).
   - Events: `GET /api/events`, `GET /api/events/search` (`name`, `venue`, `category`, `startDate`, `endDate`, `minPrice`, `maxPrice`), `POST /api/events`, `PUT /api/events/:id`, `DELETE /api/events/:id`, `POST /api/events/:id/add-seats`.
   - Seats & Holds: `GET /api/events/:id/seats`, `POST /api/events/:id/hold` (`{ seatIds }`), `POST /api/events/:id/book` (`{ seatIds }`).
   - Bookings: `GET /api/bookings/me`, `POST /api/bookings/:id/cancel`.

### Step 2: Implement UI Features via Strict TDD (Red -> Green -> Refactor)
Write failing component/integration tests FIRST (Red), implement the minimal UI and API hooks to pass (Green), then refactor cleanly while keeping tests green:

1. **Authentication (Login & Registration):**
   - Registration and login forms with clear validation and API error feedback.
   - Persist session state/token cleanly, support logout, and expose `ADMIN` controls only when logged in as an admin.
2. **Events Dashboard, Search & Filtering:**
   - Homepage/dashboard displaying upcoming events with key details (event code, name, venue, category, date & time, ticket price, and seats available).
   - Search and filter controls by name, venue, category (`concert`, `conference`, `sports`, `theatre`, etc.), date range, and price range.
3. **Interactive Seat Map, Temporary Hold & Booking Flow:**
   - Seat selection UI per event showing `AVAILABLE`, `HELD` (including active hold countdown/status when held by the current user or blocked if held by another user), and `BOOKED` seats.
   - Disable booking/selection controls when an event is sold out (`seatsAvailable === 0`) or has already started/passed (`dateTime <= now`).
   - Trigger temporary seat hold (`POST /api/events/:id/hold`) before/during checkout and confirm booking (`POST /api/events/:id/book`), refreshing seat availability and displaying clear success or race-condition/conflict error messages.
4. **"My Bookings" View & Cancellation:**
   - List the logged-in user's bookings (event info, seats, total price snapshot, booking timestamp, and `CONFIRMED` / `CANCELLED` status).
   - Provide a "Cancel" button on eligible confirmed bookings before the event starts (`POST /api/bookings/:id/cancel`), updating status and seat counts smoothly.
5. **Admin Management UI (`ADMIN` role):**
   - Forms/modals/views to create events, edit existing event details, delete events, and add seats (`POST /api/events/:id/add-seats`), with clear error messages for duplicate `eventCode` or invalid inputs.

### Step 3: Required Frontend Tests & Polish
- Write unit and interaction tests for search/filtering, seat selection & hold/book states, disabled states for past/sold-out events, "My Bookings" cancellation, and Admin event/seat actions.
- Keep the layout responsive, accessible (keyboard/ARIA labels on seats, forms, and modals), and consistent with your Tailwind theme.
