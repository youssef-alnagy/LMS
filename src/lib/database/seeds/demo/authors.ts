/**
 * Demo authors from data/03-authors.json, matched by name. An existing author's profile is refreshed
 * when it differs, so re-running picks up corrected texts. Returns each author key's id.
 */
import type { DataSource } from "typeorm";
import { Author } from "@/features/authors/server/author.entity";
import { AUTHORS } from "./data";
import type { AuthorKey, DemoAuthor } from "./types";

export async function seedAuthors(dataSource: DataSource): Promise<Map<AuthorKey, number>> {
  const repo = dataSource.getRepository(Author);
  const ids = new Map<AuthorKey, number>();
  let created = 0;
  let refreshed = 0;
  for (const [key, { name, ...profile }] of Object.entries(AUTHORS) as [AuthorKey, DemoAuthor][]) {
    let row = await repo.findOneBy({ name });
    if (!row) {
      row = await repo.save(repo.create({ name, ...profile }));
      created++;
    } else if (
      (Object.keys(profile) as (keyof typeof profile)[]).some((k) => row?.[k] !== profile[k])
    ) {
      await repo.update({ id: row.id }, profile);
      refreshed++;
    }
    ids.set(key, row.id);
  }
  console.log(`Demo authors: ${created} created, ${refreshed} refreshed.`);
  return ids;
}
