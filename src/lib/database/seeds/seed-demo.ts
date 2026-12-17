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
 * More staff and members (Librarian123 / Member123) are listed in seed-demo-data.ts.
 *
 * ISBNs are the editions' published ISBN-13s (two Arabic titles keep placeholders, see the note
 * above BOOKS); covers in `public/covers/<isbn>.jpg` match their ISBNs. The extra users,
 * categories, authors and books in seed-demo-data.ts are seeded after these lists.
 * Loans, reservations and fines come from seed-circulation.ts, which run-seed.ts calls after this.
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
import { EXTRA_AUTHORS, EXTRA_BOOKS, EXTRA_CATEGORIES, EXTRA_USERS } from "./seed-demo-data";

const CATEGORIES = [
  {
    name: "Programming",
    description: "Software engineering, algorithms and programming languages.",
  },
  { name: "Fiction", description: "Novels and short stories, classic and modern." },
  {
    name: "Science",
    description: "Physics, cosmology and biology for the general reader.",
  },
  { name: "History", description: "World and Arab history, anthropology." },
  { name: "Psychology", description: "Behaviour, decision making and the mind." },
  { name: "Poetry", description: "Arabic and world poetry." },
] as const;

/** Previous mixed-language demo names → the clean English names (the category entity has a single name). */
const LEGACY_CATEGORY_NAMES: Record<string, string> = {
  Programming: "Programming (البرمجة)",
  Fiction: "Fiction (روايات)",
  Science: "Science (العلوم)",
  History: "History (التاريخ)",
  Psychology: "Psychology (علم النفس)",
  Poetry: "Poetry (الشعر)",
};

const AUTHORS = {
  martin: {
    name: "Robert C. Martin",
    biography: "Robert C. Martin, known as \"Uncle Bob\", is an American software engineer, instructor and author. He was a signatory of the Agile Manifesto in 2001 and was the first chairman of the Agile Alliance. His books include Clean Code (2009) and Clean Architecture (2017).",
    achievements: "Signatory of the Agile Manifesto (2001)\nFirst chairman of the Agile Alliance\nClean Code: A Handbook of Agile Software Craftsmanship (2009)\nClean Architecture (2017)",
    nationality: "American",
    birthYear: 1952,
    deathYear: null,
  },
  hunt: {
    name: "Andrew Hunt",
    biography: "Andy Hunt is an American computer programmer and author. He co-wrote The Pragmatic Programmer (1999) with David Thomas and is one of the 17 original authors of the Agile Manifesto. With Thomas he founded the Pragmatic Bookshelf, a series of books for software developers.",
    achievements: "Co-author of The Pragmatic Programmer (1999), with David Thomas\nOne of the 17 original authors of the Agile Manifesto\nCo-founded the Pragmatic Bookshelf with David Thomas",
    nationality: "American",
    birthYear: null,
    deathYear: null,
  },
  thomas: {
    name: "David Thomas",
    biography: "Dave Thomas is a British computer programmer, author and editor who moved to the United States in 1994. With Andy Hunt he co-authored The Pragmatic Programmer and runs The Pragmatic Bookshelf publishing company. He has also written about the Ruby language, including Programming Ruby (2000) with Hunt.",
    achievements: "Co-author of The Pragmatic Programmer (1999), with Andrew Hunt\nCo-founded the Pragmatic Bookshelf with Andy Hunt\nCo-author of Programming Ruby (2000), with Andrew Hunt",
    nationality: "British",
    birthYear: null,
    deathYear: null,
  },
  cormen: {
    name: "Thomas H. Cormen",
    biography: "Thomas H. Cormen is an American computer scientist and emeritus professor of computer science at Dartmouth College, where he was chair of the computer science department. He is a co-author, with Charles Leiserson, Ron Rivest and Cliff Stein, of Introduction to Algorithms, a standard textbook first published in 1990. He has also served in the New Hampshire House of Representatives since 2022.",
    achievements: "Co-author of Introduction to Algorithms (first edition 1990), with Leiserson, Rivest and Stein\nEmeritus professor of computer science, Dartmouth College\nMember of the New Hampshire House of Representatives (from December 2022)",
    nationality: "American",
    birthYear: null,
    deathYear: null,
  },
  gamma: {
    name: "Erich Gamma",
    biography: "Erich Gamma is a Swiss computer scientist and one of the four co-authors of Design Patterns: Elements of Reusable Object-Oriented Software, known as the \"Gang of Four\" book. He co-wrote the JUnit testing framework with Kent Beck and led the team developing Eclipse's Java Development Tools. He joined Microsoft in 2011 and leads a development lab in Zürich.",
    achievements: "Co-author of Design Patterns (the \"Gang of Four\" book)\nCo-wrote the JUnit testing framework with Kent Beck\nDahl–Nygaard Prize (2006)\nACM SIGSOFT Outstanding Research Award (2010)",
    nationality: "Swiss",
    birthYear: 1961,
    deathYear: null,
  },
  haverbeke: {
    name: "Marijn Haverbeke",
    biography: "Marijn Haverbeke is a programmer who works on open-source software for the web. His listed projects include CodeMirror, a code editor component for the web, ProseMirror, a rich-text editor, and Acorn, a JavaScript parsing library. He is also the author of Eloquent JavaScript, an online JavaScript textbook.",
    achievements: "Author of Eloquent JavaScript, an online JavaScript textbook\nProjects include CodeMirror, a code editor component for the web\nProjects include Acorn, a JavaScript parsing library",
    nationality: null,
    birthYear: null,
    deathYear: null,
  },
  orwell: {
    name: "George Orwell",
    biography: "George Orwell, born Eric Arthur Blair, was an English novelist, poet, essayist, journalist and critic. His works include Down and Out in Paris and London (1933), Homage to Catalonia (1938), Animal Farm (1945) and Nineteen Eighty-Four (1949). The Orwell Prize is named after him.",
    achievements: "Animal Farm (1945)\nNineteen Eighty-Four (1949)\nHomage to Catalonia (1938)",
    nationality: "English",
    birthYear: 1903,
    deathYear: 1950,
  },
  austen: {
    name: "Jane Austen",
    biography: "Jane Austen was an English novelist who lived from 1775 to 1817. Her novels include Sense and Sensibility (1811), Pride and Prejudice (1813), Mansfield Park (1814) and Emma (1815). Critics praise her social commentary, wit and irony, and she was the first English novelist to use free indirect speech extensively.",
    achievements: "Sense and Sensibility (1811) and Pride and Prejudice (1813)\nMansfield Park (1814) and Emma (1815)\nNorthanger Abbey and Persuasion, published posthumously in 1817",
    nationality: "English",
    birthYear: 1775,
    deathYear: 1817,
  },
  lee: {
    name: "Harper Lee",
    biography: "Harper Lee was an American novelist born in Monroeville, Alabama. Her novel To Kill a Mockingbird (1960) won the Pulitzer Prize for Fiction in 1961. Her earlier draft Go Set a Watchman was published in 2015.",
    achievements: "Pulitzer Prize for Fiction (1961) for To Kill a Mockingbird\nPresidential Medal of Freedom (2007)\nNational Medal of Arts (2010)",
    nationality: "American",
    birthYear: 1926,
    deathYear: 2016,
  },
  hawking: {
    name: "Stephen Hawking",
    biography: "Stephen Hawking was an English theoretical physicist born in Oxford. He worked on the large-scale structure of space-time with George Ellis (1973), and in 1974 predicted that black holes emit radiation, known as Hawking radiation. His popular book A Brief History of Time (1988) became a bestseller.",
    achievements: "Hawking radiation, theoretical prediction (1974)\nA Brief History of Time (1988), a popular science bestseller\nWolf Prize (1988)\nPresidential Medal of Freedom (2009)",
    nationality: "English",
    birthYear: 1942,
    deathYear: 2018,
  },
  sagan: {
    name: "Carl Sagan",
    biography: "Carl Sagan was an American scientist and writer known for popular science. His 1980 documentary series Cosmos: A Personal Voyage is among his best-known works, and his book The Dragons of Eden won the Pulitzer Prize for General Nonfiction in 1978. His other works include the novel Contact and The Demon-Haunted World.",
    achievements: "Pulitzer Prize for General Nonfiction (1978) for The Dragons of Eden\nCosmos: A Personal Voyage, documentary series (1980)\nCarl Sagan Award for Public Understanding of Science (1993)",
    nationality: "American",
    birthYear: 1934,
    deathYear: 1996,
  },
  harari: {
    name: "Yuval Noah Harari",
    biography: "Yuval Noah Harari, born in 1976, is an Israeli medievalist, military historian and public intellectual. He is known for Sapiens: A Brief History of Humankind (2011), Homo Deus (2016) and 21 Lessons for the 21st Century (2018). He received the Polonsky Prize for Creativity and Originality in 2009 and 2012.",
    achievements: "Sapiens: A Brief History of Humankind (2011)\nPolonsky Prize for Creativity and Originality (2009 and 2012)\nMoncado Award, Society for Military History (2011)",
    nationality: "Israeli",
    birthYear: 1976,
    deathYear: null,
  },
  kahneman: {
    name: "Daniel Kahneman",
    biography: "Daniel Kahneman was an Israeli-American psychologist known for his research with Amos Tversky on judgment and decision-making under uncertainty. He received the Nobel Memorial Prize in Economic Sciences in 2002. His book Thinking, Fast and Slow was published in 2011, and he died in 2024.",
    achievements: "Nobel Memorial Prize in Economic Sciences (2002)\nJudgment Under Uncertainty: Heuristics and Biases (1982, with Slovic and Tversky)\nThinking, Fast and Slow (2011)",
    nationality: "Israeli-American",
    birthYear: 1934,
    deathYear: 2024,
  },
  mahfouz: {
    name: "نجيب محفوظ",
    biography: "نجيب محفوظ كاتب وروائي مصري وُلد في القاهرة في 11 ديسمبر 1911، وتوفي في 30 أغسطس 2006. من أعماله الثلاثية (1956–1957) و«أولاد حارتنا» (1959) و«اللص والكلاب» (1961). فاز بجائزة نوبل في الأدب عام 1988، وكان أول أديب مصري وعربي ينالها.",
    achievements: "جائزة نوبل في الأدب (1988)، وهو أول أديب مصري وعربي يفوز بها\nالثلاثية (1956–1957)\nأولاد حارتنا (1959)",
    nationality: "مصري",
    birthYear: 1911,
    deathYear: 2006,
  },
  taha: {
    name: "طه حسين",
    biography: "طه حسين أديب وناقد مصري، وُلد في 14 نوفمبر 1889 وتوفي في 28 أكتوبر 1973. ألّف «في الشعر الجاهلي» (1926) و«مستقبل الثقافة في مصر» (1938)، وشغل عمادة كلية الآداب بجامعة القاهرة ومنصب وزير المعارف بين عامي 1950 و1952. ترأس مجمع اللغة العربية بالقاهرة بين عامي 1963 و1973.",
    achievements: "في الشعر الجاهلي (1926)\nمستقبل الثقافة في مصر (1938)\nرئيس مجمع اللغة العربية بالقاهرة (1963–1973)",
    nationality: "مصري",
    birthYear: 1889,
    deathYear: 1973,
  },
  kanafani: {
    name: "غسان كنفاني",
    biography: "غسان كنفاني روائي وقاص وصحفي فلسطيني، وُلد في عكا عام 1936، واغتيل في بيروت عام 1972. من أعماله «رجال في الشمس» (1963) و«عائد إلى حيفا» (1970). كان متحدثًا رسميًا باسم الجبهة الشعبية لتحرير فلسطين، وأسس مجلة «الهدف» وتولى تحريرها.",
    achievements: "رجال في الشمس (1963)\nعائد إلى حيفا (1970)\nمؤسس مجلة «الهدف» الناطقة باسم الجبهة الشعبية لتحرير فلسطين",
    nationality: "فلسطيني",
    birthYear: 1936,
    deathYear: 1972,
  },
  khaldun: {
    name: "ابن خلدون",
    biography: "ابن خلدون عربي وُلد في تونس عام 732هـ (1332م)، وتوفي في القاهرة عام 808هـ (1406م). ألّف «المقدمة»، وهي مقدمة لكتابه التاريخي «كتاب العبر»، وانتهى من كتابتها نحو عام 779هـ (1377م).",
    achievements: "المقدمة، وقد أُنجزت نحو عام 779هـ (1377م)\nكتاب العبر، الذي تُعد المقدمة مدخلًا له",
    nationality: "عربي",
    birthYear: 1332,
    deathYear: 1406,
  },
  aswany: {
    name: "علاء الأسواني",
    biography: "علاء الأسواني روائي مصري وُلد في القاهرة في 26 مايو 1957، وهو أيضًا طبيب أسنان وناشط سياسي. من أشهر رواياته «عمارة يعقوبيان» (2002)، ومن أعماله «شيكاغو» (2007) و«نادي السيارات» (2013). حصل على جائزة باشرحيل للرواية العربية عام 2005.",
    achievements: "عمارة يعقوبيان (2002)\nجائزة كافافي للتميز الأدبي (2005)\nجائزة باشرحيل للرواية العربية (2005)",
    nationality: "مصري",
    birthYear: 1957,
    deathYear: null,
  },
  darwish: {
    name: "محمود درويش",
    biography: "محمود درويش شاعر فلسطيني، وُلد في قرية البروة في 13 مارس 1941، وتوفي في الولايات المتحدة الأمريكية في 9 أغسطس 2008. من دواوينه «أوراق الزيتون» (1964) و«العصافير تموت في الجليل» (1969) و«جدارية» (2000). حصل على جائزة لوتس للأدب عام 1969 وجائزة الأمير كلاوس عام 2004.",
    achievements: "أوراق الزيتون (1964)\nجائزة لوتس للأدب (1969)\nجائزة الأمير كلاوس (2004)",
    nationality: "فلسطيني",
    birthYear: 1941,
    deathYear: 2008,
  },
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
  for (const u of [...USERS, ...EXTRA_USERS]) {
    if (await users.existsBy({ email: u.email })) continue;
    await users.insert({
      fullName: u.fullName,
      email: u.email,
      passwordHash: await hashPassword(u.password),
      role: u.role,
      status: u.status,
      preferredLanguage: u.language,
      phone: "phone" in u ? u.phone : null,
    });
    created.users++;
  }

  const categoryRepo = dataSource.getRepository(Category);
  const categoryIds: number[] = [];
  const categoryIdsByName = new Map<string, number>();
  for (const c of [...CATEGORIES, ...EXTRA_CATEGORIES]) {
    // Earlier demo seeds stored mixed "English (Arabic)" names; rename those rows once (idempotent).
    const legacy = LEGACY_CATEGORY_NAMES[c.name];
    if (legacy && !(await categoryRepo.existsBy({ name: c.name }))) {
      await categoryRepo.update({ name: legacy }, { name: c.name });
    }
    let row = await categoryRepo.findOneBy({ name: c.name });
    if (!row) {
      row = await categoryRepo.save(
        categoryRepo.create({ name: c.name, description: c.description }),
      );
      created.categories++;
    }
    categoryIds.push(row.id);
    categoryIdsByName.set(c.name, row.id);
  }

  const authorRepo = dataSource.getRepository(Author);
  const authorIds = new Map<string, number>();
  for (const [key, a] of Object.entries(AUTHORS) as [AuthorKey, (typeof AUTHORS)[AuthorKey]][]) {
    const profile = {
      biography: a.biography,
      achievements: a.achievements,
      nationality: a.nationality,
      birthYear: a.birthYear,
      deathYear: a.deathYear,
    };
    let row = await authorRepo.findOneBy({ name: a.name });
    if (!row) {
      row = await authorRepo.save(authorRepo.create({ name: a.name, ...profile }));
      created.authors++;
    } else if ((Object.keys(profile) as (keyof typeof profile)[]).some((key) => row?.[key] !== profile[key])) {
      // Refresh the profile fields only (idempotent); the name is the match key.
      await authorRepo.update({ id: row.id }, profile);
      created.refreshed++;
    }
    authorIds.set(key, row.id);
  }
  for (const [key, a] of Object.entries(EXTRA_AUTHORS)) {
    if (key in AUTHORS) {
      throw new Error(`Extra demo author key "${key}" is already used in AUTHORS`);
    }
    // Extra authors are created once and never updated, so edits made in the app are kept.
    let row = await authorRepo.findOneBy({ name: a.name });
    if (!row) {
      row = await authorRepo.save(authorRepo.create(a));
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

  for (const b of EXTRA_BOOKS) {
    if (!isValidIsbn(b.isbn)) {
      throw new Error(`Demo book "${b.title}" has an invalid ISBN ${b.isbn}`);
    }
    // Extra books are created once and never updated (copies, covers and texts stay as edited).
    if (await bookRepo.existsBy({ isbn: b.isbn })) continue;
    const categoryId = categoryIdsByName.get(b.category);
    if (categoryId === undefined) {
      throw new Error(`Demo book "${b.title}" has unknown category ${b.category}`);
    }
    await booksService.createBook({
      title: b.title,
      isbn: b.isbn,
      authorIds: b.authors.map((key) => {
        const id = authorIds.get(key);
        if (id === undefined) throw new Error(`Demo book "${b.title}" has unknown author ${key}`);
        return id;
      }),
      categoryId,
      publisher: b.publisher,
      publicationYear: b.year,
      language: b.language,
      description: b.description,
      coverUrl: b.coverUrl,
      totalCopies: b.copies,
    });
    created.books++;
  }

  console.log(
    `Demo data: ${created.users} users, ${created.categories} categories, ${created.authors} authors, ${created.books} books created, ${created.refreshed} refreshed.`,
  );
}
