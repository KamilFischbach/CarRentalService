/**
 * Abstraction for retrieving the current time, enabling deterministic unit tests.
 */
export interface Clock {
  now(): Date;
}
