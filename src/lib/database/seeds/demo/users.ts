/**
 * Demo staff and members from data/01-users.json. Existing users (matched by email) are left as they
 * are. Demo credentials, besides the Admin from SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD:
 *   librarian@library.local   Librarian123   LIBRARIAN, ACTIVE
 *   member1@library.local     Member123      MEMBER, ACTIVE
 *   member2@library.local     Member123      MEMBER, ACTIVE
 *   pending@library.local     Member123      MEMBER, PENDING (awaiting approval, UC-09)
 * The other staff and members in 01-users.json use the same passwords.
 */
import type { DataSource } from "typeorm";
import { User } from "@/features/users/server/user.entity";
import { hashPassword } from "@/lib/auth/password";
import { USERS } from "./data";

export async function seedUsers(dataSource: DataSource): Promise<void> {
  const repo = dataSource.getRepository(User);
  let created = 0;
  for (const u of USERS) {
    if (await repo.existsBy({ email: u.email })) continue;
    await repo.insert({
      fullName: u.fullName,
      email: u.email,
      passwordHash: await hashPassword(u.password),
      role: u.role,
      status: u.status,
      preferredLanguage: u.language,
      phone: u.phone,
    });
    created++;
  }
  console.log(`Demo users: ${created} created.`);
}
