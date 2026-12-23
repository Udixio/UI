import type { ReactNode } from 'react';
import { generateThemeCss } from '@udixio/ui-react';
import themeConfig from '../theme.config';
import './global.css';
import { Providers } from './providers';

export const metadata = { title: 'Udixio UI in Next.js' };

export default async function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <html lang="en">
      <body className="dynamic bg-surface text-on-surface">
        <Providers initialCss={await generateThemeCss(themeConfig)} />
        {children}
      </body>
    </html>
  );
}
