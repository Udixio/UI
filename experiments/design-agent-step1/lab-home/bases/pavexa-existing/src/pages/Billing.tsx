import { Button } from '@udixio/ui-react';
import { Section } from '../site/Layout';

export function Billing() {
  return (
    <>
      <section className="px-8 py-24">
        <h1 className="text-display-medium">Abonnements et facturation</h1>
        <p className="text-body-large mt-4 max-w-2xl">Lancez une offre par abonnement en quelques jours. Plus de 200 millions d'abonnements actifs sont déjà gérés par Pavexa.</p>
        <Button className="mt-8" label="Ouvrir un compte" variant="filled" href="/inscription" />
      </section>
      <Section id="formules" title="Toutes vos formules">
        <p className="text-body-large max-w-2xl">Mensuel, annuel, à l'usage, par siège, avec période d'essai : changez de formule sans toucher au code.</p>
      </Section>
      <Section id="factures" title="Des factures envoyées pour vous">
        <p className="text-body-large max-w-2xl">Chaque facture est créée, envoyée et payée automatiquement, avec la TVA de chaque pays.</p>
      </Section>
      <Section id="impayes" title="Moins d'impayés">
        <p className="text-body-large max-w-2xl">Les paiements échoués sont retentés au meilleur moment, et vos clients sont prévenus avant l'expiration de leur carte.</p>
      </Section>
    </>
  );
}
