export interface AuthorDto {
  id: number;
  name: string;
  biography: string | null;
}

export interface AuthorListItem extends AuthorDto {
  bookCount: number;
}
