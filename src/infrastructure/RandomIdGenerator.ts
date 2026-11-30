import { randomUUID } from 'node:crypto';
import { IdGenerator } from '../interface/IdGenerator.js';

/**
 * Production IdGenerator implementation using cryptographically random UUIDs.
 */
export class RandomIdGenerator implements IdGenerator {
  public generate(): string {
    return randomUUID();
  }
}
