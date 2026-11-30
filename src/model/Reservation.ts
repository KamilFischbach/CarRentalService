import { CarType } from '../type/CarType.js';
import { DateRange } from './DateRange.js';

/**
 * Immutable domain entity representing a confirmed car reservation.
 */
export class Reservation {
  public readonly id: string;
  public readonly carType: CarType;
  public readonly dateRange: DateRange;
  private readonly _createdAt: Date;

  public constructor(id: string, carType: CarType, dateRange: DateRange, createdAt: Date) {
    this.id = id;
    this.carType = carType;
    this.dateRange = dateRange;
    this._createdAt = new Date(createdAt.getTime());
  }

  /**
   * Returns a defensive copy of the reservation creation timestamp.
   */
  public get createdAt(): Date {
    return new Date(this._createdAt.getTime());
  }
}
