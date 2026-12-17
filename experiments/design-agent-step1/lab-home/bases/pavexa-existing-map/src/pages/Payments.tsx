import { Button, Card } from '@udixio/ui-react';
import { Section } from '../site/Layout';

const methods = ['Carte bancaire', 'Apple Pay', 'Google Pay', 'Virement', 'Prélèvement SEPA', 'Plus de 100 moyens locaux'];

export function Payments() {
  return (
    <>
      <section className="px-8 py-24">
        <h1 className="text-display-medium">Paiements</h1>
        <p className="text-body-large mt-4 max-w-2xl">Acceptez les paiements en ligne et en magasin, dans plus de 135 devises, avec une seule intégration.</p>
        <Button className="mt-8" label="Ouvrir un compte" variant="filled" href="/inscription" />
      </section>
      <Section id="moyens" title="Tous les moyens de paiement de vos clients">
        <div className="grid grid-cols-3 gap-4">
          {methods.map((m) => (
            <Card key={m} variant="outlined" className="p-6 text-title-medium">{m}</Card>
          ))}
        </div>
      </Section>
      <Section id="pages" title="Liens et pages de paiement">
        <p className="text-body-large max-w-2xl">Envoyez un lien par e-mail ou par message, ou utilisez notre page de paiement hébergée : aucun code n'est nécessaire.</p>
      </Section>
      <Section id="conversion" title="Plus de paiements acceptés">
        <p className="text-body-large max-w-2xl">Nous présentons à chaque client les moyens de paiement de son pays, et nous relançons automatiquement les paiements refusés pour une raison passagère.</p>
      </Section>
      <Section id="pays" title="Présents dans 46 pays">
        <p className="text-body-large max-w-2xl">Encaissez dans plus de 135 devises et recevez vos fonds dans la vôtre.</p>
      </Section>
    </>
  );
}
