import { Button, useDialogStyle } from '@udixio/ui-react';

const title = 'Delete album?';

/**
 * The surface of a `Dialog`, drawn with the component's own styles: the component itself renders nothing on the server, and
 * an open one makes the page around the tile inert.
 */
export function DialogScene() {
  const styles = useDialogStyle({
    title,
    variant: 'basic',
    isOpen: true,
    hasActions: true,
    className: 'w-70 shrink-0 scale-90 shadow-1',
  });

  return (
    <div className={styles.dialog}>
      <div className={styles.header}>
        <p className={styles.title}>{title}</p>
      </div>
      <div className={styles.content}>Its photos stay in your library.</div>
      <div className={styles.actions}>
        <Button size="small" variant="text" label="Cancel" />
        <Button size="small" variant="text" label="Delete" />
      </div>
    </div>
  );
}
