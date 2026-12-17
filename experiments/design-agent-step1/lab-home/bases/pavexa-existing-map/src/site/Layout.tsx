import type { ReactNode } from 'react';
import { Button } from '@udixio/ui-react';

const links = [
  { href: '/', label: 'Accueil' },
  { href: '/paiements', label: 'Paiements' },
  { href: '/abonnements', label: 'Abonnements' },
  { href: '/clients', label: 'Clients' },
  { href: '/securite', label: 'Sécurité' },
  { href: '/tarifs', label: 'Tarifs' },
  { href: '/developpeurs', label: 'Développeurs' },
];

export function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-surface text-on-surface">
      <header className="flex items-center justify-between px-8 py-4">
        <a href="/" className="text-title-large font-bold text-primary">pavexa</a>
        <nav className="flex gap-6">
          {links.map((l) => (
            <a key={l.href} href={l.href} className="text-label-large">{l.label}</a>
          ))}
        </nav>
        <Button label="Ouvrir un compte" variant="filled" href="/inscription" />
      </header>
      <main>{children}</main>
      <footer className="px-8 py-12 text-body-small text-on-surface-variant">
        © 2026 Pavexa. Paiements en ligne pour les entreprises. Mentions légales · Confidentialité · Statut des services
      </footer>
    </div>
  );
}

export function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="px-8 py-16">
      <h2 className="text-headline-medium mb-6">{title}</h2>
      {children}
    </section>
  );
}
