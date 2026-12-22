import type { ButtonInterface, FabMenuAction } from '@udixio/core';
import * as dom from '@udixio/core/dom';
import { iAdd } from '@udixio/icons-rounded-400/add';
import * as motion from '@udixio/motion';

export const variant: ButtonInterface['props']['variant'] = 'filled';
export const action: FabMenuAction = { id: 'a', label: 'Add', icon: iAdd };
// @ts-expect-error An action has a label.
export const unnamed: FabMenuAction = { id: 'a' };
export { dom, motion };
