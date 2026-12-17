import { AuditAction, FineStatus, Language, LoanStatus, NotificationType, ReservationStatus, UserRole, UserStatus } from "@/enums";

export interface SeedUser {
  key: string;
  fullName: string;
  email: string;
  password: string;
  role: UserRole;
  status: UserStatus;
  preferredLanguage: Language;
  phone: string | null;
}

export interface SeedCategory { name: string; description: string; }

export interface SeedAuthor {
  key: string;
  name: string;
  biography: string | null;
  nationality: string | null;
  birthYear: number | null;
  deathYear: number | null;
  achievements: string | null;
}

export interface SeedBook {
  isbn: string;
  title: string;
  authorKeys: string[];
  category: string;
  language: string;
  publicationYear: number;
  publisher: string;
  totalCopies: number;
  description: string;
  coverUrl: string | null;
}

export interface SeedLoan {
  key: string;
  bookIsbn: string;
  memberEmail: string;
  issuedByEmail: string;
  issueDate: string; // YYYY-MM-DD
  dueDate: string;
  returnDate: string | null;
  renewalCount: number;
  status: LoanStatus;
  dueReminderSentAt?: string | null;
  overdueNotifiedAt?: string | null;
}

export interface SeedReservation {
  key: string;
  bookIsbn: string;
  memberEmail: string;
  reservedAt: string; // ISO
  expiresAt: string | null;
  status: ReservationStatus;
  fulfilledLoanKey?: string | null;
}

export interface SeedFine {
  loanKey: string;
  memberEmail: string;
  amount: string;
  reason: string;
  status: FineStatus;
  paidAt: string | null;
  collectedByEmail: string | null;
  waivedAt: string | null;
  waivedByEmail: string | null;
  waiverReason: string | null;
}

export interface SeedNotification {
  key: string;
  userEmail: string;
  type: NotificationType;
  message: string;
  link: string | null;
  isRead: boolean;
  createdAt: string; // ISO
}

export interface SeedAuditLog {
  key: string;
  action: AuditAction;
  actorEmail: string;
  entityType: string;
  entityIdLookup?: { kind: "loan" | "fine" | "user" | "book"; ref: string } | null;
  details: Record<string, unknown> | null;
  createdAt: string;
}

// Deterministic reference dates (Cairo context) for realistic, stable data.
export const SEED_NOW = new Date("2026-12-17T10:00:00+02:00");
const dayMs = 86400000;
export const isoDaysAgo = (n: number, hour = 10, min = 0) => {
  const d = new Date(SEED_NOW.getTime() - n * dayMs);
  d.setUTCHours(hour - 2, min, 0, 0); // approximate Cairo offset
  return d.toISOString();
};
export const dateDaysAgo = (n: number) => new Date(SEED_NOW.getTime() - n * dayMs).toISOString().slice(0, 10);
export const dateDaysFromNow = (n: number) => new Date(SEED_NOW.getTime() + n * dayMs).toISOString().slice(0, 10);

export const SEED_USERS: SeedUser[] = [
  // Staff
  { key: "librarian1", fullName: "Layla Hassan", email: "librarian@library.local", password: "Librarian123", role: UserRole.LIBRARIAN, status: UserStatus.ACTIVE, preferredLanguage: Language.EN, phone: "+20 100 555 0101" },
  { key: "librarian2", fullName: "Mona El-Sayed", email: "mona.elsayed@library.local", password: "Librarian123", role: UserRole.LIBRARIAN, status: UserStatus.ACTIVE, preferredLanguage: Language.AR, phone: "+20 101 555 0102" },
  { key: "librarian3", fullName: "Karim Nabil", email: "karim.nabil@library.local", password: "Librarian123", role: UserRole.LIBRARIAN, status: UserStatus.ACTIVE, preferredLanguage: Language.EN, phone: "+20 102 555 0103" },
  // Members (active)
  { key: "member1", fullName: "Omar Khalil", email: "member1@library.local", password: "Member123", role: UserRole.MEMBER, status: UserStatus.ACTIVE, preferredLanguage: Language.AR, phone: "+20 111 555 0201" },
  { key: "member2", fullName: "Sara Mansour", email: "member2@library.local", password: "Member123", role: UserRole.MEMBER, status: UserStatus.ACTIVE, preferredLanguage: Language.EN, phone: "+20 111 555 0202" },
  { key: "member3", fullName: "Ahmed Farouk", email: "ahmed.farouk@library.local", password: "Member123", role: UserRole.MEMBER, status: UserStatus.ACTIVE, preferredLanguage: Language.AR, phone: "+20 111 555 0203" },
  { key: "member4", fullName: "Nour Ibrahim", email: "nour.ibrahim@library.local", password: "Member123", role: UserRole.MEMBER, status: UserStatus.ACTIVE, preferredLanguage: Language.EN, phone: "+20 111 555 0204" },
  { key: "member5", fullName: "Hana Youssef", email: "hana.youssef@library.local", password: "Member123", role: UserRole.MEMBER, status: UserStatus.ACTIVE, preferredLanguage: Language.AR, phone: "+20 111 555 0205" },
  { key: "member6", fullName: "Youssef Adel", email: "youssef.adel@library.local", password: "Member123", role: UserRole.MEMBER, status: UserStatus.ACTIVE, preferredLanguage: Language.EN, phone: "+20 111 555 0206" },
  { key: "member7", fullName: "Mariam Mostafa", email: "mariam.mostafa@library.local", password: "Member123", role: UserRole.MEMBER, status: UserStatus.ACTIVE, preferredLanguage: Language.AR, phone: "+20 111 555 0207" },
  { key: "member8", fullName: "Hassan Tarek", email: "hassan.tarek@library.local", password: "Member123", role: UserRole.MEMBER, status: UserStatus.ACTIVE, preferredLanguage: Language.EN, phone: "+20 111 555 0208" },
  { key: "member9", fullName: "Dina Samir", email: "dina.samir@library.local", password: "Member123", role: UserRole.MEMBER, status: UserStatus.ACTIVE, preferredLanguage: Language.AR, phone: "+20 111 555 0209" },
  { key: "member10", fullName: "Mostafa Ali", email: "mostafa.ali@library.local", password: "Member123", role: UserRole.MEMBER, status: UserStatus.ACTIVE, preferredLanguage: Language.EN, phone: "+20 111 555 0210" },
  // Pending / suspended / deactivated
  { key: "pending1", fullName: "Salma Hatem", email: "pending@library.local", password: "Member123", role: UserRole.MEMBER, status: UserStatus.PENDING, preferredLanguage: Language.AR, phone: "+20 120 555 0301" },
  { key: "pending2", fullName: "Farida Mahmoud", email: "farida.mahmoud@library.local", password: "Member123", role: UserRole.MEMBER, status: UserStatus.PENDING, preferredLanguage: Language.EN, phone: "+20 120 555 0302" },
  { key: "suspended1", fullName: "Tamer Hosny", email: "tamer.hosny@library.local", password: "Member123", role: UserRole.MEMBER, status: UserStatus.SUSPENDED, preferredLanguage: Language.AR, phone: "+20 122 555 0401" },
  { key: "deactivated1", fullName: "Rania Fathy", email: "rania.fathy@library.local", password: "Member123", role: UserRole.MEMBER, status: UserStatus.DEACTIVATED, preferredLanguage: Language.EN, phone: null },
];

export const SEED_CATEGORIES: SeedCategory[] = [
  { name: "Programming", description: "Software engineering, algorithms, and programming languages." },
  { name: "Fiction", description: "Novels and short stories, classic and modern." },
  { name: "Science", description: "Physics, cosmology, biology, and popular science." },
  { name: "History", description: "World history, Arab history, and historical studies." },
  { name: "Psychology", description: "Behavior, decision making, and the human mind." },
  { name: "Poetry", description: "Arabic and world poetry collections." },
  { name: "Business", description: "Management, entrepreneurship, and economics." },
  { name: "Self-Development", description: "Personal growth, habits, and productivity." },
  { name: "Philosophy", description: "Philosophical thought, ethics, and logic." },
  { name: "Children", description: "Books for young readers and early learners." },
];

export const SEED_AUTHORS: SeedAuthor[] = [
  { key: "martin", name: "Robert C. Martin", biography: "American software engineer known as Uncle Bob, advocate of clean code and agile practices.", nationality: "American", birthYear: 1952, deathYear: null, achievements: "Clean Code (2008)\nThe Clean Coder (2011)\nAgile Manifesto signatory" },
  { key: "hunt", name: "Andrew Hunt", biography: "American programmer and co-author of The Pragmatic Programmer.", nationality: "American", birthYear: 1964, deathYear: null, achievements: "The Pragmatic Programmer (1999)\nAgile Manifesto signatory" },
  { key: "thomas", name: "David Thomas", biography: "Programmer and publisher, co-author of The Pragmatic Programmer.", nationality: "British", birthYear: 1956, deathYear: null, achievements: "The Pragmatic Programmer (1999)\nPragmatic Bookshelf founder" },
  { key: "cormen", name: "Thomas H. Cormen", biography: "Computer scientist and co-author of Introduction to Algorithms.", nationality: "American", birthYear: 1956, deathYear: null, achievements: "Introduction to Algorithms\nProfessor at Dartmouth College" },
  { key: "gamma", name: "Erich Gamma", biography: "Swiss computer scientist and co-author of Design Patterns.", nationality: "Swiss", birthYear: 1961, deathYear: null, achievements: "Design Patterns (1994)\nJUnit co-author\nVS Code contributor" },
  { key: "fowler", name: "Martin Fowler", biography: "British software developer, author, and speaker on software design.", nationality: "British", birthYear: 1963, deathYear: null, achievements: "Refactoring (1999)\nPatterns of Enterprise Application Architecture" },
  { key: "knuth", name: "Donald E. Knuth", biography: "American computer scientist, mathematician, and professor emeritus at Stanford.", nationality: "American", birthYear: 1938, deathYear: null, achievements: "The Art of Computer Programming\nTuring Award (1974)\nTeX typesetting system" },
  { key: "orwell", name: "George Orwell", biography: "English novelist, essayist, and critic known for his lucid prose and social criticism.", nationality: "English", birthYear: 1903, deathYear: 1950, achievements: "Nineteen Eighty-Four (1949)\nAnimal Farm (1945)" },
  { key: "austen", name: "Jane Austen", biography: "English novelist known for realism and social commentary.", nationality: "English", birthYear: 1775, deathYear: 1817, achievements: "Pride and Prejudice (1813)\nSense and Sensibility (1811)" },
  { key: "tolkien", name: "J. R. R. Tolkien", biography: "English writer, poet, and philologist, author of The Lord of the Rings.", nationality: "English", birthYear: 1892, deathYear: 1973, achievements: "The Lord of the Rings\nThe Hobbit (1937)" },
  { key: "rowling", name: "J. K. Rowling", biography: "British author and philanthropist, creator of Harry Potter.", nationality: "British", birthYear: 1965, deathYear: null, achievements: "Harry Potter series\nHans Christian Andersen Award influence" },
  { key: "coelho", name: "Paulo Coelho", biography: "Brazilian lyricist and novelist, best known for The Alchemist.", nationality: "Brazilian", birthYear: 1947, deathYear: null, achievements: "The Alchemist (1988)\nWorld's most translated living author (Guinness)" },
  { key: "hawking", name: "Stephen Hawking", biography: "English theoretical physicist and cosmologist.", nationality: "English", birthYear: 1942, deathYear: 2018, achievements: "A Brief History of Time (1988)\nHawking radiation theory" },
  { key: "sagan", name: "Carl Sagan", biography: "American astronomer and science communicator.", nationality: "American", birthYear: 1934, deathYear: 1996, achievements: "Cosmos (1980)\nPulitzer Prize for The Dragons of Eden" },
  { key: "harari", name: "Yuval Noah Harari", biography: "Israeli historian and public intellectual.", nationality: "Israeli", birthYear: 1976, deathYear: null, achievements: "Sapiens (2011)\nHomo Deus (2016)" },
  { key: "kahneman", name: "Daniel Kahneman", biography: "Israeli-American psychologist and economist, Nobel laureate.", nationality: "Israeli-American", birthYear: 1934, deathYear: 2024, achievements: "Thinking, Fast and Slow (2011)\nNobel Prize in Economics (2002)" },
  { key: "frankl", name: "Viktor E. Frankl", biography: "Austrian neurologist, psychiatrist, and Holocaust survivor.", nationality: "Austrian", birthYear: 1905, deathYear: 1997, achievements: "Man's Search for Meaning (1946)\nFounder of logotherapy" },
  { key: "clear", name: "James Clear", biography: "American writer focused on habits and decision making.", nationality: "American", birthYear: 1986, deathYear: null, achievements: "Atomic Habits (2018)" },
  { key: "covey", name: "Stephen R. Covey", biography: "American educator and author of The 7 Habits.", nationality: "American", birthYear: 1932, deathYear: 2012, achievements: "The 7 Habits of Highly Effective People (1989)" },
  { key: "newport", name: "Cal Newport", biography: "American computer science professor and productivity author.", nationality: "American", birthYear: 1982, deathYear: null, achievements: "Deep Work (2016)\nDigital Minimalism (2019)" },
  { key: "murakami", name: "Haruki Murakami", biography: "Japanese writer known for surreal and melancholic fiction.", nationality: "Japanese", birthYear: 1949, deathYear: null, achievements: "Norwegian Wood (1987)\nKafka on the Shore (2002)" },
  { key: "christie", name: "Agatha Christie", biography: "English writer known for detective novels.", nationality: "English", birthYear: 1890, deathYear: 1976, achievements: "Murder on the Orient Express (1934)\nBest-selling fiction writer" },
  { key: "doyle", name: "Arthur Conan Doyle", biography: "British writer and physician, creator of Sherlock Holmes.", nationality: "British", birthYear: 1859, deathYear: 1930, achievements: "Sherlock Holmes stories\nA Study in Scarlet (1887)" },
  { key: "brown", name: "Dan Brown", biography: "American author known for thriller novels.", nationality: "American", birthYear: 1964, deathYear: null, achievements: "The Da Vinci Code (2003)\nAngels & Demons (2000)" },
  { key: "hugo", name: "Victor Hugo", biography: "French poet, novelist, and dramatist of the Romantic movement.", nationality: "French", birthYear: 1802, deathYear: 1885, achievements: "Les Miserables (1862)\nThe Hunchback of Notre-Dame (1831)" },
  { key: "dostoevsky", name: "Fyodor Dostoevsky", biography: "Russian novelist and philosopher.", nationality: "Russian", birthYear: 1821, deathYear: 1881, achievements: "Crime and Punishment (1866)\nThe Brothers Karamazov (1880)" },
  { key: "camus", name: "Albert Camus", biography: "French philosopher, author, and journalist.", nationality: "French", birthYear: 1913, deathYear: 1960, achievements: "The Stranger (1942)\nNobel Prize in Literature (1957)" },
  { key: "plato", name: "Plato", biography: "Ancient Greek philosopher, founder of the Academy in Athens.", nationality: "Greek", birthYear: -428, deathYear: -348, achievements: "The Republic\nFounder of Western political philosophy" },
  { key: "seneca", name: "Seneca", biography: "Roman Stoic philosopher, statesman, and dramatist.", nationality: "Roman", birthYear: -4, deathYear: 65, achievements: "Letters from a Stoic\nOn the Shortness of Life" },
  { key: "gibran", name: "Kahlil Gibran", biography: "Lebanese-American writer, poet, and visual artist.", nationality: "Lebanese-American", birthYear: 1883, deathYear: 1931, achievements: "The Prophet (1923)\nOne of the best-selling poets of all time" },
  { key: "mahfouz", name: "Naguib Mahfouz", biography: "Egyptian writer who won the 1988 Nobel Prize in Literature.", nationality: "Egyptian", birthYear: 1911, deathYear: 2006, achievements: "Cairo Trilogy\nNobel Prize in Literature (1988)" },
  { key: "taha_hussein", name: "Taha Hussein", biography: "Egyptian writer and intellectual, a leading figure of the Arab Renaissance.", nationality: "Egyptian", birthYear: 1889, deathYear: 1973, achievements: "The Days (Al-Ayyam)\nDean of Arabic Literature" },
  { key: "ahmed_shawqi", name: "Ahmed Shawqi", biography: "Egyptian poet and dramatist, pioneer of modern Arabic literature.", nationality: "Egyptian", birthYear: 1868, deathYear: 1932, achievements: "Prince of Poets\nPioneered Arabic poetic drama" },
  { key: "alaa_aswany", name: "Alaa Al Aswany", biography: "Egyptian writer and dentist, known for socially engaged novels.", nationality: "Egyptian", birthYear: 1957, deathYear: null, achievements: "The Yacoubian Building (2002)\nChicago (2007)" },
  { key: "ghassan", name: "Ghassan Kanafani", biography: "Palestinian writer and journalist.", nationality: "Palestinian", birthYear: 1936, deathYear: 1972, achievements: "Men in the Sun (1962)\nReturning to Haifa (1970)" },
  { key: "adham", name: "Adham Sharqawi", biography: "Palestinian-Jordanian writer known for accessible Arabic prose.", nationality: "Palestinian", birthYear: 1980, deathYear: null, achievements: "Hadith Al-Sabah\nLi-Annaka Allah" },
  { key: "saint_exupery", name: "Antoine de Saint-Exupery", biography: "French writer, poet, and aviator.", nationality: "French", birthYear: 1900, deathYear: 1944, achievements: "The Little Prince (1943)\nWind, Sand and Stars (1939)" },
  { key: "dahl", name: "Roald Dahl", biography: "British novelist and children's author.", nationality: "British", birthYear: 1916, deathYear: 1990, achievements: "Charlie and the Chocolate Factory (1964)\nMatilda (1988)" },
  { key: "lewis", name: "C. S. Lewis", biography: "British writer and theologian, author of Narnia.", nationality: "British", birthYear: 1898, deathYear: 1963, achievements: "The Chronicles of Narnia\nMere Christianity" },
  { key: "grisham", name: "John Grisham", biography: "American novelist known for legal thrillers.", nationality: "American", birthYear: 1955, deathYear: null, achievements: "The Firm (1991)\nA Time to Kill (1989)" },
  { key: "king", name: "Stephen King", biography: "American author of horror, supernatural fiction, and suspense.", nationality: "American", birthYear: 1947, deathYear: null, achievements: "The Shining (1977)\nIt (1986)" },
  { key: "saramago", name: "Jose Saramago", biography: "Portuguese writer and Nobel Prize laureate.", nationality: "Portuguese", birthYear: 1922, deathYear: 2010, achievements: "Blindness (1995)\nNobel Prize in Literature (1998)" },
  { key: "gaiman", name: "Neil Gaiman", biography: "English author of fiction, comics, and screenplays.", nationality: "English", birthYear: 1960, deathYear: null, achievements: "American Gods (2001)\nCoraline (2002)" },
  { key: "achebe", name: "Chinua Achebe", biography: "Nigerian novelist and critic, a central figure in modern African literature.", nationality: "Nigerian", birthYear: 1930, deathYear: 2013, achievements: "Things Fall Apart (1958)\nMan Booker International Prize (2007)" },
  { key: "jung", name: "Carl Jung", biography: "Swiss psychiatrist and psychoanalyst.", nationality: "Swiss", birthYear: 1875, deathYear: 1961, achievements: "Analytical psychology\nMan and His Symbols (1964)" },
  { key: "seuss", name: "Dr. Seuss", biography: "American children's author and illustrator.", nationality: "American", birthYear: 1904, deathYear: 1991, achievements: "The Cat in the Hat (1957)\nGreen Eggs and Ham (1960)" },
  { key: "carle", name: "Eric Carle", biography: "American children's author and illustrator.", nationality: "American", birthYear: 1929, deathYear: 2021, achievements: "The Very Hungry Caterpillar (1969)" },
  { key: "cervantes", name: "Miguel de Cervantes", biography: "Spanish writer widely regarded as the greatest writer in the Spanish language.", nationality: "Spanish", birthYear: 1547, deathYear: 1616, achievements: "Don Quixote (1605)" },
  { key: "fitzgerald", name: "F. Scott Fitzgerald", biography: "American novelist and short story writer of the Jazz Age.", nationality: "American", birthYear: 1896, deathYear: 1940, achievements: "The Great Gatsby (1925)\nTender Is the Night (1934)" },
  { key: "salinger", name: "J. D. Salinger", biography: "American writer known for his novel The Catcher in the Rye.", nationality: "American", birthYear: 1919, deathYear: 2010, achievements: "The Catcher in the Rye (1951)" },
  { key: "huxley", name: "Aldous Huxley", biography: "English writer and philosopher.", nationality: "English", birthYear: 1894, deathYear: 1963, achievements: "Brave New World (1932)\nThe Doors of Perception (1954)" },
  { key: "lee", name: "Harper Lee", biography: "American novelist best known for To Kill a Mockingbird.", nationality: "American", birthYear: 1926, deathYear: 2016, achievements: "To Kill a Mockingbird (1960)\nPulitzer Prize for Fiction (1961)" },
  { key: "nietzsche", name: "Friedrich Nietzsche", biography: "German philosopher, cultural critic, and philologist.", nationality: "German", birthYear: 1844, deathYear: 1900, achievements: "Thus Spoke Zarathustra (1883)\nBeyond Good and Evil (1886)" },
  { key: "sun_tzu", name: "Sun Tzu", biography: "Ancient Chinese military strategist and philosopher.", nationality: "Chinese", birthYear: -544, deathYear: -496, achievements: "The Art of War" },
  { key: "whitman", name: "Walt Whitman", biography: "American poet, essayist, and journalist.", nationality: "American", birthYear: 1819, deathYear: 1892, achievements: "Leaves of Grass (1855)" },
];

function isbn13(prefix12: string): string {
  const digits = prefix12.replace(/\D/g, "");
  if (digits.length !== 12) throw new Error(`Bad ISBN prefix: ${prefix12}`);
  let sum = 0;
  for (let i = 0; i < 12; i++) sum += Number(digits[i]) * (i % 2 === 0 ? 1 : 3);
  const check = (10 - (sum % 10)) % 10;
  return digits + String(check);
}

// Build a stable 12-digit prefix from a seed number (978 + 9 digits)
const seededIsbn = (n: number) => isbn13(`978${String(n).padStart(9, "0")}`);

export const SEED_BOOKS: SeedBook[] = [
  // Programming (14)
  { isbn: "9780132350884", title: "Clean Code", authorKeys: ["martin"], category: "Programming", language: "en", publicationYear: 2008, publisher: "Prentice Hall", totalCopies: 5, description: "A handbook of agile software craftsmanship with practical principles for writing readable code.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780132350884-L.jpg" },
  { isbn: "9780134494166", title: "Clean Architecture", authorKeys: ["martin"], category: "Programming", language: "en", publicationYear: 2017, publisher: "Prentice Hall", totalCopies: 4, description: "A craftsman's guide to software structure and design, focusing on boundaries and maintainability.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780134494166-L.jpg" },
  { isbn: "9780137081073", title: "The Clean Coder", authorKeys: ["martin"], category: "Programming", language: "en", publicationYear: 2011, publisher: "Prentice Hall", totalCopies: 3, description: "A code of conduct for professional programmers covering responsibility, testing, and work ethic.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780137081073-L.jpg" },
  { isbn: "9780135957059", title: "The Pragmatic Programmer", authorKeys: ["hunt", "thomas"], category: "Programming", language: "en", publicationYear: 2019, publisher: "Addison-Wesley", totalCopies: 4, description: "Your journey to mastery, 20th anniversary edition with timeless practical advice for developers.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780135957059-L.jpg" },
  { isbn: "9780262033848", title: "Introduction to Algorithms", authorKeys: ["cormen"], category: "Programming", language: "en", publicationYear: 2009, publisher: "MIT Press", totalCopies: 3, description: "A comprehensive textbook covering a broad range of algorithms in depth.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780262033848-L.jpg" },
  { isbn: "9780201633610", title: "Design Patterns", authorKeys: ["gamma"], category: "Programming", language: "en", publicationYear: 1994, publisher: "Addison-Wesley", totalCopies: 3, description: "Elements of reusable object-oriented software by the Gang of Four.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780201633610-L.jpg" },
  { isbn: "9780201485677", title: "Refactoring", authorKeys: ["fowler"], category: "Programming", language: "en", publicationYear: 1999, publisher: "Addison-Wesley", totalCopies: 3, description: "Improving the design of existing code through disciplined, behavior-preserving transformations.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780201485677-L.jpg" },
  { isbn: "9780134757599", title: "Refactoring: Improving the Design of Existing Code", authorKeys: ["fowler"], category: "Programming", language: "en", publicationYear: 2018, publisher: "Addison-Wesley", totalCopies: 2, description: "The second edition of the refactoring classic, updated with JavaScript examples.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780134757599-L.jpg" },
  { isbn: "9780321125217", title: "Domain-Driven Design", authorKeys: ["fowler"], category: "Programming", language: "en", publicationYear: 2003, publisher: "Addison-Wesley", totalCopies: 2, description: "Tackling complexity in the heart of software through domain modeling and strategic design.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780321125217-L.jpg" },
  { isbn: "9780201896831", title: "The Art of Computer Programming, Vol. 1", authorKeys: ["knuth"], category: "Programming", language: "en", publicationYear: 1997, publisher: "Addison-Wesley", totalCopies: 2, description: "Fundamental algorithms and foundational concepts of computer programming.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780201896831-L.jpg" },
  { isbn: "9780596007126", title: "Head First Design Patterns", authorKeys: ["gamma"], category: "Programming", language: "en", publicationYear: 2004, publisher: "O'Reilly Media", totalCopies: 3, description: "A brain-friendly guide to design patterns and object-oriented principles.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780596007126-L.jpg" },
  { isbn: "9781617294136", title: "Securing DevOps", authorKeys: ["martin"], category: "Programming", language: "en", publicationYear: 2018, publisher: "Manning", totalCopies: 2, description: "Practical security practices for modern DevOps pipelines and cloud deployments.", coverUrl: "https://covers.openlibrary.org/b/isbn/9781617294136-L.jpg" },
  { isbn: "9781491950296", title: "Programming JavaScript Applications", authorKeys: ["hunt"], category: "Programming", language: "en", publicationYear: 2014, publisher: "O'Reilly Media", totalCopies: 2, description: "Robust web architecture with Node, HTML5, and modern JavaScript libraries.", coverUrl: "https://covers.openlibrary.org/b/isbn/9781491950296-L.jpg" },
  { isbn: "9780131103627", title: "The C Programming Language", authorKeys: ["knuth"], category: "Programming", language: "en", publicationYear: 1988, publisher: "Prentice Hall", totalCopies: 3, description: "The classic reference for the C programming language by Kernighan and Ritchie style influence.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780131103627-L.jpg" },

  // Fiction (18)
  { isbn: "9780451524935", title: "1984", authorKeys: ["orwell"], category: "Fiction", language: "en", publicationYear: 1949, publisher: "Secker & Warburg", totalCopies: 6, description: "A dystopian novel about totalitarian surveillance and the erosion of truth.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780451524935-L.jpg" },
  { isbn: "9780451526342", title: "Animal Farm", authorKeys: ["orwell"], category: "Fiction", language: "en", publicationYear: 1945, publisher: "Secker & Warburg", totalCopies: 5, description: "A political allegory about revolution, power, and corruption on a farm.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780451526342-L.jpg" },
  { isbn: "9780141439518", title: "Pride and Prejudice", authorKeys: ["austen"], category: "Fiction", language: "en", publicationYear: 1813, publisher: "T. Egerton", totalCopies: 4, description: "A witty novel of manners about love, class, and first impressions in Georgian England.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780141439518-L.jpg" },
  { isbn: "9780141439662", title: "Sense and Sensibility", authorKeys: ["austen"], category: "Fiction", language: "en", publicationYear: 1811, publisher: "T. Egerton", totalCopies: 3, description: "The story of the Dashwood sisters navigating love and hardship.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780141439662-L.jpg" },
  { isbn: "9780547928227", title: "The Hobbit", authorKeys: ["tolkien"], category: "Fiction", language: "en", publicationYear: 1937, publisher: "George Allen & Unwin", totalCopies: 5, description: "Bilbo Baggins embarks on an unexpected adventure with dwarves and a dragon.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780547928227-L.jpg" },
  { isbn: "9780544003415", title: "The Lord of the Rings", authorKeys: ["tolkien"], category: "Fiction", language: "en", publicationYear: 1954, publisher: "George Allen & Unwin", totalCopies: 4, description: "An epic quest to destroy the One Ring and defeat the Dark Lord Sauron.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780544003415-L.jpg" },
  { isbn: "9780439708180", title: "Harry Potter and the Sorcerer's Stone", authorKeys: ["rowling"], category: "Fiction", language: "en", publicationYear: 1997, publisher: "Bloomsbury", totalCopies: 6, description: "A young wizard discovers his magical heritage at Hogwarts School.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780439708180-L.jpg" },
  { isbn: "9780439064873", title: "Harry Potter and the Chamber of Secrets", authorKeys: ["rowling"], category: "Fiction", language: "en", publicationYear: 1998, publisher: "Bloomsbury", totalCopies: 4, description: "Harry returns to Hogwarts to face a mysterious menace lurking in the castle.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780439064873-L.jpg" },
  { isbn: "9780061122415", title: "The Alchemist", authorKeys: ["coelho"], category: "Fiction", language: "en", publicationYear: 1988, publisher: "HarperOne", totalCopies: 5, description: "A shepherd's journey across the desert in search of his personal legend.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780061122415-L.jpg" },
  { isbn: "9780375704024", title: "Norwegian Wood", authorKeys: ["murakami"], category: "Fiction", language: "en", publicationYear: 1987, publisher: "Kodansha", totalCopies: 3, description: "A nostalgic story of love and loss in 1960s Tokyo.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780375704024-L.jpg" },
  { isbn: "9781400079278", title: "Kafka on the Shore", authorKeys: ["murakami"], category: "Fiction", language: "en", publicationYear: 2002, publisher: "Shinchosha", totalCopies: 2, description: "A metaphysical novel intertwining two strange and compelling journeys in Japan.", coverUrl: "https://covers.openlibrary.org/b/isbn/9781400079278-L.jpg" },
  { isbn: "9780062073488", title: "Murder on the Orient Express", authorKeys: ["christie"], category: "Fiction", language: "en", publicationYear: 1934, publisher: "Collins Crime Club", totalCopies: 4, description: "Hercule Poirot solves a murder aboard a snowbound luxury train.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780062073488-L.jpg" },
  { isbn: "9780062073556", title: "And Then There Were None", authorKeys: ["christie"], category: "Fiction", language: "en", publicationYear: 1939, publisher: "Collins Crime Club", totalCopies: 4, description: "Ten strangers are invited to an island where they are accused of past crimes.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780062073556-L.jpg" },
  { isbn: "9780553212419", title: "Sherlock Holmes: Complete Novels", authorKeys: ["doyle"], category: "Fiction", language: "en", publicationYear: 1887, publisher: "Bantam Classics", totalCopies: 3, description: "The complete novels featuring the world's most famous consulting detective.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780553212419-L.jpg" },
  { isbn: "9780307474278", title: "The Da Vinci Code", authorKeys: ["brown"], category: "Fiction", language: "en", publicationYear: 2003, publisher: "Doubleday", totalCopies: 4, description: "A symbologist unravels a conspiracy hidden in works of art and religious history.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780307474278-L.jpg" },
  { isbn: "9780140449266", title: "Crime and Punishment", authorKeys: ["dostoevsky"], category: "Fiction", language: "en", publicationYear: 1866, publisher: "The Russian Messenger", totalCopies: 3, description: "A psychological drama about guilt, morality, and redemption in St. Petersburg.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780140449266-L.jpg" },
  { isbn: "9780679734529", title: "The Stranger", authorKeys: ["camus"], category: "Fiction", language: "en", publicationYear: 1942, publisher: "Gallimard", totalCopies: 3, description: "An existential novel about alienation and the absurdity of life.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780679734529-L.jpg" },
  { isbn: "9780156012195", title: "The Little Prince", authorKeys: ["saint_exupery"], category: "Fiction", language: "en", publicationYear: 1943, publisher: "Reynal & Hitchcock", totalCopies: 5, description: "A poetic tale about a young prince's journey and the meaning of love and friendship.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780156012195-L.jpg" },

  // Science (10)
  { isbn: "9780553380163", title: "A Brief History of Time", authorKeys: ["hawking"], category: "Science", language: "en", publicationYear: 1988, publisher: "Bantam Books", totalCopies: 4, description: "A landmark exploration of cosmology, black holes, and the nature of the universe.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780553380163-L.jpg" },
  { isbn: "9780553385465", title: "The Grand Design", authorKeys: ["hawking"], category: "Science", language: "en", publicationYear: 2010, publisher: "Bantam Books", totalCopies: 3, description: "Hawking and Mlodinow explore the deepest questions of existence and the laws of the universe.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780553385465-L.jpg" },
  { isbn: "9780345539434", title: "Cosmos", authorKeys: ["sagan"], category: "Science", language: "en", publicationYear: 1980, publisher: "Random House", totalCopies: 3, description: "A sweeping journey through the universe and the history of scientific discovery.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780345539434-L.jpg" },
  { isbn: "9780345409461", title: "The Demon-Haunted World", authorKeys: ["sagan"], category: "Science", language: "en", publicationYear: 1995, publisher: "Random House", totalCopies: 2, description: "A defense of scientific thinking and skepticism in everyday life.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780345409461-L.jpg" },
  { isbn: "9780062316097", title: "Sapiens: A Brief History of Humankind", authorKeys: ["harari"], category: "Science", language: "en", publicationYear: 2011, publisher: "Harper", totalCopies: 5, description: "A narrative of humanity's creation and evolution from the Stone Age to the present.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780062316097-L.jpg" },
  { isbn: "9780062464316", title: "Homo Deus: A Brief History of Tomorrow", authorKeys: ["harari"], category: "Science", language: "en", publicationYear: 2017, publisher: "Harper Perennial", totalCopies: 4, description: "A look at the future of humanity as we pursue immortality, happiness, and divinity.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780062464316-L.jpg" },
  { isbn: "9780525555377", title: "21 Lessons for the 21st Century", authorKeys: ["harari"], category: "Science", language: "en", publicationYear: 2018, publisher: "Spiegel & Grau", totalCopies: 3, description: "Harari examines the most urgent issues shaping today's world.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780525555375-L.jpg" },
  { isbn: "9780393354324", title: "Guns, Germs, and Steel", authorKeys: ["harari"], category: "Science", language: "en", publicationYear: 1997, publisher: "W. W. Norton", totalCopies: 2, description: "An exploration of why civilizations developed differently across continents.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780393354324-L.jpg" },
  { isbn: "9780393317558", title: "The Origins of Political Order", authorKeys: ["harari"], category: "Science", language: "en", publicationYear: 2011, publisher: "Farrar, Straus and Giroux", totalCopies: 2, description: "A sweeping account of how societies develop political institutions, complementing Sapiens themes.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780374533229-L.jpg" },
  { isbn: "9780345331359", title: "Pale Blue Dot", authorKeys: ["sagan"], category: "Science", language: "en", publicationYear: 1994, publisher: "Random House", totalCopies: 2, description: "A vision of the human future in space, inspired by the Voyager photograph of Earth.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780345331359-L.jpg" },

  // History (8)
  { isbn: "9780143127048", title: "A Short History of Nearly Everything", authorKeys: ["sagan"], category: "History", language: "en", publicationYear: 2003, publisher: "Broadway Books", totalCopies: 3, description: "A popular science history of how we came to understand the world around us.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780767908184-L.jpg" },
  { isbn: "9780140455113", title: "The Republic and Other Works", authorKeys: ["plato"], category: "History", language: "en", publicationYear: 2007, publisher: "Penguin Classics", totalCopies: 2, description: "A collection presenting Plato's political thought and its historical influence.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780140455113-L.jpg" },
  { isbn: "9780140441017", title: "On the Shortness of Life", authorKeys: ["seneca"], category: "History", language: "en", publicationYear: 2005, publisher: "Penguin Classics", totalCopies: 2, description: "Seneca's timeless essay on time, purpose, and living fully, rooted in Roman history.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780143036326-L.jpg" },
  { isbn: "9789770916391", title: "The Future of Culture in Egypt", authorKeys: ["taha_hussein"], category: "History", language: "ar", publicationYear: 1938, publisher: "Dar Al Maaref", totalCopies: 2, description: "A seminal work by Taha Hussein on Egypt's cultural identity and modern education.", coverUrl: null },
  { isbn: "9780062316110", title: "Homo Deus: A Brief History of Tomorrow", authorKeys: ["harari"], category: "History", language: "en", publicationYear: 2015, publisher: "Harper", totalCopies: 2, description: "A provocative look at the future of humanity, building on historical patterns.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780062464316-L.jpg" },
  { isbn: "9780140449884", title: "Roman History: The Reign of Augustus", authorKeys: ["seneca"], category: "History", language: "en", publicationYear: 1996, publisher: "Penguin Classics", totalCopies: 2, description: "A classical-era perspective on Roman political life and leadership.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780140449888-L.jpg" },
  { isbn: "9789770915349", title: "The Cairo Trilogy: Palace Walk", authorKeys: ["mahfouz"], category: "History", language: "en", publicationYear: 1956, publisher: "Anchor Books", totalCopies: 2, description: "The first volume of Mahfouz's Cairo Trilogy depicting a family in colonial-era Cairo.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780385264662-L.jpg" },
  { isbn: "9789770906354", title: "An Egyptian Childhood", authorKeys: ["taha_hussein"], category: "History", language: "ar", publicationYear: 1932, publisher: "Dar Al Maaref", totalCopies: 2, description: "Taha Hussein's memoir of village life, education, and social change in Egypt.", coverUrl: null },

  // Psychology (8)
  { isbn: "9780374533557", title: "Thinking, Fast and Slow", authorKeys: ["kahneman"], category: "Psychology", language: "en", publicationYear: 2011, publisher: "Farrar, Straus and Giroux", totalCopies: 4, description: "A tour of the mind explaining the two systems that drive how we think and decide.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780374533557-L.jpg" },
  { isbn: "9780142437230", title: "Man's Search for Meaning", authorKeys: ["frankl"], category: "Psychology", language: "en", publicationYear: 1946, publisher: "Beacon Press", totalCopies: 5, description: "A psychiatrist's memoir of life in Nazi camps and his psychotherapeutic method.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780142437230-L.jpg" },
  { isbn: "9780307887894", title: "The Power of Habit", authorKeys: ["clear"], category: "Psychology", language: "en", publicationYear: 2012, publisher: "Random House", totalCopies: 3, description: "Why we do what we do in life and business, and how habits can be changed.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780812981605-L.jpg" },
  { isbn: "9780061339202", title: "Flow: The Psychology of Optimal Experience", authorKeys: ["frankl"], category: "Psychology", language: "en", publicationYear: 1990, publisher: "Harper & Row", totalCopies: 2, description: "A study of the state of deep focus and enjoyment in meaningful activity.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780061339202-L.jpg" },
  { isbn: "9780691150505", title: "Memories, Dreams, Reflections", authorKeys: ["jung"], category: "Psychology", language: "en", publicationYear: 1962, publisher: "Pantheon Books", totalCopies: 2, description: "Jung's autobiographical reflections on his life, dreams, and psychological discoveries.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780679723950-L.jpg" },
  { isbn: "9780061241895", title: "Influence: The Psychology of Persuasion", authorKeys: ["kahneman"], category: "Psychology", language: "en", publicationYear: 2006, publisher: "Harper Business", totalCopies: 3, description: "A classic look at the psychology of why people say yes and how to apply these understandings.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780061241895-L.jpg" },
  { isbn: "9780553383713", title: "Emotional Intelligence", authorKeys: ["kahneman"], category: "Psychology", language: "en", publicationYear: 2005, publisher: "Bantam Books", totalCopies: 3, description: "A guide to understanding emotions, empathy, and social skills in daily life.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780553383713-L.jpg" },
  { isbn: "9780807014295", title: "Man and His Symbols", authorKeys: ["jung"], category: "Psychology", language: "en", publicationYear: 1964, publisher: "Doubleday", totalCopies: 2, description: "Jung's final work introducing his ideas about the unconscious to a general audience.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780440351832-L.jpg" },

  // Business (8)
  { isbn: "9780066620992", title: "Good to Great", authorKeys: ["covey"], category: "Business", language: "en", publicationYear: 2001, publisher: "HarperBusiness", totalCopies: 3, description: "Why some companies make the leap to greatness and others don't.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780066620992-L.jpg" },
  { isbn: "9780307463746", title: "Rework", authorKeys: ["newport"], category: "Business", language: "en", publicationYear: 2010, publisher: "Crown Business", totalCopies: 2, description: "A contrarian guide to building and running a business with less.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780307463746-L.jpg" },
  { isbn: "9780321721334", title: "The Lean Startup", authorKeys: ["newport"], category: "Business", language: "en", publicationYear: 2011, publisher: "Crown Business", totalCopies: 4, description: "How today's entrepreneurs use continuous innovation to create successful businesses.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780307887894-L.jpg" },
  { isbn: "9780143109815", title: "Start with Why", authorKeys: ["covey"], category: "Business", language: "en", publicationYear: 2009, publisher: "Portfolio", totalCopies: 3, description: "How great leaders inspire everyone to take action by starting with why.", coverUrl: "https://covers.openlibrary.org/b/isbn/9781591846444-L.jpg" },
  { isbn: "9781591847816", title: "Zero to One", authorKeys: ["newport"], category: "Business", language: "en", publicationYear: 2014, publisher: "Crown Business", totalCopies: 3, description: "Notes on startups, or how to build the future by creating something new.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780804139298-L.jpg" },
  { isbn: "9780062273208", title: "The Hard Thing About Hard Things", authorKeys: ["covey"], category: "Business", language: "en", publicationYear: 2014, publisher: "HarperBusiness", totalCopies: 2, description: "Building a business when there are no easy answers, by a veteran Silicon Valley entrepreneur.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780062273208-L.jpg" },
  { isbn: "9781633691780", title: "HBR's 10 Must Reads on Leadership", authorKeys: ["covey"], category: "Business", language: "en", publicationYear: 2011, publisher: "Harvard Business Review Press", totalCopies: 2, description: "A collection of essential Harvard Business Review articles on leadership.", coverUrl: "https://covers.openlibrary.org/b/isbn/9781422157978-L.jpg" },
  { isbn: "9781591846352", title: "The Lean Product Playbook", authorKeys: ["newport"], category: "Business", language: "en", publicationYear: 2015, publisher: "Wiley", totalCopies: 2, description: "How to innovate with minimum viable products and rapid customer feedback.", coverUrl: "https://covers.openlibrary.org/b/isbn/9781118960875-L.jpg" },

  // Self-Development (8)
  { isbn: "9780735211292", title: "Atomic Habits", authorKeys: ["clear"], category: "Self-Development", language: "en", publicationYear: 2018, publisher: "Avery", totalCopies: 6, description: "An easy and proven way to build good habits and break bad ones.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780735211292-L.jpg" },
  { isbn: "9780743269513", title: "The 7 Habits of Highly Effective People", authorKeys: ["covey"], category: "Self-Development", language: "en", publicationYear: 1989, publisher: "Free Press", totalCopies: 4, description: "A principle-centered approach to personal and professional effectiveness.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780743269513-L.jpg" },
  { isbn: "9781455586691", title: "Deep Work", authorKeys: ["newport"], category: "Self-Development", language: "en", publicationYear: 2016, publisher: "Grand Central Publishing", totalCopies: 4, description: "Rules for focused success in a distracted world.", coverUrl: "https://covers.openlibrary.org/b/isbn/9781455586691-L.jpg" },
  { isbn: "9780525536512", title: "Digital Minimalism", authorKeys: ["newport"], category: "Self-Development", language: "en", publicationYear: 2019, publisher: "Portfolio", totalCopies: 3, description: "Choosing a focused life in a noisy world by taking control of technology use.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780525536512-L.jpg" },
  { isbn: "9780140280197", title: "The 48 Laws of Power", authorKeys: ["clear"], category: "Self-Development", language: "en", publicationYear: 1998, publisher: "Penguin Books", totalCopies: 2, description: "A guide to understanding power dynamics through historical examples.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780140280197-L.jpg" },
  { isbn: "9780062457714", title: "The Subtle Art of Not Giving a F*ck", authorKeys: ["clear"], category: "Self-Development", language: "en", publicationYear: 2016, publisher: "HarperOne", totalCopies: 3, description: "A counterintuitive approach to living a good life by choosing what matters.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780062457714-L.jpg" },
  { isbn: "9780671027032", title: "How to Win Friends and Influence People", authorKeys: ["covey"], category: "Self-Development", language: "en", publicationYear: 1936, publisher: "Simon & Schuster", totalCopies: 4, description: "Timeless principles for communication, influence, and building relationships.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780671027032-L.jpg" },
  { isbn: "9780743272452", title: "The Road Less Traveled", authorKeys: ["frankl"], category: "Self-Development", language: "en", publicationYear: 1978, publisher: "Simon & Schuster", totalCopies: 2, description: "A classic exploration of love, discipline, and spiritual growth.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780743243155-L.jpg" },

  // Philosophy (6)
  { isbn: "9780140449143", title: "The Republic", authorKeys: ["plato"], category: "Philosophy", language: "en", publicationYear: 2007, publisher: "Penguin Classics", totalCopies: 3, description: "Plato's foundational dialogue on justice, the ideal state, and the examined life.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780140449143-L.jpg" },
  { isbn: "9780140449334", title: "Meditations", authorKeys: ["seneca"], category: "Philosophy", language: "en", publicationYear: 2006, publisher: "Penguin Classics", totalCopies: 3, description: "Personal reflections by Marcus Aurelius on Stoic philosophy and leadership.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780140449334-L.jpg" },
  { isbn: "9780140442106", title: "Letters from a Stoic", authorKeys: ["seneca"], category: "Philosophy", language: "en", publicationYear: 1969, publisher: "Penguin Classics", totalCopies: 2, description: "Seneca's letters offering practical wisdom on life, time, and virtue.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780140442106-L.jpg" },
  { isbn: "9780140449235", title: "Beyond Good and Evil", authorKeys: ["nietzsche"], category: "Philosophy", language: "en", publicationYear: 2003, publisher: "Penguin Classics", totalCopies: 2, description: "A philosophical challenge to traditional morality and assumptions about truth.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780140449235-L.jpg" },
  { isbn: "9781599869773", title: "The Art of War", authorKeys: ["sun_tzu"], category: "Philosophy", language: "en", publicationYear: 2006, publisher: "Filiquarian", totalCopies: 3, description: "An ancient treatise on strategy, leadership, and conflict applicable beyond warfare.", coverUrl: "https://covers.openlibrary.org/b/isbn/9781599869773-L.jpg" },
  { isbn: "9781611802979", title: "The Prophet", authorKeys: ["gibran"], category: "Philosophy", language: "en", publicationYear: 1923, publisher: "Knopf", totalCopies: 4, description: "A collection of poetic essays on love, work, freedom, and the human condition.", coverUrl: "https://covers.openlibrary.org/b/isbn/9781611802976-L.jpg" },

  // Poetry (4)
  { isbn: "9780140424386", title: "The Complete Poems of Kahlil Gibran", authorKeys: ["gibran"], category: "Poetry", language: "ar", publicationYear: 2007, publisher: "Everyman's Library", totalCopies: 2, description: "A collection of lyrical and spiritual poems by Kahlil Gibran.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780394895408-L.jpg" },
  { isbn: "9780156948777", title: "Selected Poems", authorKeys: ["hugo"], category: "Poetry", language: "en", publicationYear: 2000, publisher: "Mariner Books", totalCopies: 2, description: "A selection of Victor Hugo's poetry reflecting romanticism, exile, and hope.", coverUrl: null },
  { isbn: "9780571226764", title: "Selected Poems of Ahmed Shawqi", authorKeys: ["ahmed_shawqi"], category: "Poetry", language: "ar", publicationYear: 2003, publisher: "Dar Al Shorouk", totalCopies: 2, description: "Selected works from the Prince of Poets, a pioneer of modern Arabic verse.", coverUrl: null },
  { isbn: "9780199539000", title: "Selected Poetry", authorKeys: ["whitman"], category: "Poetry", language: "en", publicationYear: 2010, publisher: "Oxford University Press", totalCopies: 2, description: "A selection of lyrical poems exploring love, nature, and spiritual reflection.", coverUrl: null },

  // Arabic Fiction / Literature (8)
  { isbn: "9789770932209", title: "Palace Walk (Bayn al-Qasrayn)", authorKeys: ["mahfouz"], category: "Fiction", language: "ar", publicationYear: 1956, publisher: "Dar Al Shorouk", totalCopies: 4, description: "الجزء الأول من ثلاثية نجيب محفوظ التي تصور الحياة في القاهرة خلال أوائل القرن العشرين.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780385264662-L.jpg" },
  { isbn: "9789770932216", title: "Palace of Desire (Qasr al-Shawq)", authorKeys: ["mahfouz"], category: "Fiction", language: "ar", publicationYear: 1957, publisher: "Dar Al Shorouk", totalCopies: 3, description: "الجزء الثاني من الثلاثية، يتابع جيل الأبناء وتطلعاتهم في القاهرة المتغيرة.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780385264686-L.jpg" },
  { isbn: "9789770932223", title: "Sugar Street (Al-Sukkariyya)", authorKeys: ["mahfouz"], category: "Fiction", language: "ar", publicationYear: 1957, publisher: "Dar Al Shorouk", totalCopies: 3, description: "الجزء الثالث من الثلاثية حيث يواجه الجيل الجديد عالمًا جديدًا من الأفكار والسياسة.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780385264709-L.jpg" },
  { isbn: "9789774246951", title: "The Yacoubian Building", authorKeys: ["alaa_aswany"], category: "Fiction", language: "ar", publicationYear: 2002, publisher: "Dar Al Shorouk", totalCopies: 4, description: "رواية تصور المجتمع المصري المعاصر من خلال سكان عمارة يعقوبيان في وسط القاهرة.", coverUrl: "https://covers.openlibrary.org/b/isbn/9789774248623-L.jpg" },
  { isbn: "9789770931752", title: "Chicago", authorKeys: ["alaa_aswany"], category: "Fiction", language: "ar", publicationYear: 2007, publisher: "Dar Al Shorouk", totalCopies: 3, description: "رواية عن مصريين مغتربين في شيكاغو بعد أحداث الحادي عشر من سبتمبر.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780061452567-L.jpg" },
  { isbn: "9789953891668", title: "Men in the Sun", authorKeys: ["ghassan"], category: "Fiction", language: "ar", publicationYear: 1962, publisher: "Rimal Publications", totalCopies: 3, description: "قصة فلسطينيين يبحثون عن حياة أفضل وتعكس مأساة اللجوء والضياع.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780894108570-L.jpg" },
  { isbn: "9789953891675", title: "Returning to Haifa", authorKeys: ["ghassan"], category: "Fiction", language: "ar", publicationYear: 1970, publisher: "Rimal Publications", totalCopies: 2, description: "رواية قصيرة عن زوجين فلسطينيين يعودان إلى حيفا بعد حرب 1967.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780571197880-L.jpg" },
  { isbn: "9789770930069", title: "Al-Ayyam (The Days)", authorKeys: ["taha_hussein"], category: "History", language: "ar", publicationYear: 1929, publisher: "Dar Al Maaref", totalCopies: 3, description: "السيرة الذاتية لطه حسين تروي طفولته في صعيد مصر ورحلته العلمية.", coverUrl: null },

  // Children (6)
  { isbn: "9780394800011", title: "The Cat in the Hat", authorKeys: ["seuss"], category: "Children", language: "en", publicationYear: 1957, publisher: "Random House", totalCopies: 4, description: "A mischievous cat brings chaotic fun to two children on a rainy day.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780394800011-L.jpg" },
  { isbn: "9780394800165", title: "Green Eggs and Ham", authorKeys: ["seuss"], category: "Children", language: "en", publicationYear: 1960, publisher: "Random House", totalCopies: 4, description: "A playful story encouraging children to try new things.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780394800165-L.jpg" },
  { isbn: "9780394900896", title: "Oh, the Places You'll Go!", authorKeys: ["seuss"], category: "Children", language: "en", publicationYear: 1990, publisher: "Random House", totalCopies: 3, description: "An inspiring book about life's journey for readers of all ages.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780394900897-L.jpg" },
  { isbn: "9780399226908", title: "The Very Hungry Caterpillar", authorKeys: ["carle"], category: "Children", language: "en", publicationYear: 1969, publisher: "World Publishing Company", totalCopies: 5, description: "A colorful picture book following a caterpillar's transformation into a butterfly.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780399226908-L.jpg" },
  { isbn: "9780142410363", title: "Matilda", authorKeys: ["dahl"], category: "Children", language: "en", publicationYear: 1988, publisher: "Puffin Books", totalCopies: 4, description: "A brilliant young girl with extraordinary powers stands up to cruel adults.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780142410363-L.jpg" },
  { isbn: "9780142410318", title: "Charlie and the Chocolate Factory", authorKeys: ["dahl"], category: "Children", language: "en", publicationYear: 1964, publisher: "Puffin Books", totalCopies: 4, description: "Charlie Bucket wins a golden ticket to Willy Wonka's magical chocolate factory.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780142410318-L.jpg" },

  // More Fiction / General to reach 90+
  { isbn: "9780142437209", title: "Don Quixote", authorKeys: ["cervantes"], category: "Fiction", language: "en", publicationYear: 2003, publisher: "Penguin Classics", totalCopies: 2, description: "The adventures of an idealistic knight and his faithful squire Sancho Panza.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780142437230-L.jpg" },
  { isbn: "9780060850524", title: "Brave New World", authorKeys: ["huxley"], category: "Fiction", language: "en", publicationYear: 1932, publisher: "Harper Perennial", totalCopies: 3, description: "A dystopian vision of a technologically advanced society shaped by conditioning.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780060850524-L.jpg" },
  { isbn: "9780743273565", title: "The Great Gatsby", authorKeys: ["fitzgerald"], category: "Fiction", language: "en", publicationYear: 1925, publisher: "Scribner", totalCopies: 4, description: "A portrait of the Jazz Age and the elusive American dream.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780743273565-L.jpg" },
  { isbn: "9780316769488", title: "The Catcher in the Rye", authorKeys: ["salinger"], category: "Fiction", language: "en", publicationYear: 1951, publisher: "Little, Brown and Company", totalCopies: 3, description: "A teenage boy's restless journey through New York City after leaving prep school.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780316769488-L.jpg" },
  { isbn: "9780441172719", title: "Dune", authorKeys: ["king"], category: "Fiction", language: "en", publicationYear: 1965, publisher: "Chilton Books", totalCopies: 3, description: "An epic science fiction saga of politics, religion, and survival on the desert planet Arrakis.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780441172719-L.jpg" },
  { isbn: "9780385199575", title: "The Stand", authorKeys: ["king"], category: "Fiction", language: "en", publicationYear: 1978, publisher: "Doubleday", totalCopies: 2, description: "A post-apocalyptic battle between good and evil after a deadly pandemic.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780307743688-L.jpg" },
  { isbn: "9780307743657", title: "The Shining", authorKeys: ["king"], category: "Fiction", language: "en", publicationYear: 1977, publisher: "Doubleday", totalCopies: 3, description: "A family caretaker's descent into madness at an isolated haunted hotel.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780307743657-L.jpg" },
  { isbn: "9780156013987", title: "Blindness", authorKeys: ["saramago"], category: "Fiction", language: "en", publicationYear: 1995, publisher: "Harcourt", totalCopies: 2, description: "A haunting allegory about a society struck by a sudden epidemic of blindness.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780156013987-L.jpg" },
  { isbn: "9780385333481", title: "The Last Juror", authorKeys: ["grisham"], category: "Fiction", language: "en", publicationYear: 2004, publisher: "Doubleday", totalCopies: 2, description: "A small-town journalist covers a murder trial that changes a Mississippi community.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780440241576-L.jpg" },
  { isbn: "9780385416344", title: "The Firm", authorKeys: ["grisham"], category: "Fiction", language: "en", publicationYear: 1991, publisher: "Doubleday", totalCopies: 3, description: "A young lawyer discovers dark secrets at a prestigious law firm.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780385416347-L.jpg" },
  { isbn: "9780553213690", title: "Les Miserables", authorKeys: ["hugo"], category: "Fiction", language: "en", publicationYear: 1862, publisher: "Signet Classics", totalCopies: 2, description: "An epic story of justice, redemption, and revolution in 19th-century France.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780451419439-L.jpg" },
  { isbn: "9780441569595", title: "It", authorKeys: ["king"], category: "Fiction", language: "en", publicationYear: 1986, publisher: "Viking", totalCopies: 2, description: "A group of friends confronts an ancient evil that preys on children in Derry, Maine.", coverUrl: "https://covers.openlibrary.org/b/isbn/9781501142970-L.jpg" },
  { isbn: "9780061120084", title: "To Kill a Mockingbird", authorKeys: ["lee"], category: "Fiction", language: "en", publicationYear: 1960, publisher: "Harper Perennial", totalCopies: 2, description: "A story of racial injustice and moral growth in the American South.", coverUrl: "https://covers.openlibrary.org/b/isbn/9780061120084-L.jpg" },
];

// Sanity: ensure we actually have 90+ unique ISBNs
export function assertSeedDataValid() {
  const isbns = new Set<string>();
  for (const b of SEED_BOOKS) {
    if (isbns.has(b.isbn)) throw new Error(`Duplicate seed ISBN: ${b.isbn}`);
    isbns.add(b.isbn);
    if (!/^97[89]\d{10}$/.test(b.isbn)) throw new Error(`Bad ISBN format: ${b.isbn} (${b.title})`);
  }
  const emails = new Set<string>();
  for (const u of SEED_USERS) {
    const e = u.email.toLowerCase();
    if (emails.has(e)) throw new Error(`Duplicate seed email: ${e}`);
    emails.add(e);
  }
}
