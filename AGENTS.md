# AGENTS.md — Car Rental System (CRD Technical Assessment)

## 1. Project Overview & Requirements

This project is a simulated **Car Rental System** built in **TypeScript** for the Charles River Development (State Street) technical assessment. The goal is to demonstrate strong object-oriented design, strict type safety, clean architecture, and thorough unit testing within a focused (~2-hour) scope.

### Functional Requirements

1. Allow reserving a car of a given type at a desired start date/time for a given number of days.
2. Support 3 car types: `Sedan`, `SUV`, and `Van`.
3. Enforce a limited inventory count for each car type.
4. Prove all requirements and edge cases using unit tests.

### Scope & Constraints

- **No unnecessary boilerplate:** Do not add databases (e.g., SQLite, Postgres), web frameworks (Express, NestJS, FastAPI), UI frameworks, or Docker setups.
- **In-memory persistence:** Use in-memory storage behind clean repository interfaces.
- **Explicit tradeoffs:** Document known limitations (e.g., in-memory state, single-process concurrency, timezone assumptions) in `README.md`.

---

## 2. Engineering Principles

- **Strict Type Safety:** `tsconfig.json` must have `"strict": true` (no `any`, explicit return types on public methods, `readonly` properties on domain objects).
- **OOP & Encapsulation:** Put behavior where the data lives (e.g., `DateRange` owns validation and overlap logic; avoid anemic domain models).
- **SOLID:**
  - _Single Responsibility:_ Each class/module has one clear reason to change.
  - _Open/Closed & Dependency Inversion:_ Depend on interfaces (`ReservationRepository`, `Clock`, `IdGenerator`) rather than concrete implementations.
- **KISS & DRY:** Keep abstractions lean and purposeful. Do not over-engineer patterns that do not serve the domain or testability.
- **Explicit Error Handling:** Use custom, typed domain errors (e.g., `NoCarsAvailableError`, `InvalidDurationError`, `InvalidDateRangeError`) rather than generic `Error` instances or `null` returns.

---

## 3. Architecture & File Structure

Follow a lightweight, layered OOP structure separating domain logic, application orchestration, and in-memory infrastructure:

```text
.
├── AGENTS.md                        # AI agent instructions, architecture rules, and git workflow
├── README.md                        # Setup instructions, design decisions, and known tradeoffs
├── package.json                     # Project dependencies and test/build scripts
├── tsconfig.json                    # Strict TypeScript compiler configuration
├── vitest.config.ts                 # Vitest test runner configuration
├── src/
│   ├── type/
│   │   ├── CarType.ts               # Enum or union type: SEDAN, SUV, VAN
│   │   └── ReservationRequest.ts    # Input DTO/type for creating a new reservation
│   ├── model/
│   │   ├── DateRange.ts             # Value object: start/end dates, validation, overlapsWith()
│   │   ├── Reservation.ts           # Immutable entity representing a confirmed booking
│   │   └── FleetInventory.ts        # Encapsulates total vehicle capacity per CarType
│   ├── error/
│   │   ├── DomainError.ts           # Base custom error class for domain-level failures
│   │   ├── NoCarsAvailableError.ts  # Thrown when requested CarType is fully booked
│   │   └── InvalidBookingError.ts   # Thrown on invalid dates, past start times, or <= 0 days
│   ├── interface/
│   │   ├── ReservationRepository.ts # Persistence contract (save, findOverlapping, etc.)
│   │   ├── Clock.ts                 # Time abstraction for deterministic testing
│   │   └── IdGenerator.ts           # ID generation abstraction for predictable test IDs
│   ├── repository/
│   │   └── InMemoryReservationRepository.ts # In-memory Map/array implementation of repository
│   ├── service/
│   │   └── CarRentalService.ts      # Core use-case orchestration (reserve, availability checks)
│   └── infrastructure/
│       ├── SystemClock.ts           # Production Clock implementation returning current system time
│       └── RandomIdGenerator.ts     # Production IdGenerator implementation (e.g., crypto.randomUUID)
└── tests/
    ├── model/
    │   ├── DateRange.test.ts        # Unit tests for boundary conditions and overlap logic
    │   └── FleetInventory.test.ts   # Unit tests for fleet capacity validation and lookups
    └── service/
        └── CarRentalService.test.ts # Unit tests for booking flows, capacity limits, and edge cases
```

_Note: Keep `src/index.ts` as a clean barrel export if needed, but avoid adding CLI/HTTP entrypoints unless explicitly requested._

---

## 4. Testing Approach

- **Framework:** Vitest (fast, native TypeScript support).
- **Determinism:** Never rely on `new Date()` to specify current date directly in business logic. Always inject a `Clock` interface so tests use fixed timestamps.
- **Test Structure (One Behavior per `it()`):** Keep each `it()` block focused on a single logical behavior or failure mode with a clear, behavior-oriented description (multiple `expect()` calls are fine when asserting properties of the same single outcome, while distinct edge cases and error paths should each have their own `it()`).
- **Required Test Coverage:**
  - **Happy paths:** Reserving each car type (`Sedan`, `SUV`, `Van`), reserving multiple cars up to the exact fleet limit.
  - **Overlap & Boundary cases:**
    - Exact boundary: `[10:00, 12:00)` and `[12:00, 14:00)` do **not** overlap (half-open interval), plus the 1-hour `CLEANING_TIME_MS` turnaround buffer between consecutive rentals.
    - Partial overlap (start inside, end inside, completely enclosing, completely enclosed).
    - Simultaneous bookings across different car types do not interfere with each other.
  - **Capacity limits:** Rejecting a reservation when all cars of that type are booked for an overlapping window; allowing it once a window is free.
  - **Validation & Edge cases:** `endDate <= startDate`, invalid dates, unsupported `CarType`, or booking in the past (`startDate < clock.now()`).

---

## 5. Agent Workflow & Collaboration Rules

### Ask Before Deciding

Whenever a non-trivial design or requirement ambiguity arises, **stop and ask the user** before writing code. Always present **2–3 concrete options with clear pros and cons** and a brief recommendation. Examples of decisions to ask about:

- Tracking _individual car instances_ (`Car(id, type)`) vs. _capacity counts per `CarType`_.
- Allowing vs. rejecting reservations in the past.
- Handling fractional days vs. requiring positive integers for `days`.
- Throwing typed domain errors vs. returning a `Result<T, E>` discriminated union.

### Small, Incremental Changes

- Work in small, focused steps (e.g., 1. Project scaffolding -> 2. Domain value objects & tests -> 3. Service & repository -> 4. Edge-case tests -> 5. `README.md`).
- Keep diffs small, readable, and scoped to a single logical change. Avoid mixing refactoring with feature additions in the same commit.

### Pre-Commit Verification (Mandatory)

Before creating any git commit, you **must**:

1. Run type-checking (`npx tsc --noEmit`).
2. Run the full test suite (`npm test`).
3. Ensure all checks pass with zero errors or warnings.
4. Write a concise, descriptive commit message (e.g., `feat(domain): add DateRange value object with overlap logic`).
