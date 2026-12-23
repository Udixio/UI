/** See `dts-extensions.mjs`. */
export function writeImportExtensions(
  project: string,
): (filePath: string, content: string) => { content: string };
