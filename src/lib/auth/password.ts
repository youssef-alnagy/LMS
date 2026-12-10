import "server-only";
import bcrypt from "bcryptjs";

const COST = 12;

/** Hashes a password with bcrypt (NFR-03). Plain-text passwords are never stored or logged. */
export function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, COST);
}

export function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}
