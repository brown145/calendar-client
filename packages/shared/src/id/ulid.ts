import { ulid } from "ulid";

/**
 * Generate a ULID (Universally Unique Lexicographically Sortable Identifier)
 * ULIDs are time-ordered and URL-safe, making them ideal for client-side IDs
 * that need to be stable and sortable.
 */
export function generateId(): string {
  return ulid();
}

/**
 * Validate that a string is a valid ULID format
 */
export function isValidId(id: string): boolean {
  return /^[0-7][0-9A-HJKMNP-TV-Z]{25}$/.test(id);
}
