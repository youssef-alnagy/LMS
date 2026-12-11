-- NFR-02 performance data: adds 50,000 synthetic books (+ 2,000 authors) to an EXISTING, migrated LMS database.
-- Use a throw-away database, never the demo one:
--   docker compose exec -T postgres createdb -U lms -T lms lms_perf
--   docker compose exec -T postgres psql -U lms -d lms_perf < scripts/perf/seed-50k-books.sql
-- Synthetic ISBNs start with 990 so they never collide with real ones. Re-running adds nothing new.
BEGIN;

INSERT INTO authors (name)
SELECT 'Perf Author ' || g
FROM generate_series(1, 2000) AS g
WHERE NOT EXISTS (SELECT 1 FROM authors WHERE name = 'Perf Author 1');

INSERT INTO books (title, isbn, publisher, publication_year, language, description, category_id, total_copies, available_copies)
SELECT
  (ARRAY['Introduction to','Advanced','Practical','The Art of','Modern','Essentials of','A History of','Principles of'])[1 + g % 8]
    || ' ' ||
  (ARRAY['Algorithms','Databases','Networks','Physics','Poetry','Economics','Philosophy','Biology','Chemistry','Design'])[1 + (g / 8) % 10]
    || ' Vol. ' || g,
  '990' || lpad(g::text, 10, '0'),
  'Perf Press',
  1950 + g % 75,
  (ARRAY['en','ar','fr'])[1 + g % 3],
  'Synthetic book used for performance testing.',
  (SELECT id FROM categories ORDER BY id LIMIT 1 OFFSET (g % (SELECT count(*) FROM categories))),
  1 + g % 5,
  1 + g % 5
FROM generate_series(1, 50000) AS g
ON CONFLICT (isbn) DO NOTHING;

INSERT INTO book_authors (book_id, author_id)
SELECT b.id, a.id
FROM books b
JOIN authors a ON a.name = 'Perf Author ' || (1 + (substring(b.isbn from 4)::int % 2000))
WHERE b.isbn LIKE '990%'
ON CONFLICT DO NOTHING;

COMMIT;
ANALYZE books; ANALYZE authors; ANALYZE book_authors;
SELECT count(*) AS books FROM books;
