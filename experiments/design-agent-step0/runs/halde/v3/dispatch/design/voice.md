# Voice

Halde talks like a rider on the radio: the fact, then stop. Sentence case everywhere. The name is "Halde", always with a capital H. The cooperative says "we" on the public page and says nothing about itself on the board.

## Word list

| Write                                                            | Never write                    |
| ---------------------------------------------------------------- | ------------------------------ |
| job (on the board)                                               | order, task, ticket            |
| delivery (the thing a customer books, and the new-delivery form) | shipment, package order        |
| rider                                                            | driver, courier partner, agent |
| pickup, drop-off                                                 | collection, destination        |
| ready from, deliver by                                           | ETA, SLA, window               |
| assign                                                           | allocate, dispatch to          |
| unassigned                                                       | pending, open                  |
| late                                                             | delayed, at risk               |
| cargo bike                                                       | cargo vehicle                  |
| book                                                             | reserve, request a quote       |
| business account                                                 | enterprise plan                |
| zone A, zone B, zone C                                           | tier, band                     |

## Numbers, dates, units

- Times are 24-hour, two digits each side: `10:42`, `07:30`. A range is `07:30 to 19:00`.
- Prices have the euro sign first and two decimals: `€6.50`, `€13.00`. A supplement has its sign: `+€4.00`. A sum is shown whole: `€9.00 + €4.00 = €13.00`.
- Durations are digits, a space and `min`: `60 min`. Distances: `3 km`. Weights: `10 kg`, `80 kg`.
- A job number is `H-` and four digits: `H-2291`. A zone is the word and its letter: `Zone B`.
- A day is written `Tue 14 Apr`; the days of a range are `Monday to Friday` in full on the public page.
- Counts are digits, from one up: "6 riders", "We are 9 bike couriers."

## Message patterns

| Moment    | Pattern                               | Example                                 |
| --------- | ------------------------------------- | --------------------------------------- |
| Empty     | What is not there, then the way out.  | No jobs on the board.                   |
| Error     | What was not done, then what to fix.  | Not created. Drop-off address is empty. |
| Success   | What happened, to what, to whom.      | Delivery created and assigned to Ines.  |
| First use | One line on what the screen holds.    | Jobs of the day, unassigned first.      |
| Blocked   | The reason, in the field's own terms. | Cargo goes to a rider on a cargo bike.  |

An error sits under its field, in the field's `errorText`, and names the field. A success is a line of text on the page, not a toast.

## Labels

- A button starts with a verb: `New delivery`, `Assign`, `Create delivery`, `Book by phone`. Two words at most when the screen already says the object.
- A field label is the noun, with no colon and no "enter": `Pickup address`, `Contact name`, `Ready from`.
- A state is one or two words: `Unassigned`, `Assigned`, `Picked up`, `Late`, `Delivered 10:18`, `Problem: nobody at drop-off`.

## Do and don't

| Do                                                        | Don't                                               |
| --------------------------------------------------------- | --------------------------------------------------- |
| Cargo goes to a rider on a cargo bike.                    | Oops! Only cargo-bike riders can take this one.     |
| H-2293 is unassigned. Ready from 10:30, deliver by 12:30. | Heads up, a delivery still needs a rider!           |
| Zone B, standard: delivered within 90 min, €9.00.         | Fast, reliable delivery at a great price.           |
| Express: picked up within 15 min, delivery time halved.   | Need it yesterday? Go express!                      |
| Phone the dispatch desk or ask for a business account.    | Get started with Halde today.                       |
| We are 9 bike couriers. The riders own the cooperative.   | We are on a mission to reimagine city logistics.    |
| Not created. Drop-off address is empty.                   | Something went wrong. Please try again.             |
| Goods entrance at the back                                | Kindly note that the goods entrance is at the rear. |
