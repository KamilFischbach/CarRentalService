import { describe, expect, it } from 'vitest';
import { InvalidBookingError } from '../../src/error/InvalidBookingError.js';
import { FleetInventory } from '../../src/model/FleetInventory.js';
import { CarType } from '../../src/type/CarType.js';

describe('FleetInventory', () => {
  it('stores and returns configured capacities for all CarTypes', () => {
    const inventory = new FleetInventory({
      [CarType.SEDAN]: 3,
      [CarType.SUV]: 2,
      [CarType.VAN]: 0,
    });

    expect(inventory.getCapacity(CarType.SEDAN)).toBe(3);
    expect(inventory.getCapacity(CarType.SUV)).toBe(2);
    expect(inventory.getCapacity(CarType.VAN)).toBe(0);
  });

  it('throws InvalidBookingError when a capacity is negative', () => {
    expect(
      () =>
        new FleetInventory({
          [CarType.SEDAN]: -1,
          [CarType.SUV]: 1,
          [CarType.VAN]: 1,
        }),
    ).toThrow(InvalidBookingError);
  });

  it('throws InvalidBookingError when a capacity is non-integer', () => {
    expect(
      () =>
        new FleetInventory({
          [CarType.SEDAN]: 1.5,
          [CarType.SUV]: 1,
          [CarType.VAN]: 1,
        }),
    ).toThrow(InvalidBookingError);
  });
});
