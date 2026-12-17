import { Card } from '@udixio/ui-react';
import { Section } from '../site/Layout';

const stories = [
  { name: 'Lumen', kind: 'Plateforme de vidéo à la demande', text: 'Lumen facture ses abonnés dans le monde entier avec Pavexa Abonnements.' },
  { name: 'Velto', kind: 'Place de marché de location entre particuliers', text: 'Velto verse à chaque propriétaire sa part, dans sa devise.' },
  { name: 'Ferment', kind: 'Boutique en ligne de produits fermentés', text: '« Nous avons fermé nos rapprochements du mois en une journée au lieu d’une semaine. » Inès Laurent, directrice financière.' },
];

export function Customers() {
  return (
    <>
      <section className="px-8 py-24">
        <h1 className="text-display-medium">Nos clients</h1>
        <p className="text-body-large mt-4 max-w-2xl">Des millions d'entreprises, de la start-up aux grands groupes cotés.</p>
      </section>
      <Section id="histoires" title="Ce qu'ils ont construit avec Pavexa">
        <div className="grid grid-cols-3 gap-4">
          {stories.map((s) => (
            <Card key={s.name} variant="outlined" className="p-6">
              <h3 className="text-title-large">{s.name}</h3>
              <p className="text-label-large text-on-surface-variant">{s.kind}</p>
              <p className="text-body-medium mt-4">{s.text}</p>
            </Card>
          ))}
        </div>
      </Section>
    </>
  );
}
