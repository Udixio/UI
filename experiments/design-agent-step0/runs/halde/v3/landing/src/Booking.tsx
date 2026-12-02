const ways = [
  {
    title: 'Phone the dispatch desk',
    detail: 'Give the pickup, the drop-off and the load.',
    contact: '[placeholder] phone',
  },
  {
    title: 'Ask for a business account',
    detail: 'One invoice a month.',
    contact: '[placeholder] email',
  },
];

export function Booking() {
  return (
    <section
      id="book"
      tabIndex={-1}
      aria-labelledby="book-title"
      className="scroll-mt-16 border border-outline bg-surface-container-lowest p-4"
    >
      <h2 id="book-title" className="border-b-2 border-on-surface pb-2 text-title-large">
        How to book
      </h2>
      <ul>
        {ways.map((way) => (
          <li key={way.title} className="border-b border-outline-variant py-3 last:border-b-0 last:pb-0">
            <p className="text-title-medium">{way.title}</p>
            <p className="text-body-medium text-on-surface-variant">{way.detail}</p>
            <p className="mt-1 font-expressive text-body-large">{way.contact}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
