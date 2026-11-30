import { Clock } from '../interface/Clock.js';

/**
 * Production Clock implementation backed by the system clock.
 */
export class SystemClock implements Clock {
  public now(): Date {
    return new Date();
  }
}
