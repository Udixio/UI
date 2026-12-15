# Surface: landing

Job: a first-time plant owner, arriving from a friend's link, understands in a few seconds what Brindille does for them and starts using it.

## Composition, top to bottom

1. Header: the `[placeholder] logo` box and the name "Brindille" as text in the hand. No navigation links, no sign-in link.
2. Hero, the most prominent thing on the screen: one `display-sm` hand heading that states the job in at most 6 words, one `body-lg` sentence below it saying it is free while in beta and runs in the browser with nothing to install, then the one `filled` Button that starts the app. There is no second button on the screen.
3. A single non-interactive care label (the signature), showing the brief's Pothos "Gus" watering as a worked example of what Brindille says. It sits beside the hero from 1024 px and directly under the Button on a phone. It is a real care label of the app, not a screenshot or a mock device frame.
4. The three facts. Each is a small care label: a hand line of at most 6 words, then one `body-lg` sentence. No icon, no number, no statistic. The first fact (the morning list) is first.
5. Footer: the two `[placeholder]` links, in `label-lg`, on `on-surface-variant`.

## Density

Low. At 390 px the hero heading, its sentence and the Button are all visible without scrolling. The whole page is at most three screens of height on a phone. There is no section that is only decoration.

## Phone and desktop

- 390 px: one column, facts stacked, the worked care label under the Button, the Button full width.
- 1440 px: hero in two columns (text and Button left, worked care label right) inside `max-w-5xl`; the three facts in three equal columns; the Button keeps its natural width.

## Signature

The care label appears twice on this screen: once as the worked example, once as the form of each fact. Both look identical (same surface, same hand size, `headline-sm`), so the page reads as one family of labels.

## Navigation

None. The Button is the only way into the app; the footer links are placeholders and lead nowhere. No anchor menu, no sticky bar, no back-to-top control.

## Left out

Hero imagery (the `[placeholder] photo` is not shown here: the page works without it), testimonials, press, user numbers, pricing, a feature grid with icons, a cookie or newsletter banner, any second call to action, any animated entrance.
