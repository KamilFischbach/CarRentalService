import { CarType } from './CarType.js';

/**
 * Input parameters required to request a new car reservation.
 */
export interface ReservationRequest {
  readonly carType: CarType;
  readonly startDate: Date;
  readonly endDate: Date;
}
