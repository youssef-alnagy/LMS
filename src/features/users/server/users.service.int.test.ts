import { beforeEach, describe, expect, it } from "vitest";
import { Language, UserRole, UserStatus } from "@/enums";
import { repo } from "@/lib/database/database";
import { resetDatabase } from "../../../../test/db";
import { updateProfileSchema } from "../users.schemas";
import { User } from "./user.entity";
import { usersService } from "./users.service";

async function createUser() {
  return (await repo(User)).save({
    fullName: "Test Member",
    email: "member@test.local",
    passwordHash: "x",
    phone: "+20 100 000 0000",
    role: UserRole.MEMBER,
    status: UserStatus.ACTIVE,
    preferredLanguage: Language.AR,
  });
}

beforeEach(resetDatabase);

describe("usersService.updateProfile", () => {
  it("updates phone and preferred language and returns the profile (ISO createdAt, no hash)", async () => {
    const user = await createUser();
    const profile = await usersService.updateProfile(
      user.id,
      updateProfileSchema.parse({ phone: "0100 111 2222", preferredLanguage: "en" }),
    );
    expect(profile).toMatchObject({ id: user.id, phone: "0100 111 2222", preferredLanguage: "en", role: "MEMBER" });
    expect(profile.createdAt).toBe(user.createdAt.toISOString());
    expect(JSON.stringify(profile)).not.toContain("passwordHash");
  });

  it("leaves the phone alone when only the language is sent, and clears it for an empty phone", async () => {
    const user = await createUser();
    await usersService.updateProfile(user.id, updateProfileSchema.parse({ preferredLanguage: "en" }));
    expect((await usersService.getProfile(user.id)).phone).toBe("+20 100 000 0000");
    await usersService.updateProfile(user.id, updateProfileSchema.parse({ phone: "" }));
    expect((await usersService.getProfile(user.id)).phone).toBeNull();
  });

  it("refuses other fields at the schema (role, status, name, email)", () => {
    for (const extra of [{ role: "ADMIN" }, { status: "ACTIVE" }, { fullName: "X" }, { email: "a@b.co" }]) {
      expect(updateProfileSchema.safeParse({ preferredLanguage: "en", ...extra }).success).toBe(false);
    }
  });
});
