import { Button, Card } from '@udixio/ui-react';
import { Section } from '../site/Layout';

const products = [
  { name: 'Paiements', text: 'Acceptez la carte, Apple Pay, Google Pay, le virement, le prélèvement SEPA et plus de 100 moyens de paiement.' },
  { name: 'Liens et pages de paiement', text: 'Encaissez sans site, avec un lien ou une page de paiement hébergée.' },
  { name: 'Abonnements et facturation', text: 'Facturez chaque mois, relancez les impayés, gérez les changements de formule.' },
  { name: 'Places de marché', text: 'Versez à chaque vendeur sa part, dans sa devise, sans tableur.' },
  { name: 'Fraude', text: 'Chaque paiement est analysé par notre modèle d’apprentissage automatique.' },
];

export function Home() {
  return (
    <>
      {/* 1. Hero */}
      <section id="hero" className="px-8 py-24">
        <h1 className="text-display-large max-w-3xl">L'infrastructure de paiement pour développer votre chiffre d'affaires.</h1>
        <p className="text-body-large mt-6 max-w-2xl">
          Encaissez, suivez, remboursez et soyez payé au même endroit, dans le monde entier. Une seule plateforme,
          une seule intégration, un seul tableau de bord.
        </p>
        <div className="mt-8 flex gap-4">
          <Button label="Ouvrir un compte" variant="filled" href="/inscription" />
          <Button label="Contacter l'équipe commerciale" variant="outlined" href="/contact" />
        </div>
      </section>

      {/* 2. Products */}
      <Section id="produits" title="Tout ce qu'il faut pour encaisser">
        <div className="grid grid-cols-3 gap-4">
          {products.map((p) => (
            <Card key={p.name} variant="outlined" className="p-6">
              <h3 className="text-title-medium">{p.name}</h3>
              <p className="text-body-medium mt-2">{p.text}</p>
            </Card>
          ))}
        </div>
      </Section>

      {/* 3. Customers */}
      <Section id="clients" title="Ils nous font confiance">
        <p className="text-title-large text-on-surface-variant">Lumen · Velto · Ferment</p>
      </Section>

      {/* 4. Developers */}
      <Section id="developpeurs" title="Pensé pour les développeurs">
        <p className="text-body-large max-w-2xl">
          Une API claire, des webhooks, des bibliothèques pour les langages courants et une documentation publique.
          Le mode test est disponible dès l'ouverture du compte.
        </p>
        <Button className="mt-6" label="Lire la documentation" variant="text" href="/developpeurs" />
      </Section>

      {/* 5. Security and scale */}
      <Section id="securite" title="Fiable à toutes les échelles">
        <ul className="grid grid-cols-3 gap-6 text-title-large">
          <li>1 400 milliards de dollars traités en 2024</li>
          <li>99,999 % de disponibilité</li>
          <li>Certifiés PCI DSS niveau 1</li>
        </ul>
      </Section>

      {/* 6. Pricing */}
      <Section id="tarifs" title="Des tarifs simples">
        <p className="text-body-large">Payez seulement ce que vous utilisez. Contactez-nous pour en savoir plus.</p>
        <Button className="mt-6" label="Voir les tarifs" variant="text" href="/tarifs" />
      </Section>

      {/* 7. Final call to action */}
      <section id="cta" className="px-8 py-24">
        <h2 className="text-headline-large">Prêt à commencer ?</h2>
        <p className="text-body-large mt-4">Ouvrez un compte en quelques minutes, ou parlez à notre équipe.</p>
        <div className="mt-8 flex gap-4">
          <Button label="Ouvrir un compte" variant="filled" href="/inscription" />
          <Button label="Contacter l'équipe commerciale" variant="outlined" href="/contact" />
        </div>
      </section>
    </>
  );
}
