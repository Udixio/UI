import { ThemeProvider } from '@udixio/ui-react';
import themeConfig from '../theme.config';
import { AddPlantScreen } from './AddPlantScreen';

export default function App() {
  return (
    <div className="dynamic min-h-dvh">
      <ThemeProvider config={themeConfig} />
      <AddPlantScreen />
    </div>
  );
}
