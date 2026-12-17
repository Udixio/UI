---
name: Brindille
description: Brand and design rules for Brindille, a daily plant-care companion for beginners.
sourceColor: '#5F7F3E'
---

# Brindille

Brindille is a website, used mostly on a phone, that tells you each morning which of your plants needs something and exactly what to do.

Index: `design/components.md` lists the generic components this product uses, with their guidelines.

## Who it is for

- Adults of about 25 to 45 who live in a flat and have just got their first plants: a gift, a move, a supermarket basil.
- Most have already lost a plant and think they have "no green thumb".
- They know no plant names and no gardening words (nobody has explained "arrosage modéré" to them).
- They open it in the morning, standing in the kitchen, one hand busy with a coffee.
- They are not gardeners, collectors or people who like dashboards.

## Temperament

Warm, calm, encouraging. Never cold like a lab, syrupy, or insistent. Someone who forgot to water must feel helped, never told off.
The reference is the small label stuck in the pot of a cutting a friend gives you: a few words, only what matters, nothing to decode.

## Rules that hold on every screen

- One main action per screen: a single filled Button or Fab (a page that repeats it, such as a landing page, repeats the same label and destination). Every other action is tonal, outlined or text, and never louder than the main one.
- The first thing on a screen is what to do, or what the page offers, in the display or headline serif.
- On a phone the main action sits within thumb reach, in the lower half of the screen or in the Fab.
- Colours come from the theme tokens only. Surfaces are the cream surface tokens: no white or grey panels, no hard-coded hex.
- Text that carries information (a task, an amount, a date) is 16px or more (body-large or title-medium). label-small is for captions only.
- Every tappable element is at least 48px high and wide, with at least 8px between neighbours.
- A late task is shown in the tertiary (terracotta) colours with soft wording such as "prévu hier". The error (red) colours are only for a form field that cannot be saved.
- Dates are written in full French ("mardi 14 avril") and times as "7 h 40".
- Anything we do not have yet (logo, photo, drawing, contact, legal link, team) is a visible box or line marked `[placeholder]`. Nothing is invented: no fake review, no figure, no stock photo.
- The name is always "Brindille", with a capital B. Everything shown to the user is in French.
- Every colour pairing holds in light and in dark.
- Long text stays in one column, under about 65 characters per line.
- Motion is short and quiet: nothing loops, bounces or celebrates, and reduced motion is respected.

## Why each theme choice

- **Source colour, a leaf green with a touch of yellow (#5F7F3E).** It is the colour of a plant that is alive, and the yellow keeps it warm. A blue-green or mint would feel like a lab; a bright green like a garden-centre leaflet.
- **Variant Udixio.** It follows the source's own gentle saturation, so every green stays soft and nothing shouts. It is also the variant that accepts our two palette overrides below.
- **Terracotta as the second colour.** It is the colour of the pot, 90 degrees round the colour wheel from the leaf. It marks "today" and "late" so the app can speak of lateness without alarm red.
- **Cream instead of grey surfaces.** The neutral palette leans towards yellow, like paper, so screens feel like a kitchen and not a clinic.
- **Contrast 0.25, a little above standard.** The app is read standing, in morning light, on a phone, so text is a notch stronger than normal, without the harshness of maximum contrast.
- **Fraunces for display and headline.** A soft serif with a human hand: it gives the few big words the warmth of a handwritten note and stays easy to read. Weights 400 to 600 only.
- **Nunito Sans for everything else.** An open, friendly sans whose letters stay clear at small sizes on a phone, with full French accents. Both faces are free and widely available.

## Defaults we refuse

- The default Material purple, and any colour not derived from the leaf green.
- Red, warning icons, counters and alarm badges for a task that was missed.
- White or cold grey clinical surfaces, and thin grey small text.
- A dense dashboard: several competing blocks, promotion banners, everything bold at once.
- Gamification: streaks, scores, confetti, levels.
- Stock plant photos or glossy magazine images: use `[placeholder]` instead.
- Modal pop-ups for simple confirmations: a short Snackbar is enough.
- Upper-case labels and tiny type used to look "premium".
