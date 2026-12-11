export interface AuthorDto {
  id: number;
  name: string;
  biography: string | null;
  nationality: string | null;
  birthYear: number | null;
  deathYear: number | null;
  /** One notable achievement per line. */
  achievements: string | null;
  bookCount: number;
  createdAt: string;
  updatedAt: string;
}

/** List row: identity facts plus a short biography excerpt (the full texts are on the details page). */
export type AuthorListItem = Pick<
  AuthorDto,
  "id" | "name" | "nationality" | "birthYear" | "deathYear" | "bookCount"
> & {
  biographyExcerpt: string | null;
};
