/**
 * Demo data for the university demonstration (`npm run db:seed -- --demo`). Idempotent: categories
 * are matched by name, authors by name, books by ISBN and users by email; existing rows are left
 * untouched, so re-running never duplicates or resets anything.
 *
 * Demo credentials (in addition to the Admin from SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD):
 *   librarian@library.local   Librarian123   LIBRARIAN, ACTIVE
 *   member1@library.local     Member123      MEMBER, ACTIVE
 *   member2@library.local     Member123      MEMBER, ACTIVE
 *   pending@library.local     Member123      MEMBER, PENDING (awaiting approval, UC-09)
 *
 * ISBNs: English-edition titles use their published ISBN-13. The Arabic-edition ISBNs (prefix
 * 978-977, Egypt) are format-valid placeholders with correct check digits, not the editions'
 * printed numbers. Loans, reservations and fines demo data arrive with their phases.
 */
import type { DataSource } from "typeorm";
import { Language, UserRole, UserStatus } from "@/enums";
import { Author } from "@/features/authors/server/author.entity";
import { isValidIsbn } from "@/features/books/isbn";
import { Book } from "@/features/books/server/book.entity";
import { booksService } from "@/features/books/server/books.service";
import { Category } from "@/features/categories/server/category.entity";
import { User } from "@/features/users/server/user.entity";
import { hashPassword } from "@/lib/auth/password";

const CATEGORIES = [
  { name: "Programming (البرمجة)", description: "Software engineering, algorithms and programming languages." },
  { name: "Fiction (روايات)", description: "Novels and short stories, classic and modern." },
  { name: "Science (العلوم)", description: "Physics, cosmology and biology for the general reader." },
  { name: "History (التاريخ)", description: "World and Arab history, anthropology." },
  { name: "Psychology (علم النفس)", description: "Behaviour, decision making and the mind." },
  { name: "Poetry (الشعر)", description: "Arabic and world poetry." },
] as const;

const AUTHORS = {
  martin: { name: "Robert C. Martin", biography: "Software engineer and author known as Uncle Bob." },
  hunt: { name: "Andrew Hunt", biography: "Co-author of The Pragmatic Programmer." },
  thomas: { name: "David Thomas", biography: "Co-author of The Pragmatic Programmer." },
  cormen: { name: "Thomas H. Cormen", biography: "Computer scientist, co-author of Introduction to Algorithms." },
  gamma: { name: "Erich Gamma", biography: "Co-author of Design Patterns (the Gang of Four)." },
  haverbeke: { name: "Marijn Haverbeke", biography: "Author of Eloquent JavaScript." },
  orwell: { name: "George Orwell", biography: "English novelist and essayist." },
  austen: { name: "Jane Austen", biography: "English novelist of the Regency era." },
  lee: { name: "Harper Lee", biography: "American novelist." },
  hawking: { name: "Stephen Hawking", biography: "Theoretical physicist and cosmologist." },
  sagan: { name: "Carl Sagan", biography: "Astronomer and science communicator." },
  harari: { name: "Yuval Noah Harari", biography: "Historian and author of Sapiens." },
  kahneman: { name: "Daniel Kahneman", biography: "Psychologist and Nobel laureate in economics." },
  mahfouz: { name: "نجيب محفوظ", biography: "روائي مصري حاصل على جائزة نوبل للآداب عام 1988." },
  taha: { name: "طه حسين", biography: "أديب ومفكر مصري لُقّب بعميد الأدب العربي." },
  kanafani: { name: "غسان كنفاني", biography: "روائي وصحفي فلسطيني." },
  khaldun: { name: "ابن خلدون", biography: "مؤرخ وعالم اجتماع عربي، صاحب المقدمة." },
  aswany: { name: "علاء الأسواني", biography: "روائي وطبيب أسنان مصري." },
  darwish: { name: "محمود درويش", biography: "شاعر فلسطيني، من أبرز شعراء العربية المعاصرين." },
} as const;
type AuthorKey = keyof typeof AUTHORS;

interface DemoBook {
  isbn: string;
  title: string;
  authors: AuthorKey[];
  category: number; // index in CATEGORIES
  language: "ar" | "en";
  year: number;
  publisher: string;
  copies: number;
  description: string;
}

const BOOKS: DemoBook[] = [
  { isbn: "9780132350884", title: "Clean Code", authors: ["martin"], category: 0, language: "en", year: 2008, publisher: "Prentice Hall", copies: 4, description: "A handbook of agile software craftsmanship." },
  { isbn: "9780135957059", title: "The Pragmatic Programmer", authors: ["hunt", "thomas"], category: 0, language: "en", year: 2019, publisher: "Addison-Wesley", copies: 3, description: "Your journey to mastery, 20th anniversary edition." },
  { isbn: "9780262046305", title: "Introduction to Algorithms", authors: ["cormen"], category: 0, language: "en", year: 2022, publisher: "MIT Press", copies: 2, description: "The standard university text on algorithms, fourth edition." },
  { isbn: "9780201633610", title: "Design Patterns", authors: ["gamma"], category: 0, language: "en", year: 1994, publisher: "Addison-Wesley", copies: 2, description: "Elements of reusable object-oriented software." },
  { isbn: "9781593279509", title: "Eloquent JavaScript", authors: ["haverbeke"], category: 0, language: "en", year: 2018, publisher: "No Starch Press", copies: 3, description: "A modern introduction to programming." },
  { isbn: "9780451524935", title: "1984", authors: ["orwell"], category: 1, language: "en", year: 1961, publisher: "Signet Classics", copies: 5, description: "Dystopian novel of surveillance and control." },
  { isbn: "9780451526342", title: "Animal Farm", authors: ["orwell"], category: 1, language: "en", year: 1996, publisher: "Signet Classics", copies: 3, description: "A satirical allegory of power." },
  { isbn: "9780141439518", title: "Pride and Prejudice", authors: ["austen"], category: 1, language: "en", year: 2002, publisher: "Penguin Classics", copies: 2, description: "The classic comedy of manners." },
  { isbn: "9780061120084", title: "To Kill a Mockingbird", authors: ["lee"], category: 1, language: "en", year: 2006, publisher: "Harper Perennial", copies: 1, description: "A novel of justice and childhood in the American South." },
  { isbn: "9780385264662", title: "Palace Walk", authors: ["mahfouz"], category: 1, language: "en", year: 1990, publisher: "Anchor", copies: 2, description: "English translation of the first volume of the Cairo Trilogy." },
  { isbn: "9780385264761", title: "Midaq Alley", authors: ["mahfouz"], category: 1, language: "en", year: 1992, publisher: "Anchor", copies: 1, description: "English translation of the novel of a Cairo alley." },
  { isbn: "9780553380163", title: "A Brief History of Time", authors: ["hawking"], category: 2, language: "en", year: 1998, publisher: "Bantam", copies: 3, description: "From the Big Bang to black holes." },
  { isbn: "9780345539434", title: "Cosmos", authors: ["sagan"], category: 2, language: "en", year: 2013, publisher: "Ballantine Books", copies: 2, description: "A personal voyage through the universe." },
  { isbn: "9780062316110", title: "Sapiens: A Brief History of Humankind", authors: ["harari"], category: 3, language: "en", year: 2015, publisher: "Harper", copies: 4, description: "How Homo sapiens came to dominate the planet." },
  { isbn: "9780374533557", title: "Thinking, Fast and Slow", authors: ["kahneman"], category: 4, language: "en", year: 2013, publisher: "Farrar, Straus and Giroux", copies: 2, description: "The two systems that drive the way we think." },
  { isbn: "9789771430070", title: "أولاد حارتنا", authors: ["mahfouz"], category: 1, language: "ar", year: 2006, publisher: "دار الشروق", copies: 3, description: "رواية رمزية عن تاريخ الإنسان في حارة قاهرية." },
  { isbn: "9789771430148", title: "ثرثرة فوق النيل", authors: ["mahfouz"], category: 1, language: "ar", year: 1966, publisher: "مكتبة مصر", copies: 2, description: "رواية عن جماعة من المثقفين على عوّامة في النيل." },
  { isbn: "9789771430216", title: "الأيام", authors: ["taha"], category: 1, language: "ar", year: 1929, publisher: "دار المعارف", copies: 4, description: "السيرة الذاتية لعميد الأدب العربي." },
  { isbn: "9789771430285", title: "رجال في الشمس", authors: ["kanafani"], category: 1, language: "ar", year: 1963, publisher: "مؤسسة الأبحاث العربية", copies: 2, description: "رواية قصيرة عن اللجوء والمنفى." },
  { isbn: "9789771430353", title: "عمارة يعقوبيان", authors: ["aswany"], category: 1, language: "ar", year: 2002, publisher: "مكتبة مدبولي", copies: 5, description: "رواية عن سكان عمارة في وسط القاهرة." },
  { isbn: "9789771430421", title: "مقدمة ابن خلدون", authors: ["khaldun"], category: 3, language: "ar", year: 2004, publisher: "دار الفكر", copies: 1, description: "المقدمة في فلسفة التاريخ وعلم العمران." },
  { isbn: "9789771430490", title: "جدارية", authors: ["darwish"], category: 5, language: "ar", year: 2000, publisher: "رياض الريس", copies: 2, description: "قصيدة طويلة عن الحياة والموت." },
  { isbn: "9789771430568", title: "الثلاثية: بين القصرين", authors: ["mahfouz"], category: 1, language: "ar", year: 1956, publisher: "مكتبة مصر", copies: 3, description: "الجزء الأول من ثلاثية القاهرة." },
];

const USERS = [
  { fullName: "Layla Hassan", email: "librarian@library.local", password: "Librarian123", role: UserRole.LIBRARIAN, status: UserStatus.ACTIVE, language: Language.EN },
  { fullName: "Omar Khalil", email: "member1@library.local", password: "Member123", role: UserRole.MEMBER, status: UserStatus.ACTIVE, language: Language.AR },
  { fullName: "Sara Mansour", email: "member2@library.local", password: "Member123", role: UserRole.MEMBER, status: UserStatus.ACTIVE, language: Language.EN },
  { fullName: "Youssef Adel", email: "pending@library.local", password: "Member123", role: UserRole.MEMBER, status: UserStatus.PENDING, language: Language.AR },
];

export async function seedDemo(dataSource: DataSource): Promise<void> {
  const created = { users: 0, categories: 0, authors: 0, books: 0 };

  const users = dataSource.getRepository(User);
  for (const u of USERS) {
    if (await users.existsBy({ email: u.email })) continue;
    await users.insert({
      fullName: u.fullName,
      email: u.email,
      passwordHash: await hashPassword(u.password),
      role: u.role,
      status: u.status,
      preferredLanguage: u.language,
    });
    created.users++;
  }

  const categoryRepo = dataSource.getRepository(Category);
  const categoryIds: number[] = [];
  for (const c of CATEGORIES) {
    let row = await categoryRepo.findOneBy({ name: c.name });
    if (!row) {
      row = await categoryRepo.save(categoryRepo.create({ name: c.name, description: c.description }));
      created.categories++;
    }
    categoryIds.push(row.id);
  }

  const authorRepo = dataSource.getRepository(Author);
  const authorIds = new Map<AuthorKey, number>();
  for (const [key, a] of Object.entries(AUTHORS) as [AuthorKey, (typeof AUTHORS)[AuthorKey]][]) {
    let row = await authorRepo.findOneBy({ name: a.name });
    if (!row) {
      row = await authorRepo.save(authorRepo.create({ name: a.name, biography: a.biography }));
      created.authors++;
    }
    authorIds.set(key, row.id);
  }

  const bookRepo = dataSource.getRepository(Book);
  for (const b of BOOKS) {
    if (!isValidIsbn(b.isbn)) throw new Error(`Demo book "${b.title}" has an invalid ISBN ${b.isbn}`);
    if (await bookRepo.existsBy({ isbn: b.isbn })) continue;
    await booksService.createBook({
      title: b.title,
      isbn: b.isbn,
      authorIds: b.authors.map((key) => authorIds.get(key) as number),
      categoryId: categoryIds[b.category] as number,
      publisher: b.publisher,
      publicationYear: b.year,
      language: b.language,
      description: b.description,
      totalCopies: b.copies,
    });
    created.books++;
  }

  console.log(
    `Demo data: ${created.users} users, ${created.categories} categories, ${created.authors} authors, ${created.books} books created.`,
  );
}
