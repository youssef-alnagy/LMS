/** Explicit, ordered migration registry (globs do not survive bundling). */
import { InitialSchema1796933600463 } from "./1796933600463-InitialSchema";
import { AddPasswordResetTokens1796934127771 } from "./1796934127771-AddPasswordResetTokens";

export const migrations = [InitialSchema1796933600463, AddPasswordResetTokens1796934127771];
