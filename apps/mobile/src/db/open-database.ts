let inMemory = false;

/** True in a browser tab whose log is gone when the tab closes. */
export function isDatabaseInMemory(): boolean {
  return inMemory;
}

type Opening<T> = {
  /** Opens the database file. In a browser one tab at a time can have it. */
  file: () => Promise<T>;
  /** What to open when the file stays out of reach. Left out, the last error is thrown. */
  memory?: () => Promise<T>;
  attempts: number;
  waitMs: number;
};

/** Tries again for a while: just after a reload the previous page can still hold the file. */
export async function openDatabase<T>({ file, memory, attempts, waitMs }: Opening<T>): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await file();
    } catch (error) {
      if (attempt >= attempts) {
        if (!memory) throw error;
        inMemory = true;
        return memory();
      }
      await new Promise((resolve) => setTimeout(resolve, waitMs));
    }
  }
}

/** The browser's name for a file that another tab holds. */
export function isOpenInAnotherTab(error: Error): boolean {
  return error.message.includes("NoModificationAllowedError");
}
