import { InvalidBookingError } from '../error/InvalidBookingError.js';
import { CarType } from '../type/CarType.js';

/**
 * Encapsulates the total fleet capacity per CarType.
 */
export class FleetInventory {
  private readonly capacities: ReadonlyMap<CarType, number>;

  public constructor(capacities: Record<CarType, number>) {
    const validated = new Map<CarType, number>();

    for (const carType of Object.values(CarType)) {
      const count = capacities[carType];
      if (!Number.isInteger(count) || count < 0) {
        throw new InvalidBookingError(
          `Fleet capacity for ${carType} must be a non-negative integer.`,
        );
      }
      validated.set(carType, count);
    }

    this.capacities = validated;
  }

  /**
   * Returns the total number of vehicles owned for the given CarType.
   */
  public getCapacity(carType: CarType): number {
    return this.capacities.get(carType) ?? 0;
  }
}
