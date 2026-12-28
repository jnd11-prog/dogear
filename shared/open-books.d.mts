export type Book = {
  /** Open Library work id, such as OL116336W */
  id: string;
  title: string;
  author: string;
  year: number | null;
  subjects: string[];
  /** Free to read online */
  free: boolean;
};
