# Brief: Halde

Written by the client. Every tariff, time, job, address, business name and rider name below is **sample data**, invented for this brief; it is the only data the screens may show.

## The product and its one job

Halde is the dispatch tool of a small bike-courier cooperative in a mid-sized city. Its one job: the dispatcher sees every delivery of the day and gets each one onto the right rider in time.

It has a public page where local businesses find out what we carry and how to book, and an internal tool used by whoever is on dispatch that day.

## The audience

Inside: the dispatcher. We are nine rider-members and we take the dispatch desk in turns, so the dispatcher is a courier, not an office worker. They sit at a desktop screen from 07:30 to 19:00 with the phone on their shoulder, and sometimes cover the desk from their own phone between two jobs. They know the city, the riders and the customers by heart; what they lack is time. They read the board dozens of times an hour.

Outside: owners and managers of local businesses (print shops, labs, bakeries, law firms) who need something across town today and want to know three things: can you carry it, by when, for how much.

## How it should feel

Three adjectives: **dense, sharp, blunt**.

Three it must never be: **playful, soft, glossy**.

Our own taste, and we hold to it: square corners, no shadows, high contrast, and figures (times, prices, job numbers) set in a monospaced face so columns line up. We want as much on the screen as can be read at a glance. We do not want it to look like a phone app that was stretched onto a desktop.

## References

Loved:

- A printed railway timetable: nothing but rows, times that line up, and you find your train in two seconds.
- The carbon-copy waybill we used to fill in by hand: boxes, ruled lines, a number in the corner.
- The work-order board in a bike workshop: tickets in columns, a name on each, the late ones obvious.

Hated:

- Delivery start-up apps: pastel blobs, cartoon scooters, round everything, a mascot.
- Enterprise logistics suites: twenty-colour dashboards, gauges, gradients, three clicks to see one job.
- The modern software landing page: floating glass cards, glowing buttons, a headline about "reimagining" something.

## Real material available

None. We have no logo, no colours, no typefaces, no photographs, no illustrations, no testimonials, no customer logos, no statistics to publish and no map. Wherever a screen needs one of these, show a placeholder labelled `[placeholder]`.

The name is "Halde", always written with a capital H.

## The three screens

### Screen: `landing`

The public page a local business reaches when it looks us up.

Job: a business owner learns what we carry, where, by when and for how much, and knows how to book.

What it can show:

- Who we are: a cooperative of nine bike couriers, owned by its riders.
- What we carry: envelopes and documents; boxes up to 10 kg; cargo-bike loads up to 80 kg.
- Opening hours: Monday to Friday 07:30 to 19:00, Saturday 09:00 to 14:00.
- Tariffs. The zone is that of the drop-off address. The delivery time counts from the moment the parcel is ready for pickup:

| Zone | Distance from the centre | Standard (delivered within) | Price  |
| ---- | ------------------------ | --------------------------- | ------ |
| A    | up to 3 km               | 60 min                      | €6.50  |
| B    | up to 7 km               | 90 min                      | €9.00  |
| C    | up to 12 km              | 120 min                     | €13.50 |

| Supplement | Meaning                                                           | Price  |
| ---------- | ----------------------------------------------------------------- | ------ |
| Express    | Picked up within 15 min, delivery time halved                     | +€4.00 |
| Cargo      | Load over 10 kg, up to 80 kg, on a cargo bike; same delivery time | +€5.00 |

- How to book: phone the dispatch desk, or ask for a business account (monthly invoice). Phone number and email are `[placeholder]`.
- A footer with the legal links, all `[placeholder]`.

### Screen: `dispatch`

The dispatcher's board, open all day.

Job: the dispatcher sees at a glance which jobs are unassigned or at risk of being late, and assigns a rider.

Sample data (the sample moment is Tuesday 14 April, 10:42):

Riders:

| Rider | State             | Bike     | Open jobs |
| ----- | ----------------- | -------- | --------- |
| Anouk | On a job          | Standard | 2         |
| Bram  | On a job          | Cargo    | 1         |
| Ines  | Free              | Standard | 0         |
| Kofi  | On a job          | Standard | 3         |
| Lena  | Break until 11:00 | Standard | 0         |
| Tomas | Off today         | Cargo    | 0         |

Jobs (zone, "ready from" and "deliver by" follow the tariff above; a cargo load goes to a rider on a cargo bike):

| Job    | State                       | Service  | Load     | Pickup                              | Drop-off                            | Zone | Ready from | Deliver by | Rider |
| ------ | --------------------------- | -------- | -------- | ----------------------------------- | ----------------------------------- | ---- | ---------- | ---------- | ----- |
| H-2291 | Unassigned                  | Express  | Envelope | Corbel Print, 14 Foundry Lane       | Hartwell Notary, 3 Canal Street     | A    | 10:42      | 11:12      | none  |
| H-2292 | Unassigned                  | Standard | Box      | Sorrel Dental Lab, 51 Mill Road     | Dr Vance Practice, 8 Station Square | B    | 10:40      | 12:10      | none  |
| H-2293 | Unassigned                  | Standard | Cargo    | Oatfield Bakery, 2 Market Row       | Quay Canteen, 77 Harbour Road       | C    | 10:30      | 12:30      | none  |
| H-2284 | Assigned                    | Standard | Envelope | Hartwell Notary, 3 Canal Street     | Court Registry, 1 Assize Street     | A    | 10:30      | 11:30      | Anouk |
| H-2286 | Picked up                   | Express  | Box      | Sorrel Dental Lab, 51 Mill Road     | Pell Orthodontics, 19 Linden Avenue | B    | 10:10      | 10:55      | Kofi  |
| H-2287 | Picked up, late             | Standard | Box      | Corbel Print, 14 Foundry Lane       | Tannery Arts Centre, 40 Weir Street | B    | 09:00      | 10:30      | Anouk |
| H-2288 | Picked up                   | Standard | Cargo    | Oatfield Bakery, 2 Market Row       | Northgate School, 5 Northgate       | C    | 09:45      | 11:45      | Bram  |
| H-2289 | Assigned                    | Standard | Box      | Fennel & Rye Florist, 9 Chapel Lane | Hartwell Notary, 3 Canal Street     | A    | 10:50      | 11:50      | Kofi  |
| H-2279 | Delivered 10:18             | Standard | Box      | Corbel Print, 14 Foundry Lane       | Sorrel Dental Lab, 51 Mill Road     | B    | 09:10      | 10:40      | Ines  |
| H-2281 | Delivered 10:31             | Express  | Box      | Oatfield Bakery, 2 Market Row       | Court Registry, 1 Assize Street     | A    | 10:05      | 10:35      | Lena  |
| H-2283 | Delivered 09:57             | Standard | Box      | Fennel & Rye Florist, 9 Chapel Lane | Quay Canteen, 77 Harbour Road       | C    | 08:45      | 10:45      | Bram  |
| H-2285 | Problem: nobody at drop-off | Standard | Envelope | Dr Vance Practice, 8 Station Square | Pell Orthodontics, 19 Linden Avenue | B    | 09:20      | 10:50      | Kofi  |

From this screen the dispatcher can also reach the screen that enters a new delivery.

### Screen: `new-delivery`

Reached from `dispatch`. The dispatcher fills it in while the customer is on the phone.

Job: a delivery is entered correctly and priced before the customer hangs up.

What a delivery needs:

- Customer: a business account, or a one-off caller (name and phone).
- Pickup: address, contact name, ready from (time).
- Drop-off: address, contact name, phone.
- Parcel: envelope, box up to 10 kg, or cargo up to 80 kg.
- Service: standard or express.
- Deliver by (time), proposed from the zone and the service, editable.
- Note for the rider (optional).
- Price: computed from the zone and the supplements of the tariff above; shown, not typed.
- Rider (optional): assign now, or leave unassigned.

Sample entry: account Corbel Print; pickup 14 Foundry Lane, contact "Mara", ready from 10:50; drop-off Tannery Arts Centre, 40 Weir Street, contact "front desk", phone `[placeholder]`; box up to 10 kg; express; zone B; deliver by 11:35; note "Goods entrance at the back"; price €9.00 + €4.00 = €13.00; rider Ines.
