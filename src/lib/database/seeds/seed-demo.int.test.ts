import { beforeEach, describe, expect, it } from "vitest";
import { getDataSource, resetDatabase } from "../../../../test/db";
import { seedDemo } from "./seed-demo";

const ISBN = "9780132350884"; // Clean Code

beforeEach(async () => {
  await resetDatabase();
});

describe("seedDemo", () => {
  it("is idempotent and refreshes cover_url / description of existing demo books by ISBN", async () => {
    const dataSource = await getDataSource();
    await seedDemo(dataSource);
    const count = async () => Number((await dataSource.query(`SELECT count(*) AS n FROM books`))[0].n);
    const before = await count();
    expect(before).toBeGreaterThan(0);
    const [original] = await dataSource.query(`SELECT description, cover_url FROM books WHERE isbn = $1`, [ISBN]);

    // Drift: a stale description and a cover that is no longer in the seed data.
    await dataSource.query(`UPDATE books SET description = 'stale', cover_url = 'https://old.example/x.jpg' WHERE isbn = $1`, [ISBN]);
    await dataSource.query(`UPDATE books SET total_copies = 9, available_copies = 9 WHERE isbn = $1`, [ISBN]);

    await seedDemo(dataSource);
    expect(await count()).toBe(before);
    const [after] = await dataSource.query(
      `SELECT description, cover_url, total_copies FROM books WHERE isbn = $1`,
      [ISBN],
    );
    expect(after.description).toBe(original.description);
    expect(after.cover_url).toBe(original.cover_url);
    expect(after.total_copies).toBe(9); // copies are never reset by the seed

    // A second run changes nothing.
    await seedDemo(dataSource);
    expect(await count()).toBe(before);
  });

  it("uses clean English category names and renames rows that carry the old mixed names", async () => {
    const dataSource = await getDataSource();
    await seedDemo(dataSource);
    const names = async () =>
      (await dataSource.query(`SELECT name FROM categories ORDER BY name`)).map((r: { name: string }) => r.name);
    expect(await names()).toEqual(["Fiction", "History", "Poetry", "Programming", "Psychology", "Science"]);

    const [{ id }] = await dataSource.query(`SELECT id FROM categories WHERE name = 'Programming'`);
    await dataSource.query(`UPDATE categories SET name = 'Programming (البرمجة)' WHERE id = $1`, [id]);
    await seedDemo(dataSource);
    expect(await names()).toEqual(["Fiction", "History", "Poetry", "Programming", "Psychology", "Science"]);
    const [renamed] = await dataSource.query(`SELECT id FROM categories WHERE name = 'Programming'`);
    expect(renamed.id).toBe(id); // renamed in place, not duplicated
  });
});
