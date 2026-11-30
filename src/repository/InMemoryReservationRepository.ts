import { ReservationRepository } from '../interface/ReservationRepository.js';
import { CLEANING_TIME_MS, DateRange } from '../model/DateRange.js';
import { Reservation } from '../model/Reservation.js';
import { CarType } from '../type/CarType.js';

/**
 * In-memory implementation of ReservationRepository.
 */
export class InMemoryReservationRepository implements ReservationRepository {
  private readonly reservations: Reservation[] = [];

  public save(reservation: Reservation): void {
    this.reservations.push(reservation);
  }

  public findOverlapping(
    carType: CarType,
    range: DateRange,
    cleaningTimeMs: number = CLEANING_TIME_MS,
  ): readonly Reservation[] {
    return this.reservations.filter(
      (reservation) =>
        reservation.carType === carType &&
        reservation.dateRange.overlapsWith(range, cleaningTimeMs),
    );
  }

  public findAll(): readonly Reservation[] {
    return [...this.reservations];
  }
}
