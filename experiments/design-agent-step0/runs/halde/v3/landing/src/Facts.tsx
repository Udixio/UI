import { hours, loads } from './data';

const sectionTitle = 'border-t-2 border-on-surface pt-2 text-title-large';
const row = 'flex items-baseline justify-between gap-4 border-b border-outline-variant py-3';

export function Carry() {
  return (
    <section aria-labelledby="carry-title">
      <h2 id="carry-title" className={sectionTitle}>
        What we carry
      </h2>
      <ul>
        {loads.map((load) => (
          <li key={load.name} className={row}>
            <span className="text-body-large">
              {load.name}
              {load.bike ? <span className="text-on-surface-variant">, {load.bike.toLowerCase()}</span> : null}
            </span>
            {load.weight ? <span className="whitespace-nowrap font-expressive text-body-large">{load.weight}</span> : null}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Hours() {
  return (
    <section aria-labelledby="hours-title">
      <h2 id="hours-title" className={sectionTitle}>
        Opening hours
      </h2>
      <ul>
        {hours.map((slot) => (
          <li key={slot.days} className={row}>
            <span className="text-body-large">{slot.days}</span>
            <span className="whitespace-nowrap font-expressive text-body-large">{slot.time}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function About() {
  return (
    <section aria-labelledby="about-title">
      <h2 id="about-title" className={sectionTitle}>
        Who we are
      </h2>
      <p className="border-b border-outline-variant py-3 text-body-large">
        We are a cooperative of 9 bike couriers, owned by its riders.
      </p>
    </section>
  );
}
