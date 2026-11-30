# Car Rental Service

A simulated **Car Rental System** implemented in strict TypeScript with Vitest, demonstrating layered OOP design, dependency inversion, and deterministic unit testing.

## Setup & Commands

```bash
npm install
npm run typecheck   # npx tsc --noEmit
npm test            # vitest run
npm run build       # tsc
```

## Architecture

- **Types & Errors (`src/type/`, `src/error/`):** `CarType` (`Sedan`, `SUV`, `Van`), `ReservationRequest`, and typed `DomainError` subclasses (`InvalidBookingError`, `NoCarsAvailableError`).
- **Domain Models (`src/model/`):**
  - `DateRange`: Immutable value object owning validation (`startDate < endDate`) and half-open overlap detection with `CLEANING_TIME_MS` (1 hour).
  - `Reservation`: Immutable confirmed booking entity.
  - `FleetInventory`: Validated total vehicle counts per `CarType`.
- **Interfaces & Infrastructure (`src/interface/`, `src/infrastructure/`):** `ReservationRepository`, `Clock` (`SystemClock`), and `IdGenerator` (`RandomIdGenerator`) for deterministic testing.
- **Repository & Service (`src/repository/`, `src/service/`):** `InMemoryReservationRepository` and `CarRentalService` (`reserve`, `getAvailableCount`).

## Testing

Unit tests are written with **Vitest** following a **one-behavior-per-`it()`** convention—each `it()` block verifies a single logical behavior or failure mode with deterministic `FixedClock` and `SequentialIdGenerator` test doubles.

## Design Decisions & Tradeoffs

1. **Future-Only Bookings (External User Perspective):**
   - `CarRentalService.reserve()` rejects `startDate < clock.now()` with `InvalidBookingError`.
   - _Tradeoff:_ The system is modeled from the perspective of an external customer, so bookings can only be made for current or future times. Backfilling historical reservations would require an administrative override or relaxing this check.
2. **Explicit Start/End Timestamps & Cleaning Turnaround Buffer (`CLEANING_TIME_MS`):**
   - _Design choice:_ Rather than accepting a `days` number (which becomes awkward when pick-up and drop-off are at different times of day, e.g., reserving a car for 5 days with a specific drop-off time so like 5.125 days ahead), `ReservationRequest` accepts explicit `startDate: Date` and `endDate: Date` timestamps. This keeps the API unambiguous and avoids fractional-day arithmetic.
   - `CLEANING_TIME_MS` is defined as `1 * 60 * 60 * 1000` (1 hour) and applied during overlap checks as a half-open occupied interval `[start, end + CLEANING_TIME_MS)`. A car dropped off at 14:00 can next be picked up at 15:00.
3. **Capacity Counts per `CarType`:**
   - `FleetInventory` tracks aggregate vehicle counts per `CarType` rather than assigning individual vehicle IDs/plates, keeping availability checks simple and fast.
4. **In-Memory Single-Process Storage:**
   - `InMemoryReservationRepository` stores reservations in memory behind the `ReservationRepository` interface; state is not persisted across restarts and assumes single-process concurrency.
5. **Timestamp & Timezone Handling:**
   - Dates are handled via JavaScript `Date` (UTC epoch milliseconds) without local timezone or DST-aware calendar rules.
