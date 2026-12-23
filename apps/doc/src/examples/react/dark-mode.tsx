import { useEffect, useState } from 'react';
import { Switch } from '@udixio/ui-react';

export default function DarkModeSwitch() {
  const [dark, setDark] = useState(false);

  // In an effect: the server does not know the choice.
  useEffect(() => {
    setDark(document.documentElement.classList.contains('dark'));
  }, []);

  const change = (next: boolean) => {
    document.documentElement.classList.toggle('dark', next);
    localStorage.setItem('theme', next ? 'dark' : 'light');
    setDark(next);
  };

  return (
    <Switch aria-label="Dark mode" checked={dark} onCheckedChange={change} />
  );
}
