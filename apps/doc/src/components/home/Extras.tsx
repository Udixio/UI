import { display, title } from './look';

const LINK =
  'rounded-sm underline decoration-2 underline-offset-4 outline-offset-4 outline-current focus-visible:outline-2';

const PARTS = [
  {
    name: 'Keyboard and screen readers',
    text: 'Roles, names, focus and arrow keys follow the patterns of the W3C, and are checked on every change.',
    link: ['See the components', '/components'],
  },
  {
    name: 'Every language, both directions',
    text: 'Dates, texts and the direction of the page follow the language of your app.',
    link: ['Set the language', '/get-started/languages'],
  },
  {
    name: 'Rendering on the server',
    text: 'Next, Angular and SvelteKit draw the components before any script runs.',
    link: ['Read the guides', '/get-started/introduction'],
  },
  {
    name: 'Your own style',
    text: 'Every part of a component takes Tailwind classes, and your class wins over ours.',
    link: ['Style a component', '/theme/configuration'],
  },
  {
    name: 'Coding agents',
    text: 'The MCP server gives your agent the API of the version that you installed.',
    link: ['Connect an agent', '/agents'],
  },
  {
    name: 'Open source',
    text: 'Apache 2.0, with written rules on versions and what each one can change.',
    link: ['Versions and support', '/get-started/versioning'],
  },
] as const;

/** What comes with the components, and that nobody sees on a picture. */
export function Extras() {
  return (
    <section className="rounded-[2.5rem] bg-(--card) px-6 py-20 text-on-surface lg:rounded-[4rem] lg:px-[4vw] lg:py-36">
      <h2 className={title}>And the work that nobody sees</h2>
      <div className="mt-12 grid gap-x-[5vw] gap-y-12 lg:mt-20 lg:grid-cols-3 lg:gap-y-16">
        {PARTS.map(({ name, text, link: [label, href] }) => (
          <div key={name}>
            <h3
              className={`${display} text-[clamp(1.25rem,1.5vw,2rem)] leading-tight!`}
            >
              {name}
            </h3>
            <p className="mt-3 max-w-[34ch] text-body-large text-pretty text-on-surface-variant lg:text-title-large">
              {text}
            </p>
            <a
              href={href}
              className={`${LINK} mt-4 inline-block text-title-medium`}
            >
              {label}
            </a>
          </div>
        ))}
      </div>
    </section>
  );
}
