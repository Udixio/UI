import { Button, ThemeProvider } from '@udixio/ui-react';
import themeConfig from '../theme.config';

export default function App() {
  return (
    <div className="dynamic">
      <ThemeProvider config={themeConfig} />
      <Button label="Template" variant="filled" />
    </div>
  );
}
