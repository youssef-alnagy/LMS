import type { DataSource } from "typeorm";
import { Language, UserRole, UserStatus } from "@/enums";
import { PolicySettings } from "@/features/policies/server/policy-settings.entity";
import { User } from "@/features/users/server/user.entity";
import { hashPassword } from "@/lib/auth/password";

/** Default policies (SRS Appendix A) and the first Admin account. Safe to run repeatedly. */
export async function seedBase(
  dataSource: DataSource,
  admin: { adminEmail: string; adminPassword: string },
): Promise<void> {
  const policies = dataSource.getRepository(PolicySettings);
  if (!(await policies.findOneBy({ id: 1 }))) {
    await policies.insert({ id: 1 });
    console.log("Created default policy settings.");
  }

  const users = dataSource.getRepository(User);
  const email = admin.adminEmail.trim().toLowerCase();
  if (!(await users.findOneBy({ email }))) {
    await users.insert({
      fullName: "System Administrator",
      email,
      passwordHash: await hashPassword(admin.adminPassword),
      role: UserRole.ADMIN,
      status: UserStatus.ACTIVE,
      preferredLanguage: Language.AR,
    });
    console.log(`Created admin ${email}.`);
  }
}
