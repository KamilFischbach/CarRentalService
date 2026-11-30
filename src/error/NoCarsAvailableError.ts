import { CarType } from '../type/CarType.js';
import { DomainError } from './DomainError.js';

/**
 * Thrown when all vehicles of the requested CarType are booked during the requested window.
 */
export class NoCarsAvailableError extends DomainError {
  public readonly carType: CarType;

  public constructor(carType: CarType, startDate: Date, endDate: Date) {
    super(
      `No ${carType} cars available between ${startDate.toISOString()} and ${endDate.toISOString()}.`,
    );
    this.carType = carType;
  }
}
