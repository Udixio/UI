# PricingSummary

Generic, built by the team. The public price, stated plainly.

## When to use

- On the product page and the pricing page. Not as a three-tier comparison: there is one rate card.

## Structure and hierarchy

- Two rates in the expressive face: "1,5 % + 0,25 €" (carte européenne standard) and "2,5 % + 0,25 €" (cartes hors Europe).
- Three plain facts under them: aucun frais d'installation, aucun abonnement mensuel, mode test gratuit et illimité.
- A line for large volumes with a tonal Button "Nous contacter". A filled Button "Commencer gratuitement" is the main action.
- An optional fee calculator: a TextField (`suffix="€"`, `mask` for digits) and the computed fee as live text (`aria-live="polite"`).

## Brand customisation

- A Card (`filled`) around the rates; no ribbons, no "most popular".
- Rates, amounts and the calculator result use `tabular-nums lining-nums`; figures right-aligned in the calculator.

## Keep

- Amounts always with their currency and what they apply to; the calculator states its assumption (carte européenne standard).
