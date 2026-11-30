import { describe, expect, it } from 'vitest';
import { InvalidBookingError } from '../../src/error/InvalidBookingError.js';
import { CLEANING_TIME_MS, DateRange } from '../../src/model/DateRange.js';

describe('DateRange', () => {
  describe('fromStartAndEnd', () => {
    it('creates a range from explicit start and end timestamps', () => {
      const start = new Date('2026-11-30T11:00:00.000Z');
      const end = new Date('2026-12-01T14:00:00.000Z');
      const range = DateRange.fromStartAndEnd(start, end);

      expect(range.start.toISOString()).toBe('2026-11-30T11:00:00.000Z');
      expect(range.end.toISOString()).toBe('2026-12-01T14:00:00.000Z');
    });

    it('isolates internal dates from external mutation via defensive copies', () => {
      const start = new Date('2026-12-01T10:00:00.000Z');
      const end = new Date('2026-12-02T10:00:00.000Z');
      const range = DateRange.fromStartAndEnd(start, end);

      start.setUTCFullYear(2030);
      end.setUTCFullYear(2031);
      range.start.setUTCFullYear(2035);
      range.end.setUTCFullYear(2036);

      expect(range.start.getUTCFullYear()).toBe(2026);
      expect(range.end.getUTCFullYear()).toBe(2026);
    });

    it('throws InvalidBookingError when startDate is invalid', () => {
      const validEnd = new Date('2026-12-01T10:00:00.000Z');
      expect(() =>
        DateRange.fromStartAndEnd(new Date('invalid'), validEnd),
      ).toThrow(InvalidBookingError);
    });

    it('throws InvalidBookingError when endDate is invalid', () => {
      const validStart = new Date('2026-12-01T10:00:00.000Z');
      expect(() =>
        DateRange.fromStartAndEnd(validStart, new Date('invalid')),
      ).toThrow(InvalidBookingError);
    });

    it('throws InvalidBookingError when endDate equals startDate', () => {
      const timestamp = new Date('2026-12-01T10:00:00.000Z');
      expect(() =>
        DateRange.fromStartAndEnd(timestamp, new Date(timestamp.getTime())),
      ).toThrow(InvalidBookingError);
    });

    it('throws InvalidBookingError when endDate is before startDate', () => {
      const start = new Date('2026-12-01T10:00:00.000Z');
      const earlier = new Date('2026-12-01T09:59:59.999Z');
      expect(() => DateRange.fromStartAndEnd(start, earlier)).toThrow(
        InvalidBookingError,
      );
    });
  });

  describe('overlapsWith', () => {
    it('treats adjacent half-open intervals without cleaning buffer as non-overlapping', () => {
      const first = DateRange.fromStartAndEnd(
        new Date('2026-12-01T10:00:00.000Z'),
        new Date('2026-12-01T12:00:00.000Z'),
      );
      const second = DateRange.fromStartAndEnd(
        new Date('2026-12-01T12:00:00.000Z'),
        new Date('2026-12-01T14:00:00.000Z'),
      );

      expect(first.overlapsWith(second, 0)).toBe(false);
      expect(second.overlapsWith(first, 0)).toBe(false);
    });

    it('allows a follow-up rental starting at the exact end of the 1-hour cleaning buffer', () => {
      const mondayBooking = DateRange.fromStartAndEnd(
        new Date('2026-11-30T11:00:00.000Z'),
        new Date('2026-12-01T14:00:00.000Z'),
      );
      const tuesday1500 = DateRange.fromStartAndEnd(
        new Date('2026-12-01T15:00:00.000Z'),
        new Date('2026-12-02T15:00:00.000Z'),
      );

      expect(mondayBooking.overlapsWith(tuesday1500)).toBe(false);
      expect(tuesday1500.overlapsWith(mondayBooking)).toBe(false);
    });

    it('detects overlap when a follow-up rental starts 1ms before the cleaning buffer ends', () => {
      const mondayBooking = DateRange.fromStartAndEnd(
        new Date('2026-11-30T11:00:00.000Z'),
        new Date('2026-12-01T14:00:00.000Z'),
      );
      const tuesday1459 = DateRange.fromStartAndEnd(
        new Date('2026-12-01T14:59:59.999Z'),
        new Date('2026-12-02T14:59:59.999Z'),
      );

      expect(mondayBooking.overlapsWith(tuesday1459)).toBe(true);
      expect(tuesday1459.overlapsWith(mondayBooking)).toBe(true);
    });

    it('detects overlap when a follow-up rental starts at the exact drop-off time', () => {
      const mondayBooking = DateRange.fromStartAndEnd(
        new Date('2026-11-30T11:00:00.000Z'),
        new Date('2026-12-01T14:00:00.000Z'),
      );
      const tuesday1400 = DateRange.fromStartAndEnd(
        new Date('2026-12-01T14:00:00.000Z'),
        new Date('2026-12-02T14:00:00.000Z'),
      );

      expect(mondayBooking.overlapsWith(tuesday1400)).toBe(true);
    });

    it('allows an earlier rental whose cleaning buffer finishes at the next booking start', () => {
      const existing = DateRange.fromStartAndEnd(
        new Date('2026-11-30T11:00:00.000Z'),
        new Date('2026-12-01T11:00:00.000Z'),
      );
      const endsAt1000 = DateRange.fromStartAndEnd(
        new Date('2026-11-30T08:00:00.000Z'),
        new Date('2026-11-30T10:00:00.000Z'),
      );

      expect(endsAt1000.overlapsWith(existing, CLEANING_TIME_MS)).toBe(false);
    });

    it('detects overlap when an earlier rental cleaning buffer extends past the next booking start', () => {
      const existing = DateRange.fromStartAndEnd(
        new Date('2026-11-30T11:00:00.000Z'),
        new Date('2026-12-01T11:00:00.000Z'),
      );
      const endsAt1030 = DateRange.fromStartAndEnd(
        new Date('2026-11-30T08:30:00.000Z'),
        new Date('2026-11-30T10:30:00.000Z'),
      );

      expect(endsAt1030.overlapsWith(existing, CLEANING_TIME_MS)).toBe(true);
    });

    it('detects overlap when another range starts inside this range', () => {
      const base = DateRange.fromStartAndEnd(
        new Date('2026-12-01T10:00:00.000Z'),
        new Date('2026-12-03T10:00:00.000Z'),
      );
      const startInside = DateRange.fromStartAndEnd(
        new Date('2026-12-02T10:00:00.000Z'),
        new Date('2026-12-04T10:00:00.000Z'),
      );

      expect(base.overlapsWith(startInside)).toBe(true);
    });

    it('detects overlap when another range ends inside this range', () => {
      const base = DateRange.fromStartAndEnd(
        new Date('2026-12-01T10:00:00.000Z'),
        new Date('2026-12-03T10:00:00.000Z'),
      );
      const endInside = DateRange.fromStartAndEnd(
        new Date('2026-11-30T10:00:00.000Z'),
        new Date('2026-12-02T10:00:00.000Z'),
      );

      expect(base.overlapsWith(endInside)).toBe(true);
    });

    it('detects overlap when another range completely encloses this range', () => {
      const base = DateRange.fromStartAndEnd(
        new Date('2026-12-01T10:00:00.000Z'),
        new Date('2026-12-03T10:00:00.000Z'),
      );
      const enclosing = DateRange.fromStartAndEnd(
        new Date('2026-11-30T00:00:00.000Z'),
        new Date('2026-12-05T00:00:00.000Z'),
      );

      expect(base.overlapsWith(enclosing)).toBe(true);
    });

    it('detects overlap when another range is completely enclosed by this range', () => {
      const base = DateRange.fromStartAndEnd(
        new Date('2026-12-01T10:00:00.000Z'),
        new Date('2026-12-03T10:00:00.000Z'),
      );
      const enclosed = DateRange.fromStartAndEnd(
        new Date('2026-12-02T00:00:00.000Z'),
        new Date('2026-12-02T12:00:00.000Z'),
      );

      expect(base.overlapsWith(enclosed)).toBe(true);
    });
  });
});
