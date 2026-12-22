// Where the pictures live. On a phone: files in the app's own private folder
// (photoFiles.native.ts). On the web link: the browser's storage (photoFiles.ts).
// Nothing here can reach a server.

export interface PhotoFiles {
  /**
   * Takes in a small picture from temporary storage under this name. The
   * address can be shown right away; `saved` says whether it was stored.
   */
  keep(id: string, tempUri: string): { uri: string; saved: Promise<boolean> };
  /** A kept picture's address, or null when the picture is gone. */
  uri(id: string): string | null | Promise<string | null>;
  remove(ids: readonly string[]): Promise<void>;
  /** Throws away a picture that was never kept. */
  dropTemp(tempUri: string): void;
}
