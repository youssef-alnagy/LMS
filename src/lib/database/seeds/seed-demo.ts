/**
 * Demo data for the university demonstration (`npm run db:seed -- --demo`). Idempotent: categories
 * are matched by name, authors by name, books by ISBN and users by email; existing rows are left
 * untouched, so re-running never duplicates or resets anything. The one exception: an existing
 * demo book's `cover_url` and `description` are refreshed from this file when they differ, so
 * re-running `db:seed -- --demo` picks up new covers and texts.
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
  {
    name: "Programming (البرمجة)",
    description: "Software engineering, algorithms and programming languages.",
  },
  { name: "Fiction (روايات)", description: "Novels and short stories, classic and modern." },
  {
    name: "Science (العلوم)",
    description: "Physics, cosmology and biology for the general reader.",
  },
  { name: "History (التاريخ)", description: "World and Arab history, anthropology." },
  { name: "Psychology (علم النفس)", description: "Behaviour, decision making and the mind." },
  { name: "Poetry (الشعر)", description: "Arabic and world poetry." },
] as const;

const AUTHORS = {
  martin: {
    name: "Robert C. Martin",
    biography: "Software engineer and author known as Uncle Bob.",
  },
  hunt: { name: "Andrew Hunt", biography: "Co-author of The Pragmatic Programmer." },
  thomas: { name: "David Thomas", biography: "Co-author of The Pragmatic Programmer." },
  cormen: {
    name: "Thomas H. Cormen",
    biography: "Computer scientist, co-author of Introduction to Algorithms.",
  },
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
  /** `https://` URL or a local `/covers/…` file; leave out until a verified cover exists. */
  coverUrl?: string | null;
  /** Placeholder ISBN used by earlier demo seeds; existing rows are moved to the real edition. */
  previousIsbn?: string;
}

// Sources (checked 2026-12-11): covers in public/covers are the Open Library covers of these exact
// ISBNs, checked by eye against title and edition; English descriptions are the Open Library work
// descriptions (lightly trimmed, not reworded). The Arabic ISBNs are Open Library edition records
// (e.g. openlibrary.org/isbn/9789770915349); الأيام and عمارة يعقوبيان keep placeholder ISBNs because no
// edition could be verified, and the short Arabic summaries are plain subject descriptions.

const BOOKS: DemoBook[] = [
  {
    isbn: "9780132350884",
    title: "Clean Code",
    authors: ["martin"],
    category: 0,
    language: "en",
    year: 2008,
    publisher: "Prentice Hall",
    copies: 4,
    description: "A handbook of agile software craftsmanship.",
    coverUrl: "/covers/9780132350884.jpg",
  },
  {
    isbn: "9780135957059",
    title: "The Pragmatic Programmer",
    authors: ["hunt", "thomas"],
    category: 0,
    language: "en",
    year: 2019,
    publisher: "Addison-Wesley",
    copies: 3,
    description: "Your journey to mastery, 20th anniversary edition.",
    coverUrl: "/covers/9780135957059.jpg",
  },
  {
    isbn: "9780262046305",
    title: "Introduction to Algorithms",
    authors: ["cormen"],
    category: 0,
    language: "en",
    year: 2022,
    publisher: "MIT Press",
    copies: 2,
    description:
      'This book provides a comprehensive introduction to the modern study of computer algorithms. It presents many algorithms and covers them in considerable depth, yet makes their design and analysis accessible to all levels of readers. We have tried to keep explanations elementary without sacrificing depth of coverage or mathematical rigor. Each chapter presents an algorithm, a design technique, an application area, or a related topic. Algorithms are described in English and in a "pseudocode" designed to be readable by anyone who has done a little programming. Since we emphasize efficiency as a design criterion, we include careful analyses of the running times of all our algorithms. The text is intended primarily for use in undergraduate or graduate courses in algorithms or data structures.',
    coverUrl: "/covers/9780262046305.jpg",
  },
  {
    isbn: "9780201633610",
    title: "Design Patterns",
    authors: ["gamma"],
    category: 0,
    language: "en",
    year: 1994,
    publisher: "Addison-Wesley",
    copies: 2,
    description:
      "Four software designers present a catalog of simple and succinct solutions to commonly occurring design problems, using Smalltalk and C++ in example code. These 23 patterns allow designers to create more flexible, elegant, and ultimately reusable designs without having to rediscover the design solutions themselves. The authors begin by describing what patterns are and how they can help you design object-oriented software. They go on to systematically name, explain, evaluate, and catalog recurring designs in object-oriented systems.",
    coverUrl: "/covers/9780201633610.jpg",
  },
  {
    isbn: "9781593279509",
    title: "Eloquent JavaScript",
    authors: ["haverbeke"],
    category: 0,
    language: "en",
    year: 2018,
    publisher: "No Starch Press",
    copies: 3,
    description:
      "Eloquent JavaScript is a book providing an introduction to the JavaScript programming language and programming in general.",
    coverUrl: "/covers/9781593279509.jpg",
  },
  {
    isbn: "9780451524935",
    title: "1984",
    authors: ["orwell"],
    category: 1,
    language: "en",
    year: 1961,
    publisher: "Signet Classics",
    copies: 5,
    description:
      "One of the most celebrated classics of the twentieth century, this cautionary tale of a man trapped under the gaze of an authoritarian state is more relevant now than ever before. Winston Smith works in the Ministry of Truth-or Minitrue as it is called in Newspeak-where he alters newspapers and reports to follow the arbitrary dictates of Big Brother's propaganda. Beneath his outward conformity, however, Winston dreams of sharing his treasonable thoughts and breaking through the loneliness in which he lives. Thus, he takes his first dangerous steps, writing a diary of his doubts and then falling in love with a woman of the Party, the beautiful and brave Julia.",
    coverUrl: "/covers/9780451524935.jpg",
  },
  {
    isbn: "9780451526342",
    title: "Animal Farm",
    authors: ["orwell"],
    category: 1,
    language: "en",
    year: 1996,
    publisher: "Signet Classics",
    copies: 3,
    description:
      "Animal Farm is a brilliant political satire and a powerful and affecting story of revolutions and idealism, power and corruption. 'All animals are equal. But some animals are more equal than others.' Mr Jones of Manor Farm is so lazy and drunken that one day he forgets to feed his livestock. The ensuing rebellion under the leadership of the pigs Napoleon and Snowball leads to the animals taking over the farm. Vowing to eliminate the terrible inequities of the farmyard, the renamed Animal Farm is organised to benefit all who walk on four legs. But as time passes, the ideals of the rebellion are corrupted, then forgotten. And something new and unexpected emerges..",
    coverUrl: "/covers/9780451526342.jpg",
  },
  {
    isbn: "9780141439518",
    title: "Pride and Prejudice",
    authors: ["austen"],
    category: 1,
    language: "en",
    year: 2002,
    publisher: "Penguin Classics",
    copies: 2,
    description:
      "Pride and Prejudice is an 1813 novel of manners written by Jane Austen. The novel follows the character development of Elizabeth Bennet, the dynamic protagonist of the book who learns about the repercussions of hasty judgments and comes to appreciate the difference between superficial goodness and actual goodness.\n\nMr. Bennet, owner of the Longbourn estate in Hertfordshire, has five daughters, but his property is entailed and can only be passed to a male heir. His wife also lacks an inheritance, so his family faces becoming very poor upon his death. Thus, it is imperative that at least one of the girls marry well to support the others, which is a motivation that drives the plot.",
    coverUrl: "/covers/9780141439518.jpg",
  },
  {
    isbn: "9780061120084",
    title: "To Kill a Mockingbird",
    authors: ["lee"],
    category: 1,
    language: "en",
    year: 2006,
    publisher: "Harper Perennial",
    copies: 1,
    description:
      "One of the best-loved stories of all time, To Kill a Mockingbird has been translated into more than 40 languages, sold more than 30 million copies worldwide, served as the basis for an enormously popular motion picture, and voted one of the best novels of the 20th century by librarians across the United States. A gripping, heart-wrenching, and wholly remarkable tale of coming-of-age in a South poisoned by virulent prejudice, it views a world of great beauty and savage inequities through the eyes of a young girl, as her father -- a crusading local lawyer -- risks everything to defend a black man unjustly accused of a terrible crime.",
    coverUrl: "/covers/9780061120084.jpg",
  },
  {
    isbn: "9780385264662",
    title: "Palace Walk",
    authors: ["mahfouz"],
    category: 1,
    language: "en",
    year: 1990,
    publisher: "Anchor",
    copies: 2,
    description:
      "Palace Walk (Arabic: بين القصرين, romanized: Bayn al-Quṣrayn, lit. 'Between Two Palaces') is a novel by Nobel Prize winning Egyptian writer Naguib Mahfouz, and the first installment of Mahfouz's Cairo Trilogy. Originally published in 1956 with the title Bayn al-qasrayn, the book was then translated into English by William M. Hutchins and Olive Kenny, and then published by Doubleday (publisher) in 1990. The book's Arabic title translates into 'between two palaces'. The setting of the novel is Cairo around the time period of World War I. It begins in 1917, during World War I, and ends in 1919, the year of the Egyptian Revolution of 1919. The novel is written in a social realist style and reflects the social and political setting of Egypt in during 1917 to 1919.",
    coverUrl: "/covers/9780385264662.jpg",
  },
  {
    isbn: "9780385264761",
    title: "Midaq Alley",
    authors: ["mahfouz"],
    category: 1,
    language: "en",
    year: 1992,
    publisher: "Anchor",
    copies: 1,
    description:
      "Considered by many to be Naguib Mahfouz's best novel, Midaq Alley brings to life the residents of one of the hustling, teeming back alleys of Cairo in the 1940s. From Zaita the cripple-maker to Kirsha the cafe owner with a taste for young boys and hashish, from Abbas the barber who mistakes greed for love to Hamida who sells her soul to escape the alley, these characters vividly evoke the sights, sounds, and smells of Egypt's largest city. Long after one finishes reading, the smell of fresh bread lingers, as does the image of the men gathering at the cafe for their nightly ritual. Never has Nobel Prize-winner Mahfouz's talent for rich and luxurious storytelling been more evident than in Midaq Alley.",
    coverUrl: "/covers/9780385264761.jpg",
  },
  {
    isbn: "9780553380163",
    title: "A Brief History of Time",
    authors: ["hawking"],
    category: 2,
    language: "en",
    year: 1998,
    publisher: "Bantam",
    copies: 3,
    description:
      "Stephen Hawking's ‘A Brief History of Time has become an international publishing phenomenon. Translated into thirty languages, it has sold over ten million copies worldwide and lives on as a science book that continues to captivate and inspire new readers each year. When it was first published in 1988 the ideas discussed in it were at the cutting edge of what was then known about the universe. In the intervening twenty years there have been extraordinary advances in the technology of observing both the micro- and macro-cosmic world. Indeed, during that time cosmology and the theoretical sciences have entered a new golden age . Professor Hawking is one of the major scientists and thinkers to have contributed to this renaissance.",
    coverUrl: "/covers/9780553380163.jpg",
  },
  {
    isbn: "9780345539434",
    title: "Cosmos",
    authors: ["sagan"],
    category: 2,
    language: "en",
    year: 2013,
    publisher: "Ballantine Books",
    copies: 2,
    description:
      "This book is about science in its broadest human context, how science and civilization grew up together. It is the story of our long journey of discovery and the forces and individuals who helped to shape modern science, including Democritus, Hypatia, Kepler, Newton, Huygens, Champollion, Lowell and Humason. The book also explores spacecraft missions of discovery of the nearby planets, the research in the Library of ancient Alexandria, the human brain, Egyptian hieroglyphics, the origin of life, the death of the Sun, the evolution of galaxies and the origins of matter, suns and worlds. The author retraces the fifteen billion years of cosmic evolution that have transformed matter into life and consciousness, enabling the cosmos to wonder about itself. He considers the latest findings on life elsewhere and how we might communicate with the beings of other worlds.",
    coverUrl: "/covers/9780345539434.jpg",
  },
  {
    isbn: "9780062316110",
    title: "Sapiens: A Brief History of Humankind",
    authors: ["harari"],
    category: 3,
    language: "en",
    year: 2015,
    publisher: "Harper",
    copies: 4,
    description:
      "From a renowned historian comes a groundbreaking narrative of humanity’s creation and evolution—a #1 international bestseller—that explores the ways in which biology and history have defined us and enhanced our understanding of what it means to be “human.”\n\nOne hundred thousand years ago, at least six different species of humans inhabited Earth. Yet today there is only one—homo sapiens. What happened to the others? And what may happen to us?\n\nMost books about the history of humanity pursue either a historical or a biological approach, but Dr. Yuval Noah Harari breaks the mold with this highly original book that begins about 70,000 years ago with the appearance of modern cognition.",
    coverUrl: "/covers/9780062316110.jpg",
  },
  {
    isbn: "9780374533557",
    title: "Thinking, Fast and Slow",
    authors: ["kahneman"],
    category: 4,
    language: "en",
    year: 2013,
    publisher: "Farrar, Straus and Giroux",
    copies: 2,
    description:
      "In his mega bestseller, Thinking, Fast and Slow, Daniel Kahneman, world-famous psychologist and winner of the Nobel Prize in Economics, takes us on a groundbreaking tour of the mind and explains the two systems that drive the way we think.\n\nSystem 1 is fast, intuitive, and emotional; System 2 is slower, more deliberative, and more logical. The impact of overconfidence on corporate strategies, the difficulties of predicting what will make us happy in the future, the profound effect of cognitive biases on everything from playing the stock market to planning our next vacation―each of these can be understood only by knowing how the two systems shape our judgments and decisions.\n\nEngaging the reader in a lively conversation about how we think, Kahneman reveals where we can and cannot trust our intuitions and how we can tap into the benefits of slow thinking.",
    coverUrl: "/covers/9780374533557.jpg",
  },
  {
    isbn: "9789770915349",
    previousIsbn: "9789771430070",
    title: "أولاد حارتنا",
    authors: ["mahfouz"],
    category: 1,
    language: "ar",
    year: 2019,
    publisher: "دار الشروق",
    copies: 3,
    description: "رواية رمزية عن تاريخ الإنسان في حارة قاهرية.",
    coverUrl: "/covers/9789770915349.jpg",
  },
  {
    isbn: "9789770915899",
    previousIsbn: "9789771430148",
    title: "ثرثرة فوق النيل",
    authors: ["mahfouz"],
    category: 1,
    language: "ar",
    year: 2007,
    publisher: "دار الشروق",
    copies: 2,
    description: "رواية عن جماعة من المثقفين على عوّامة في النيل.",
  },
  {
    isbn: "9789771430216",
    title: "الأيام",
    authors: ["taha"],
    category: 1,
    language: "ar",
    year: 1929,
    publisher: "دار المعارف",
    copies: 4,
    description: "السيرة الذاتية لعميد الأدب العربي.",
  },
  {
    isbn: "9789973381897",
    previousIsbn: "9789771430285",
    title: "رجال في الشمس",
    authors: ["kanafani"],
    category: 1,
    language: "ar",
    year: 2013,
    publisher: "دار صامد",
    copies: 2,
    description: "رواية قصيرة عن اللجوء والمنفى.",
  },
  {
    isbn: "9789771430353",
    title: "عمارة يعقوبيان",
    authors: ["aswany"],
    category: 1,
    language: "ar",
    year: 2002,
    publisher: "مكتبة مدبولي",
    copies: 5,
    description: "رواية عن سكان عمارة في وسط القاهرة.",
  },
  {
    isbn: "9789953432540",
    previousIsbn: "9789771430421",
    title: "مقدمة ابن خلدون",
    authors: ["khaldun"],
    category: 3,
    language: "ar",
    year: 2014,
    publisher: "المكتبة العصرية",
    copies: 1,
    description: "المقدمة في فلسفة التاريخ وعلم العمران.",
    coverUrl: "/covers/9789953432540.jpg",
  },
  {
    isbn: "9781855134966",
    previousIsbn: "9789771430490",
    title: "جدارية",
    authors: ["darwish"],
    category: 5,
    language: "ar",
    year: 2000,
    publisher: "رياض الريس",
    copies: 2,
    description: "قصيدة طويلة عن الحياة والموت.",
  },
  {
    isbn: "9789770930816",
    previousIsbn: "9789771430568",
    title: "الثلاثية: بين القصرين",
    authors: ["mahfouz"],
    category: 1,
    language: "ar",
    year: 2020,
    publisher: "دار الشروق",
    copies: 3,
    description: "الجزء الأول من ثلاثية القاهرة.",
    coverUrl: "/covers/9789770930816.jpg",
  },
];

const USERS = [
  {
    fullName: "Layla Hassan",
    email: "librarian@library.local",
    password: "Librarian123",
    role: UserRole.LIBRARIAN,
    status: UserStatus.ACTIVE,
    language: Language.EN,
  },
  {
    fullName: "Omar Khalil",
    email: "member1@library.local",
    password: "Member123",
    role: UserRole.MEMBER,
    status: UserStatus.ACTIVE,
    language: Language.AR,
  },
  {
    fullName: "Sara Mansour",
    email: "member2@library.local",
    password: "Member123",
    role: UserRole.MEMBER,
    status: UserStatus.ACTIVE,
    language: Language.EN,
  },
  {
    fullName: "Youssef Adel",
    email: "pending@library.local",
    password: "Member123",
    role: UserRole.MEMBER,
    status: UserStatus.PENDING,
    language: Language.AR,
  },
];

export async function seedDemo(dataSource: DataSource): Promise<void> {
  const created = { users: 0, categories: 0, authors: 0, books: 0, refreshed: 0 };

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
      row = await categoryRepo.save(
        categoryRepo.create({ name: c.name, description: c.description }),
      );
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
    if (!isValidIsbn(b.isbn))
      throw new Error(`Demo book "${b.title}" has an invalid ISBN ${b.isbn}`);
    const existing =
      (await bookRepo.findOneBy({ isbn: b.isbn })) ??
      (b.previousIsbn ? await bookRepo.findOneBy({ isbn: b.previousIsbn }) : null);
    if (existing) {
      // Refresh edition and presentation fields only (idempotent); copies, authors and the rest stay untouched.
      const refresh = {
        isbn: b.isbn,
        publisher: b.publisher,
        publicationYear: b.year,
        coverUrl: b.coverUrl ?? null,
        description: b.description,
      };
      const changed = (Object.keys(refresh) as (keyof typeof refresh)[]).some(
        (key) => existing[key] !== refresh[key],
      );
      if (changed) {
        await bookRepo.update({ id: existing.id }, refresh);
        created.refreshed++;
      }
      continue;
    }
    await booksService.createBook({
      title: b.title,
      isbn: b.isbn,
      authorIds: b.authors.map((key) => authorIds.get(key) as number),
      categoryId: categoryIds[b.category] as number,
      publisher: b.publisher,
      publicationYear: b.year,
      language: b.language,
      description: b.description,
      coverUrl: b.coverUrl ?? null,
      totalCopies: b.copies,
    });
    created.books++;
  }

  console.log(
    `Demo data: ${created.users} users, ${created.categories} categories, ${created.authors} authors, ${created.books} books created, ${created.refreshed} refreshed.`,
  );
}
