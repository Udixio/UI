# Surface: landing

Job: a business owner learns what Halde carries, by when and for how much, and how to book.

## Composition, top to bottom

1. Header band (black): the name "Halde" at the left, one `filled` button `Book` at the right that jumps to the booking block. No other navigation.
2. One sentence under the band: who we are and what we do, in the voice's plain form. No headline that promises a feeling. The page title is the `text-headline-large` line that says what Halde carries, for example "Bike couriers: envelopes, boxes to 10 kg, cargo to 80 kg." (inferred)
3. The tariff: the zone table, then the supplement table, directly under the sentence. This is the single most prominent thing: the price column is set in `text-headline-medium` in the monospaced face, flush right; the other columns stay in the body size.
4. Booking block, boxed on `surface-container-lowest`: two ways to book, each one ruled row: phone the dispatch desk (the number is a placeholder), ask for a business account (the email is a placeholder). One `filled` button at most.
5. What we carry: three ruled rows, one per load, each with its weight in the monospaced face.
6. Opening hours: two ruled rows, a day range and a time range.
7. Who we are: one sentence, no more.
8. Footer band (black): the three legal links as placeholders.

## Density

Medium-high. A printed page, not a poster: sections are cut by rules and stacked tight, with no empty band between them.

## 1440 px and 390 px

- At 1440 px the tariff table takes about 7 of 12 columns and the booking block sits to its right, so the price and the way to book are in the first screen without scrolling. Carry, hours and who-we-are are three columns under them.
- At 390 px everything is one column in the order above, with the booking block right after the supplement table. The tables keep their columns: no horizontal scroll, no table turned into cards. The `Book` button stays in the band.

## Signature

The tariff set like a timetable: ruled rows, the header on a 2px rule, zone letters and prices in the monospaced face and aligned.

## Left out

Testimonials, customer logos, statistics, a map, a carousel, a FAQ, a contact form, an image, an icon, a gradient, a second `filled` button. A zone is named by its letter and its distance only.
