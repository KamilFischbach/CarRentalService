import { describe, expect, it } from 'vitest';
import { InvalidBookingError } from '../../src/error/InvalidBookingError.js';
import { NoCarsAvailableError } from '../../src/error/NoCarsAvailableError.js';
import { Clock } from '../../src/interface/Clock.js';
import { IdGenerator } from '../../src/interface/IdGenerator.js';
import { FleetInventory } from '../../src/model/FleetInventory.js';
import { InMemoryReservationRepository } from '../../src/repository/InMemoryReservationRepository.js';
import { CarRentalService } from '../../src/service/CarRentalService.js';
import { CarType } from '../../src/type/CarType.js';

class FixedClock implements Clock {
  public constructor(private currentTime: Date) {}

  public now(): Date {
    return new Date(this.currentTime.getTime());
  }
}

class SequentialIdGenerator implements IdGenerator {
  private nextId = 1;

  public generate(): string {
    const id = `res-${this.nextId}`;
    this.nextId += 1;
    return id;
  }
}

function createService(
  capacities: Record<CarType, number> = {
    [CarType.SEDAN]: 2,
    [CarType.SUV]: 1,
    [CarType.VAN]: 1,
  },
  now: Date = new Date('2026-11-30T09:00:00.000Z'),
): { service: CarRentalService; clock: FixedClock; repository: InMemoryReservationRepository } {
  const clock = new FixedClock(now);
  const repository = new InMemoryReservationRepository();
  const service = new CarRentalService(
    new FleetInventory(capacities),
    repository,
    clock,
    new SequentialIdGenerator(),
  );
  return { service, clock, repository };
}

describe('CarRentalService', () => {
  describe('happy paths', () => {
    it('reserves a Sedan with generated ID, date range, and creation timestamp', () => {
      const { service } = createService();
      const start = new Date('2026-12-01T10:00:00.000Z');
      const end = new Date('2026-12-03T10:00:00.000Z');

      const sedan = service.reserve({ carType: CarType.SEDAN, startDate: start, endDate: end });

      expect(sedan.id).toBe('res-1');
      expect(sedan.carType).toBe(CarType.SEDAN);
      expect(sedan.dateRange.start.toISOString()).toBe('2026-12-01T10:00:00.000Z');
      expect(sedan.dateRange.end.toISOString()).toBe('2026-12-03T10:00:00.000Z');
      expect(sedan.createdAt.toISOString()).toBe('2026-11-30T09:00:00.000Z');
    });

    it('reserves an SUV', () => {
      const { service } = createService();

      const suv = service.reserve({
        carType: CarType.SUV,
        startDate: new Date('2026-12-01T10:00:00.000Z'),
        endDate: new Date('2026-12-04T10:00:00.000Z'),
      });

      expect(suv.carType).toBe(CarType.SUV);
      expect(suv.id).toBe('res-1');
    });

    it('reserves a Van', () => {
      const { service } = createService();

      const van = service.reserve({
        carType: CarType.VAN,
        startDate: new Date('2026-12-01T10:00:00.000Z'),
        endDate: new Date('2026-12-02T10:00:00.000Z'),
      });

      expect(van.carType).toBe(CarType.VAN);
      expect(van.id).toBe('res-1');
    });

    it('decrements available count as overlapping bookings reach fleet capacity', () => {
      const { service } = createService({
        [CarType.SEDAN]: 2,
        [CarType.SUV]: 1,
        [CarType.VAN]: 1,
      });
      const start = new Date('2026-12-01T10:00:00.000Z');
      const end = new Date('2026-12-03T10:00:00.000Z');

      expect(service.getAvailableCount(CarType.SEDAN, start, end)).toBe(2);

      service.reserve({ carType: CarType.SEDAN, startDate: start, endDate: end });
      expect(service.getAvailableCount(CarType.SEDAN, start, end)).toBe(1);

      service.reserve({ carType: CarType.SEDAN, startDate: start, endDate: end });
      expect(service.getAvailableCount(CarType.SEDAN, start, end)).toBe(0);
    });

    it('throws NoCarsAvailableError when all vehicles of the requested CarType are booked', () => {
      const { service } = createService({
        [CarType.SEDAN]: 1,
        [CarType.SUV]: 1,
        [CarType.VAN]: 1,
      });
      const start = new Date('2026-12-01T10:00:00.000Z');
      const end = new Date('2026-12-03T10:00:00.000Z');

      service.reserve({ carType: CarType.SEDAN, startDate: start, endDate: end });

      expect(() =>
        service.reserve({ carType: CarType.SEDAN, startDate: start, endDate: end }),
      ).toThrow(NoCarsAvailableError);
    });

    it('does not block SUV or Van reservations when Sedans are fully booked', () => {
      const { service } = createService({
        [CarType.SEDAN]: 1,
        [CarType.SUV]: 1,
        [CarType.VAN]: 1,
      });
      const start = new Date('2026-12-01T10:00:00.000Z');
      const end = new Date('2026-12-03T10:00:00.000Z');

      service.reserve({ carType: CarType.SEDAN, startDate: start, endDate: end });

      const suv = service.reserve({ carType: CarType.SUV, startDate: start, endDate: end });
      const van = service.reserve({ carType: CarType.VAN, startDate: start, endDate: end });

      expect(suv.carType).toBe(CarType.SUV);
      expect(van.carType).toBe(CarType.VAN);
    });
  });

  describe('explicit timestamps and cleaning time buffer', () => {
    it('rejects a follow-up rental starting within the 1-hour cleaning window after drop-off', () => {
      const { service } = createService({
        [CarType.SEDAN]: 1,
        [CarType.SUV]: 0,
        [CarType.VAN]: 0,
      });

      service.reserve({
        carType: CarType.SEDAN,
        startDate: new Date('2026-11-30T11:00:00.000Z'),
        endDate: new Date('2026-12-01T14:00:00.000Z'),
      });

      expect(() =>
        service.reserve({
          carType: CarType.SEDAN,
          startDate: new Date('2026-12-01T14:30:00.000Z'),
          endDate: new Date('2026-12-02T14:30:00.000Z'),
        }),
      ).toThrow(NoCarsAvailableError);
    });

    it('allows a follow-up rental starting 1 hour after drop-off', () => {
      const { service } = createService({
        [CarType.SEDAN]: 1,
        [CarType.SUV]: 0,
        [CarType.VAN]: 0,
      });

      service.reserve({
        carType: CarType.SEDAN,
        startDate: new Date('2026-11-30T11:00:00.000Z'),
        endDate: new Date('2026-12-01T14:00:00.000Z'),
      });

      const second = service.reserve({
        carType: CarType.SEDAN,
        startDate: new Date('2026-12-01T15:00:00.000Z'),
        endDate: new Date('2026-12-02T15:00:00.000Z'),
      });

      expect(second.id).toBe('res-2');
    });

    it('rejects an earlier rental whose cleaning buffer overlaps a future booking', () => {
      const { service } = createService({
        [CarType.SEDAN]: 1,
        [CarType.SUV]: 0,
        [CarType.VAN]: 0,
      });

      service.reserve({
        carType: CarType.SEDAN,
        startDate: new Date('2026-12-01T11:00:00.000Z'),
        endDate: new Date('2026-12-02T11:00:00.000Z'),
      });

      expect(() =>
        service.reserve({
          carType: CarType.SEDAN,
          startDate: new Date('2026-12-01T08:30:00.000Z'),
          endDate: new Date('2026-12-01T10:30:00.000Z'),
        }),
      ).toThrow(NoCarsAvailableError);
    });

    it('allows an earlier rental whose cleaning buffer ends right when a future booking starts', () => {
      const { service } = createService({
        [CarType.SEDAN]: 1,
        [CarType.SUV]: 0,
        [CarType.VAN]: 0,
      });

      service.reserve({
        carType: CarType.SEDAN,
        startDate: new Date('2026-12-01T11:00:00.000Z'),
        endDate: new Date('2026-12-02T11:00:00.000Z'),
      });

      const earlier = service.reserve({
        carType: CarType.SEDAN,
        startDate: new Date('2026-12-01T08:00:00.000Z'),
        endDate: new Date('2026-12-01T10:00:00.000Z'),
      });

      expect(earlier.dateRange.end.toISOString()).toBe('2026-12-01T10:00:00.000Z');
    });

    it('rejects a 3rd booking during staggered 2-car overlap while both cars are occupied or cleaning', () => {
      const { service } = createService({
        [CarType.SEDAN]: 2,
        [CarType.SUV]: 0,
        [CarType.VAN]: 0,
      });

      // Car 1: [10:00, 12:00) -> cleaning until 13:00
      service.reserve({
        carType: CarType.SEDAN,
        startDate: new Date('2026-12-01T10:00:00.000Z'),
        endDate: new Date('2026-12-01T12:00:00.000Z'),
      });
      // Car 2: [11:00, 13:00) -> cleaning until 14:00
      service.reserve({
        carType: CarType.SEDAN,
        startDate: new Date('2026-12-01T11:00:00.000Z'),
        endDate: new Date('2026-12-01T13:00:00.000Z'),
      });

      // At 12:30, Car 1 is still cleaning and Car 2 is still rented
      expect(() =>
        service.reserve({
          carType: CarType.SEDAN,
          startDate: new Date('2026-12-01T12:30:00.000Z'),
          endDate: new Date('2026-12-01T13:30:00.000Z'),
        }),
      ).toThrow(NoCarsAvailableError);
    });

    it('allows a 3rd booking once the first staggered car finishes its cleaning buffer', () => {
      const { service } = createService({
        [CarType.SEDAN]: 2,
        [CarType.SUV]: 0,
        [CarType.VAN]: 0,
      });

      // Car 1: [10:00, 12:00) -> cleaning finishes at 13:00
      service.reserve({
        carType: CarType.SEDAN,
        startDate: new Date('2026-12-01T10:00:00.000Z'),
        endDate: new Date('2026-12-01T12:00:00.000Z'),
      });
      // Car 2: [11:00, 13:00) -> cleaning finishes at 14:00
      service.reserve({
        carType: CarType.SEDAN,
        startDate: new Date('2026-12-01T11:00:00.000Z'),
        endDate: new Date('2026-12-01T13:00:00.000Z'),
      });

      // At 13:00, Car 1 is free even though Car 2 is still cleaning
      const third = service.reserve({
        carType: CarType.SEDAN,
        startDate: new Date('2026-12-01T13:00:00.000Z'),
        endDate: new Date('2026-12-01T14:00:00.000Z'),
      });

      expect(third.id).toBe('res-3');
    });
  });

  describe('capacity limits and validation edge cases', () => {
    it('rejects reservation when capacity for CarType is zero', () => {
      const { service } = createService({
        [CarType.SEDAN]: 1,
        [CarType.SUV]: 0,
        [CarType.VAN]: 1,
      });

      expect(() =>
        service.reserve({
          carType: CarType.SUV,
          startDate: new Date('2026-12-01T10:00:00.000Z'),
          endDate: new Date('2026-12-02T10:00:00.000Z'),
        }),
      ).toThrow(NoCarsAvailableError);
    });

    it('rejects start dates in the past', () => {
      const now = new Date('2026-11-30T09:00:00.000Z');
      const { service } = createService(undefined, now);

      expect(() =>
        service.reserve({
          carType: CarType.SEDAN,
          startDate: new Date(now.getTime() - 1),
          endDate: new Date('2026-12-01T09:00:00.000Z'),
        }),
      ).toThrow(InvalidBookingError);
    });

    it('allows booking at the exact clock.now() timestamp', () => {
      const now = new Date('2026-11-30T09:00:00.000Z');
      const { service } = createService(undefined, now);

      const exactNow = service.reserve({
        carType: CarType.SEDAN,
        startDate: new Date(now.getTime()),
        endDate: new Date('2026-12-01T09:00:00.000Z'),
      });

      expect(exactNow.dateRange.start.getTime()).toBe(now.getTime());
    });

    it('rejects reservations where endDate equals startDate', () => {
      const { service } = createService();
      const timestamp = new Date('2026-12-01T10:00:00.000Z');

      expect(() =>
        service.reserve({ carType: CarType.SEDAN, startDate: timestamp, endDate: timestamp }),
      ).toThrow(InvalidBookingError);
    });

    it('rejects reservations where endDate is before startDate', () => {
      const { service } = createService();

      expect(() =>
        service.reserve({
          carType: CarType.SEDAN,
          startDate: new Date('2026-12-01T10:00:00.000Z'),
          endDate: new Date('2026-12-01T09:00:00.000Z'),
        }),
      ).toThrow(InvalidBookingError);
    });

    it('rejects reservations with an invalid startDate', () => {
      const { service } = createService();

      expect(() =>
        service.reserve({
          carType: CarType.SEDAN,
          startDate: new Date('invalid'),
          endDate: new Date('2026-12-02T10:00:00.000Z'),
        }),
      ).toThrow(InvalidBookingError);
    });

    it('rejects reservations with an invalid endDate', () => {
      const { service } = createService();

      expect(() =>
        service.reserve({
          carType: CarType.SEDAN,
          startDate: new Date('2026-12-01T10:00:00.000Z'),
          endDate: new Date('invalid'),
        }),
      ).toThrow(InvalidBookingError);
    });

    it('rejects reservations with an unsupported CarType', () => {
      const { service } = createService();

      expect(() =>
        service.reserve({
          carType: 'Truck' as CarType,
          startDate: new Date('2026-12-01T10:00:00.000Z'),
          endDate: new Date('2026-12-02T10:00:00.000Z'),
        }),
      ).toThrow(InvalidBookingError);
    });
  });
});
