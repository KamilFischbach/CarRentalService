import { DomainError } from './DomainError.js';

/**
 * Thrown when booking parameters are invalid (e.g., invalid date, past start time, or non-positive duration).
 */
export class InvalidBookingError extends DomainError {
  public constructor(message: string) {
    super(message);
  }
}
