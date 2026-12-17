import { Section } from '../site/Layout';

export function Security() {
  return (
    <>
      <section className="px-8 py-24">
        <h1 className="text-display-medium">Sécurité</h1>
        <p className="text-body-large mt-4 max-w-2xl">Vos paiements et les données de vos clients sont protégés au plus haut niveau du secteur.</p>
      </section>
      <Section id="pci" title="Certifiés PCI DSS niveau 1">
        <p className="text-body-large max-w-2xl">Le plus haut niveau de certification de l'industrie des cartes de paiement, vérifié chaque année par un auditeur indépendant.</p>
      </Section>
      <Section id="chiffrement" title="Chiffrement de bout en bout">
        <p className="text-body-large max-w-2xl">Les numéros de carte sont chiffrés dès la saisie et ne transitent jamais en clair par vos serveurs.</p>
      </Section>
      <Section id="fraude" title="Détection de la fraude">
        <p className="text-body-large max-w-2xl">Chaque paiement est analysé par notre modèle d'apprentissage automatique avant d'être accepté.</p>
      </Section>
      <Section id="disponibilite" title="99,999 % de disponibilité">
        <p className="text-body-large max-w-2xl">L'état de nos services est publié en temps réel sur notre page de statut.</p>
      </Section>
    </>
  );
}
