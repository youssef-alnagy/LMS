/**
 * Explicit registry of every TypeORM entity (glob patterns do not survive bundling).
 * This is the only module allowed to import every feature's entity (ARCHITECTURE §2.2).
 */
import { AuditLog } from "@/features/audit-log/server/audit-log.entity";
import { Author } from "@/features/authors/server/author.entity";
import { PasswordResetToken } from "@/features/auth/server/password-reset-token.entity";
import { Book } from "@/features/books/server/book.entity";
import { Category } from "@/features/categories/server/category.entity";
import { PolicySettings } from "@/features/policies/server/policy-settings.entity";
import { User } from "@/features/users/server/user.entity";

export const entities = [User, PolicySettings, PasswordResetToken, Category, Author, Book, AuditLog];
