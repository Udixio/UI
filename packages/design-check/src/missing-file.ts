// The one check the commands make of a missing file: a read that finds nothing there is not a failure, and each command reads
// the absence of a file the same way.

/** Whether an error is the one a missing file gives (ENOENT). Any other error is a failure, and the caller lets it through. */
export function isMissingFile(error: unknown): boolean {
  return (
    error instanceof Error && (error as NodeJS.ErrnoException).code === 'ENOENT'
  );
}
