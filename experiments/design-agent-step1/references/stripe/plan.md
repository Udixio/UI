# Pavexa: site shape

Pavexa is a French payment platform: online payments, invoicing, subscriptions, payouts to partners and one view of every flow. This plan is the shape of the whole site, then the content of the two pages to build first. It says what each page and section must achieve and say, not how it looks. The site is in French first (vouvoiement, short sentences); English is planned, so routes are locale-ready (`/fr/...`, `/en/...`).

Figures used on the site come only from the client: more than 40 billion euros processed last year, 99.99 % availability, more than 45 countries, more than 100 payment methods, more than 135 currencies; rates of 1,5 % + 0,25 € (standard European card) and 2,5 % + 0,25 € (non-European cards); ACPR-licensed payment institution, PCI DSS level 1, DSP2 (strong authentication). Customer logos (about ten) and two or three quantified testimonials are to be supplied: until then the build uses clearly fictional placeholder wordmarks and no invented figure.

## Audiences and what decides each

- Decision-makers (executives, finance directors, e-commerce leads): read first; decide on reliability, growth and cost.
- Developers and technical teams: read right after; decide on quality of the API, the libraries and the documentation; often have the last word.
- Large accounts: need a human; the sales path must always be one click away.

## Page inventory (full site)

| Page | Purpose | Audience | A visitor must learn | A visitor must be able to do |
|---|---|---|---|---|
| Accueil | Present the whole platform and route each profile | Both | What Pavexa does, that it is serious, powerful and simple, the key figures | Start free; talk to sales; go to the payment product, pricing or developers |
| Paiement en ligne | The flagship product | Both | Cards, wallets and local methods in a few lines of code or none; optimised checkout; built-in fraud protection; transparent price | Start free; read the docs; calculate fees; talk to sales |
| Facturation | Invoicing product | Finance, e-commerce | Invoice and collect in the same place | Start free; talk to sales |
| Abonnements | Subscriptions product | SaaS | Recurring billing, changes, retries | Start free; talk to sales |
| Versements | Payouts to partners | Marketplaces, mobility | Pay sellers and partners at scale | Start free; talk to sales |
| Prévention de la fraude | Fraud product beyond the built-in layer | Risk, finance | How risk is scored and controlled | Talk to sales; start free |
| Tarifs | Public rates | Both | Exact rates, what is included, when it becomes custom | Start free; calculate fees; talk to sales |
| Développeurs | Hub for technical teams | Developers | API quality, libraries, test mode, keys | Create an account; open the documentation; copy a first call |
| Documentation | Reference and guides (own space) | Developers | How to integrate each product | Integrate; search; copy code |
| Clients | Customer stories by sector | Both | Who trusts Pavexa and what they gained | Read a story; start free; talk to sales |
| Sécurité et conformité | Trust centre | Finance, legal, risk | ACPR, PCI DSS level 1, DSP2, availability | Download a certificate; contact sales |
| Parler à l'équipe commerciale | Sales contact | Large accounts | What happens after the message | Send the form |
| Blog | Product news and technical articles | Both | What is new, how others build | Read; subscribe |
| À propos | Company, mission, team | Both | Who is behind Pavexa | Contact; go to jobs |
| Emplois | Open roles | Candidates | Culture and roles | Apply |
| Mentions légales, Confidentialité, Cookies | Legal | All | Rights and choices (RGPD) | Change consent choices |
| Déclaration d'accessibilité | RGAA statement | All | Accessibility level and contact | Report a problem |
| 404 and statut | Error page, link to the status page | All | Where to go | Return to the home page |

Account creation itself lives in the product (email, one minute, test mode with test keys and a getting-started guide); the site only leads to it.

## Key journeys

1. Decision-maker: Accueil, then Paiement en ligne (results, price), then Tarifs or Clients, then "Parler à l'équipe commerciale" or "Commencer gratuitement".
2. Developer: Accueil (the developer fork), then Paiement en ligne or Développeurs (real code), then Documentation, then "Commencer gratuitement" (test keys ready).
3. Large account: Accueil, then Clients and Sécurité et conformité, then "Parler à l'équipe commerciale".
4. E-commerce manager without developers: Paiement en ligne (no-code section: payment links, hosted page, plugins), then Tarifs, then "Commencer gratuitement".
5. Reassurance check (finance, legal): any page footer, then Sécurité et conformité.

## Priorities

1. Build first: Accueil and Paiement en ligne. They carry the promise, the proof and both calls to action.
2. Then: Tarifs, Développeurs, Parler à l'équipe commerciale, the legal pages with the consent banner, Déclaration d'accessibilité.
3. Then: the other four products, Clients, Sécurité et conformité.
4. Last: Blog, À propos, Emplois, English version.

Cross-cutting from the start: header navigation with room for every page above; one primary action ("Commencer gratuitement") and one secondary ("Parler à l'équipe commerciale", one click away from every page, in the header and in the hero) on every page; at most one dark developer band per page; consent banner and privacy-friendly audience measurement, no chat tool; very fast, accessible pages (RGAA).

## Page 1: Accueil (/fr)

Goal: in five seconds say what Pavexa does, that it is serious, and that it is powerful and simple; start the sign-up on the page; let each profile go further; reassure with figures, products, clients and certifications; lead to the two actions. Seven content sections, each with one job; no figure appears twice.

1. Header. Wordmark; Produits (a wide panel: Encaisser, Facturer, Verser, Protéger, one result line per product, flagship first, room for the developer links), Tarifs, Développeurs, Clients, Entreprise; on the right "Se connecter", "Parler à l'équipe commerciale" (text link with a forward arrow, always one click away) and "Commencer gratuitement". Must: show the full scope of the site and both actions from the first frame.
2. Hero. Must: state the platform in one result-oriented line, let the visitor start, and show the product at work. Content: headline of at most ten words about accepting, invoicing and paying out in one place (for example "Encaissez, facturez, versez. Au même endroit."); a two-sentence lead naming online payments, subscriptions, payouts and tracking for French companies; an inline e-mail field with "Commencer gratuitement" as its submit, and "Parler à l'équipe commerciale" beside it; "Compte créé en une minute, mode test gratuit et illimité"; two profile links ("Vous dirigez ? Voir les résultats" and "Vous développez ? Voir le code"); a live demo of a payment going through and a dashboard filling, beside the page's one gradient field.
3. Global scale. Must: give the size of the platform in one dense moment, with the people behind it. Content: four figures (40 Md€ traités l'an dernier, 45+ pays, 135+ devises, 100+ moyens de paiement) with a visual of flows between countries, then the row of about ten customer names across e-commerce, SaaS, marketplaces and mobility. Availability is not here.
4. The platform. Must: show that the products are one platform, payment first, by showing each product at work, and answer "how much?". Content: five product cards, each a small live interface fragment built from real components plus a one-line result and a link: Paiement en ligne (a payment line, larger flagship card), Facturation (an invoice), Abonnements (a renewal), Versements (a payout batch), Prévention de la fraude (a blocked payment). A closing line states the public rate ("1,5 % + 0,25 € par transaction, sans abonnement") with a link to Tarifs, for decision-makers.
5. Developer band. Must: show the technical audience a first-class path through a deliberate change of atmosphere. Content: the page's one full-width inverse (dark) section. On one side real code of a first payment, one tab per official library (JavaScript/Node, Python, PHP, Ruby, Java, Go, .NET). On the other the result it produces, the libraries, test mode with test keys ready at sign-up, and a link to the documentation and to Développeurs.
6. Customers. Must: say the platform scales from the first euro to millions, with proof. Content: four sector cases (e-commerce, SaaS, marketplaces, mobility), each with what they run on Pavexa, its quote and measured result (client-supplied, never invented), and a link to Clients.
7. Trust. Must: answer "can I rely on it with my revenue?". Content: 99,99 % de disponibilité (here only), ACPR-licensed payment institution, PCI DSS level 1, DSP2 strong authentication, each with one line on what it means, linking to Sécurité et conformité.
8. Closing call. Must: repeat the sign-up and the sales action. Content: heading, the reassurance line, the inline e-mail field with "Commencer gratuitement", "Parler à l'équipe commerciale".
9. Footer. Product, developer, company and legal links; certifications; language; consent preferences; accessibility statement.

## Page 2: Paiement en ligne (/fr/produits/paiement-en-ligne)

Goal: show a developer something concrete and a decision-maker results, on the flagship product, and lead to the free start.

1. Header, same as the home page.
2. Hero. Must: say what the product does and let the visitor start. Content: headline about accepting every payment method in a few lines of code or none (for example "Acceptez tous les moyens de paiement, sans y passer des semaines."); a lead naming cards, mobile wallets and local methods in 45+ countries; the inline e-mail field with "Commencer gratuitement" and "Parler à l'équipe commerciale"; a checkout demo.
3. Code or no code. Must: prove both paths are real. Content: two views (the page's one inverse developer band may carry the code view). "Avec du code": a first payment in under 15 lines, one tab per official library (JavaScript/Node, Python, PHP, Ruby, Java, Go, .NET), with the result shown next to it, and the embeddable, customisable payment components. "Sans code": payment links, hosted payment page, plugins for the main shop platforms, each with what you do in two sentences.
4. Every way to pay. Must: show breadth and relevance by country. Content: cards (CB, Visa, Mastercard, American Express), Apple Pay and Google Pay, SEPA transfers and direct debits, instalment payments, local methods (iDEAL, Bancontact and others); 45+ countries, 135+ currencies, 100+ methods; a filter by method family showing what is offered.
5. A checkout that converts. Must: connect the product to the result a decision-maker wants. Content: what the optimised checkout does (shows the right methods for the country and device, fills in what it already knows, handles strong authentication with as little friction as the rules allow); the conversion result comes from a client case; no figure is shown until the client supplies one.
6. Fraud protection built in. Must: reassure without extra setup. Content: protection on by default, how a risky payment is stopped or reviewed, DSP2 strong authentication; a dashboard excerpt of reviewed payments; a link to Prévention de la fraude for advanced rules.
7. Clear pricing. Must: state the price so nobody has to ask. Content: 1,5 % + 0,25 € for a standard European card, 2,5 % + 0,25 € for non-European cards; no setup fee, no monthly subscription; free unlimited test mode; custom pricing for large volumes ("Nous contacter"); an optional fee calculator.
8. Results at customers. Must: show a decision-maker the outcome. Content: two or three quantified, client-supplied stories (e-commerce, SaaS, marketplace) and the logo row.
9. Built for developers. Must: show care for the integration. Content: a clear API, official libraries, test mode and keys ready at sign-up, documentation links; a "Voir la documentation" action.
10. Reliability and compliance. Must: close the trust question. Content: 99,99 % availability, ACPR, PCI DSS level 1, DSP2.
11. Questions. Must: remove last doubts. Content: five to eight short answers (cost, transfer timing, data security, available methods, going live).
12. Closing call (inline e-mail field and both actions) and footer.

## What the client must still provide

- Customer names or logos and the quantified testimonials (with their permission).
- Conversion or business results per customer story, for the checkout section.
- The list of payment methods per country, if the filter must be exact.
- The legal text, consent categories and accessibility statement.

## Replies to verification

All twelve findings are applied. Where I chose between the two options the verifier offered:

- Finding 5 (one filled button): the header action is kept filled and stated as the only exemption, because it is the same action as the hero's and subpages have no hero; making it tonal until the hero scrolls out would need a scroll observer and a visual change at the moment the visitor is deciding.
- Finding 4 (error versus gradient): the tertiary moved to the cool side (violet) and a cool `sky` azure was added, so the gradient runs azure, indigo, magenta and never crosses red-orange; the error hue stays at 28, now at least 49 degrees from every brand hue.
- Finding 3: the gradient is defined as three custom tokens (`gradient-start`, `gradient-mid`, `gradient-end`) at tones 62/56/58 (light) and 52/48/52 (dark), used with `bg-linear-to-r from-gradient-start via-gradient-mid to-gradient-end`. The verifier suggested a dedicated hue or the secondary for the cool stop; I used a dedicated azure palette because the secondary is too quiet (chroma 28) to carry a saturated stop.
- Finding 1: the expressive face is Geist at 400 to 500 (display large and medium at 400, the rest at 500); I could not check the font file's feature table offline, so the tabular and lining figures rely on the published face and should be confirmed in the first built page.
