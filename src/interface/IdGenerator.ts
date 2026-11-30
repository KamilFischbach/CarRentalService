/**
 * Abstraction for generating unique reservation identifiers.
 */
export interface IdGenerator {
  generate(): string;
}
