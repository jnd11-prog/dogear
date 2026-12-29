export type Book = {
  /** Open Library work id, such as OL116336W */
  id: string;
  title: string;
  author: string;
  year: number | null;
  subjects: string[];
  /** Free to read online */
  free: boolean;
  /** Open Library cover id. Books saved before dogear had covers don't have the field. */
  cover?: number | null;
  /** The country its writer was looked up for. */
  place?: string;
};
