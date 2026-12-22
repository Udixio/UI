import type { Motion } from '@udixio/ui-angular';
import * as udixio from '@udixio/ui-angular';

type Split = ReturnType<Motion['split']>;

export const split: Split = 'words';
// @ts-expect-error A text is split into its characters, its words or its lines.
export const unknownSplit: Split = 5;
export { udixio };
