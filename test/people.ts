import { Language, UserRole, UserStatus } from "@/enums";
import { repo } from "@/lib/database/database";
import { User } from "@/features/users/server/user.entity";

/** Inserts a user row directly (password hash is a placeholder; use the services for real hashing). */
export async function insertUser(
  overrides: Partial<Pick<User, "fullName" | "email" | "role" | "status" | "phone" | "preferredLanguage">> = {},
): Promise<User> {
  const users = await repo(User);
  const count = await users.count();
  return users.save(
    users.create({
      fullName: `User ${count + 1}`,
      email: `user${count + 1}@test.local`,
      passwordHash: "x",
      phone: null,
      role: UserRole.MEMBER,
      status: UserStatus.ACTIVE,
      preferredLanguage: Language.EN,
      ...overrides,
    }),
  );
}
