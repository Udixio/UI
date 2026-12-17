import { Button } from '@udixio/ui-react';
import { Section } from '../site/Layout';

export function Developers() {
  return (
    <>
      <section className="px-8 py-24">
        <h1 className="text-display-medium">Développeurs</h1>
        <p className="text-body-large mt-4 max-w-2xl">Intégrez les paiements en quelques lignes, testez sans risque, passez en production quand vous êtes prêt.</p>
      </section>
      <Section id="api" title="API et webhooks">
        <p className="text-body-large">Une API REST, des webhooks pour chaque événement, des bibliothèques pour Node, Python, PHP, Ruby, Java et Go.</p>
      </Section>
      <Section id="test" title="Mode test">
        <p className="text-body-large">Le mode test est ouvert dès la création du compte, avec des cartes de test pour chaque cas.</p>
      </Section>
      <Section id="docs" title="Documentation">
        <Button label="Lire la documentation" variant="filled" href="https://docs.pavexa.com" />
      </Section>
    </>
  );
}
