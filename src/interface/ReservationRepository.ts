import { DateRange } from '../model/DateRange.js';
import { Reservation } from '../model/Reservation.js';
import { CarType } from '../type/CarType.js';

/**
 * Persistence contract for storing and querying reservations.
 */
export interface ReservationRepository {
  save(reservation: Reservation): void;
  findOverlapping(
    carType: CarType,
    range: DateRange,
    cleaningTimeMs?: number,
  ): readonly Reservation[];
  findAll(): readonly Reservation[];
}
