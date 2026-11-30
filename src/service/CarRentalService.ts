import { InvalidBookingError } from '../error/InvalidBookingError.js';
import { NoCarsAvailableError } from '../error/NoCarsAvailableError.js';
import { Clock } from '../interface/Clock.js';
import { IdGenerator } from '../interface/IdGenerator.js';
import { ReservationRepository } from '../interface/ReservationRepository.js';
import { CLEANING_TIME_MS, DateRange } from '../model/DateRange.js';
import { FleetInventory } from '../model/FleetInventory.js';
import { Reservation } from '../model/Reservation.js';
import { CarType } from '../type/CarType.js';
import { ReservationRequest } from '../type/ReservationRequest.js';

const VALID_CAR_TYPES: ReadonlySet<string> = new Set(Object.values(CarType));

/**
 * Application service orchestrating car availability checks and reservations.
 */
export class CarRentalService {
  private readonly fleetInventory: FleetInventory;
  private readonly repository: ReservationRepository;
  private readonly clock: Clock;
  private readonly idGenerator: IdGenerator;
  private readonly cleaningTimeMs: number;

  public constructor(
    fleetInventory: FleetInventory,
    repository: ReservationRepository,
    clock: Clock,
    idGenerator: IdGenerator,
    cleaningTimeMs: number = CLEANING_TIME_MS,
  ) {
    if (!Number.isFinite(cleaningTimeMs) || cleaningTimeMs < 0) {
      throw new InvalidBookingError('Cleaning time must be a non-negative finite number.');
    }

    this.fleetInventory = fleetInventory;
    this.repository = repository;
    this.clock = clock;
    this.idGenerator = idGenerator;
    this.cleaningTimeMs = cleaningTimeMs;
  }

  /**
   * Reserves a car of the requested type for the specified window if capacity allows.
   */
  public reserve(request: ReservationRequest): Reservation {
    this.assertValidCarType(request.carType);

    const dateRange = DateRange.fromStartAndEnd(request.startDate, request.endDate);
    const now = this.clock.now();

    if (dateRange.start.getTime() < now.getTime()) {
      throw new InvalidBookingError('Reservation start date cannot be in the past.');
    }

    const capacity = this.fleetInventory.getCapacity(request.carType);
    const overlapping = this.repository.findOverlapping(
      request.carType,
      dateRange,
      this.cleaningTimeMs,
    );

    if (overlapping.length >= capacity) {
      throw new NoCarsAvailableError(request.carType, dateRange.start, dateRange.end);
    }

    const reservation = new Reservation(
      this.idGenerator.generate(),
      request.carType,
      dateRange,
      now,
    );

    this.repository.save(reservation);
    return reservation;
  }

  /**
   * Returns the number of vehicles of `carType` available for the requested window.
   */
  public getAvailableCount(carType: CarType, startDate: Date, endDate: Date): number {
    this.assertValidCarType(carType);
    const dateRange = DateRange.fromStartAndEnd(startDate, endDate);
    const capacity = this.fleetInventory.getCapacity(carType);
    const overlapping = this.repository.findOverlapping(carType, dateRange, this.cleaningTimeMs);

    return Math.max(0, capacity - overlapping.length);
  }

  private assertValidCarType(carType: CarType): void {
    if (!VALID_CAR_TYPES.has(carType)) {
      throw new InvalidBookingError(`Unsupported car type: ${String(carType)}.`);
    }
  }
}
