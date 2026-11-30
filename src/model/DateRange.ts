import { InvalidBookingError } from '../error/InvalidBookingError.js';

const MS_PER_HOUR = 60 * 60 * 1000;

/**
 * Turnaround buffer between consecutive rentals of the same vehicle (1 hour).
 */
export const CLEANING_TIME_MS = 1 * MS_PER_HOUR;

/**
 * Immutable half-open time interval [start, end) representing a rental window.
 */
export class DateRange {
  private readonly _start: Date;
  private readonly _end: Date;

  private constructor(start: Date, end: Date) {
    this._start = new Date(start.getTime());
    this._end = new Date(end.getTime());
  }

  /**
   * Creates a validated DateRange from explicit start and end timestamps.
   */
  public static fromStartAndEnd(startDate: Date, endDate: Date): DateRange {
    if (!(startDate instanceof Date) || Number.isNaN(startDate.getTime())) {
      throw new InvalidBookingError('Start date must be a valid Date.');
    }

    if (!(endDate instanceof Date) || Number.isNaN(endDate.getTime())) {
      throw new InvalidBookingError('End date must be a valid Date.');
    }

    if (endDate.getTime() <= startDate.getTime()) {
      throw new InvalidBookingError('End date must be strictly after start date.');
    }

    return new DateRange(startDate, endDate);
  }

  /**
   * Returns a defensive copy of the rental start timestamp.
   */
  public get start(): Date {
    return new Date(this._start.getTime());
  }

  /**
   * Returns a defensive copy of the rental end timestamp.
   */
  public get end(): Date {
    return new Date(this._end.getTime());
  }

  /**
   * Checks whether this rental window overlaps with `other`, accounting for `cleaningTimeMs`
   * after each rental's end time as a half-open occupied interval [start, end + cleaningTimeMs).
   */
  public overlapsWith(other: DateRange, cleaningTimeMs: number = CLEANING_TIME_MS): boolean {
    if (!Number.isFinite(cleaningTimeMs) || cleaningTimeMs < 0) {
      throw new InvalidBookingError('Cleaning time must be a non-negative finite number.');
    }

    return (
      this._start.getTime() < other._end.getTime() + cleaningTimeMs &&
      other._start.getTime() < this._end.getTime() + cleaningTimeMs
    );
  }
}
