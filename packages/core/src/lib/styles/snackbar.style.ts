import {
  type ClassNameComponent,
  cx,
  defaultClassNames,
} from '../utils';
import { SnackbarInterface } from '../interfaces';

const snackbarConfig: ClassNameComponent<SnackbarInterface> = () => ({
  snackbar: cx('rounded bg-inverse-surface overflow-hidden'),
  container: cx(
    'ps-4 pe-2 max-w-full py-1 flex items-center flex-wrap',
  ),
  supportingText: cx('text-body-medium text-inverse-on-surface '),
  icon: cx(
    'ms-auto me-0 text-inverse-on-surface block focus-visible:outline-inverse-on-surface',
  ),
});

export const snackbarStyle = defaultClassNames<SnackbarInterface>(
  'snackbar',
  snackbarConfig,
);
