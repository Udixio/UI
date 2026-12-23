import type { Dialog, Motion, RadioGroup, Select } from '@udixio/ui-angular';
import * as udixio from '@udixio/ui-angular';

type Split = ReturnType<Motion['split']>;
type DialogRole = ReturnType<Dialog['role']>;
type RadioGroupValue = ReturnType<RadioGroup['value']>;
type SelectOptions = ReturnType<Select['options']>;

export const split: Split = 'words';
// @ts-expect-error A text is split into its characters, its words or its lines.
export const unknownSplit: Split = 5;
export const role: DialogRole = 'alertdialog';
// @ts-expect-error A dialog is a dialog or an alert.
export const unknownRole: DialogRole = 'menu';
export const payment: RadioGroupValue = 'card';
// @ts-expect-error The value of a group is a text.
export const unknownPayment: RadioGroupValue = 5;
export const options: SelectOptions = [{ value: 'fr', label: 'France' }];
// @ts-expect-error An option has a value.
export const unnamedOptions: SelectOptions = [{ label: 'France' }];
export { udixio };
