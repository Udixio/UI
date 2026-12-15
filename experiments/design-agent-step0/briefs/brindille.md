# Brief: Brindille

Written by the client. Every figure, date, plant list and task below is **sample data**, invented for this brief; it is the only data the screens may show.

## The product and its one job

Brindille is a gardening companion for people who are new to plants. Its one job: each day, tell the owner which of their plants needs something and exactly what to do, in a way a complete beginner can follow in two minutes.

It runs in the browser, mostly on a phone. It knows 40 common houseplants and balcony herbs and adjusts its advice to the season. It is free while in beta.

## The audience

Adults aged roughly 25 to 45 who live in a flat and have just acquired their first plants: a gift, a move, a supermarket basil. Most have lost a plant before and concluded they "don't have the knack". They do not know plant names, soil types or what "moderate watering" means. They open the app in the morning, standing in the kitchen, one hand busy.

They are not hobby gardeners, collectors or people who enjoy tracking things.

## How it should feel

Three adjectives: **warm, calm, encouraging**.

Three it must never be: **clinical, childish, pushy**.

We are comfortable with a familiar, standard app feel. Our users live on their phones and nothing should need explaining; we do not need to look unlike everything else. Soft and rounded is fine by us.

## References

Loved:

- The handwritten care label a friend ties to a cutting when they give it to you: a few words, in a human hand, only what matters.
- A good beginner's cookbook: one step at a time, one picture per step, wide margins, nothing assumed.
- A small neighbourhood plant shop where the owner remembers what you bought last time.

Hated:

- The garden-centre flyer: starbursts, sale stickers, ten typefaces, everything shouting at once.
- The luxury houseplant boutique: white on white, tiny grey text, plants shown as trophies in flats nobody lives in.
- Phone apps that scold: red counters, alarm wording, messages that open with what you did wrong.

## Real material available

None. We have no logo, no colours, no typefaces, no photographs, no illustrations, no testimonials, no press, no user numbers and no app-store listing. Wherever a screen needs one of these, show a placeholder labelled `[placeholder]`.

The name is "Brindille", always written with a capital B.

## The three screens

### Screen: `landing`

The public web page a person lands on from a link a friend sent.

Job: a first-time plant owner understands in a few seconds what Brindille does for them and starts using it.

What it can show:

- The name and what the product does (see "The product and its one job").
- What Brindille does, as three facts:
  1. Each morning it lists the plants that need something today and says exactly what to do.
  2. It knows 40 common houseplants and balcony herbs.
  3. It adjusts to the season, so it does not ask for the same thing in January and in July.
- It is free while in beta and runs in the browser, with nothing to install.
- One way in: start using the app.
- A footer with contact and legal links, all `[placeholder]`.

### Screen: `today`

The home of the app, opened every morning.

Job: the owner sees what their plants need today, does it, and marks it done.

Sample data (the sample day is Tuesday 14 April):

The owner's plants:

| Plant       | Nickname | Where it lives             |
| ----------- | -------- | -------------------------- |
| Basil       | none     | Kitchen windowsill         |
| Pothos      | "Gus"    | Living-room shelf          |
| Monstera    | none     | Living room, by the window |
| Mint        | none     | Balcony                    |
| Snake plant | "Spike"  | Bedroom                    |

Tasks:

| Plant               | Task                                           | When                    | State                 |
| ------------------- | ---------------------------------------------- | ----------------------- | --------------------- |
| Pothos "Gus"        | Water, 200 ml                                  | Was due Monday 13 April | Not done (1 day late) |
| Basil               | Water, 100 ml                                  | Today                   | Not done              |
| Monstera            | Turn the pot a quarter turn towards the window | Today                   | Not done              |
| Mint                | Pinch off the flowering tips                   | Today                   | Done at 07:40         |
| Basil               | Water, 100 ml                                  | Thursday 16 April       | Upcoming              |
| Snake plant "Spike" | Water, 150 ml                                  | Thursday 23 April       | Upcoming              |

From this screen the owner can also reach the screen that adds a plant.

### Screen: `add-plant`

Reached from `today`.

Job: a plant is added with enough information for Brindille to schedule its care.

What Brindille needs to know about a plant:

- Which plant it is, chosen from the catalogue. Sample of the catalogue: Basil, Mint, Rosemary, Pothos, Monstera, Snake plant, Spider plant, Peace lily, Aloe vera, Boston fern.
- A nickname (optional).
- Where it lives: a free label such as "Kitchen windowsill".
- How much light it gets there: bright, medium or low.
- Pot size: small (up to 12 cm), medium (13 to 20 cm) or large (over 20 cm).
- When it was last watered: today, a few days ago, or not known.

Sample entry: Peace lily, nickname "Lily", "Bathroom shelf", low light, medium pot, last watered a few days ago. With that entry Brindille schedules: water, 250 ml, Wednesday 15 April.
