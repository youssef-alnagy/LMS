/** Demo categories from data/02-categories.json, matched by name. Returns each name's id. */
import type { DataSource } from "typeorm";
import { Category } from "@/features/categories/server/category.entity";
import { CATEGORIES } from "./data";

/** Earlier demo seeds stored mixed "English (Arabic)" names; those rows are renamed once. */
const LEGACY_NAMES: Record<string, string> = {
  Programming: "Programming (البرمجة)",
  Fiction: "Fiction (روايات)",
  Science: "Science (العلوم)",
  History: "History (التاريخ)",
  Psychology: "Psychology (علم النفس)",
  Poetry: "Poetry (الشعر)",
};

export async function seedCategories(dataSource: DataSource): Promise<Map<string, number>> {
  const repo = dataSource.getRepository(Category);
  const ids = new Map<string, number>();
  let created = 0;
  for (const c of CATEGORIES) {
    const legacy = LEGACY_NAMES[c.name];
    if (legacy && !(await repo.existsBy({ name: c.name }))) {
      await repo.update({ name: legacy }, { name: c.name });
    }
    let row = await repo.findOneBy({ name: c.name });
    if (!row) {
      row = await repo.save(repo.create({ name: c.name, description: c.description }));
      created++;
    }
    ids.set(c.name, row.id);
  }
  console.log(`Demo categories: ${created} created.`);
  return ids;
}
