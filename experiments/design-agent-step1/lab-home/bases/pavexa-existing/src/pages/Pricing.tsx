import { Button } from '@udixio/ui-react';
import { Section } from '../site/Layout';

export function Pricing() {
  return (
    <>
      <section className="px-8 py-24">
        <h1 className="text-display-medium">Tarifs</h1>
        <p className="text-body-large mt-4 max-w-2xl">Sans abonnement ni frais d'ouverture. Vous payez par paiement réussi.</p>
      </section>
      <Section id="standard" title="Standard">
        <p className="text-headline-small">1,5 % + 0,25 € par paiement par carte européenne standard</p>
        <p className="text-body-medium mt-2">Les autres moyens de paiement ont leur propre tarif, affiché dans votre tableau de bord.</p>
        <Button className="mt-6" label="Ouvrir un compte" variant="filled" href="/inscription" />
      </Section>
      <Section id="sur-mesure" title="Sur mesure">
        <p className="text-body-large">Pour les gros volumes, nous construisons un tarif avec vous.</p>
        <Button className="mt-6" label="Contacter l'équipe commerciale" variant="outlined" href="/contact" />
      </Section>
    </>
  );
}
