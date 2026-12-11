// The labels of the cookie banner a reference clicks, and the clicks that find them: only the controls that refuse the
// non-essential cookies, in the page or in one of its frames, never the accepting one. What a look finds is one outcome:
// refused, left in view, or none.
import type { Browser } from 'playwright-core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { launchBrowser } from '../test-support/browser';
import { startSite } from '../test-support/site';
import {
  combineBanners,
  isAcceptanceLabel,
  isRefusalLabel,
  refuseCookies,
} from './refusal';

// A browser test may wait for a banner that comes late, the second look included.
const TIMEOUT_MS = 120000;

describe('isAcceptanceLabel', () => {
  it('takes the labels that accept the non-essential cookies, in the languages of the banners', () => {
    const acceptances = [
      // English
      'Accept all',
      'Accept all cookies',
      'Accept',
      'Allow all',
      'I accept',
      // French
      'Accepter tout',
      'Tout accepter',
      "J'accepte",
      'Accepter tous les cookies',
      // German
      'Alle akzeptieren',
      'Alle Cookies akzeptieren',
      // Spanish
      'Aceptar todo',
      // Italian
      'Accetta tutto',
      // Dutch
      'Alles accepteren',
      // Portuguese
      'Aceitar tudo',
    ];
    for (const label of acceptances)
      expect(isAcceptanceLabel(label), label).toBe(true);
  });

  it('refuses the labels that refuse, that customise or that are not about cookies', () => {
    const others = [
      'Reject all',
      'Rejeter tout',
      'Personnaliser',
      'Gérer les cookies',
      'Customize',
      'Continue',
      'Accepter la demande',
      'Accept the invitation to the party',
      '',
    ];
    for (const label of others)
      expect(isAcceptanceLabel(label), label).toBe(false);
  });
});

describe('combineBanners', () => {
  it('is left when some width left a banner in view, whatever the other widths saw', () => {
    expect(combineBanners(['left', 'refused'])).toBe('left');
    expect(combineBanners(['none', 'left'])).toBe('left');
  });

  it('is refused when no width left a banner and some width refused one', () => {
    expect(combineBanners(['refused', 'none'])).toBe('refused');
    expect(combineBanners(['refused', 'refused'])).toBe('refused');
  });

  it('is none when no width saw a banner', () => {
    expect(combineBanners(['none', 'none'])).toBe('none');
  });
});

describe('isRefusalLabel', () => {
  it('takes the labels that refuse the non-essential cookies, in the languages of the banners', () => {
    const refusals = [
      // English
      'Reject all',
      'Reject All Cookies',
      'Decline',
      'Refuse all',
      'Deny all',
      'Continue without accepting',
      'Only necessary',
      'Only necessary cookies',
      'Necessary cookies only',
      'Use necessary cookies only',
      // French, as the big consent managers word them
      'Rejeter tout',
      'Tout rejeter',
      'Tout refuser',
      'Refuser tout',
      'Refuser les cookies',
      'Rejeter tous les cookies',
      'Continuer sans accepter',
      'Cookies nécessaires uniquement',
      'Seulement les nécessaires',
      'Seulement les cookies nécessaires',
      'Uniquement les cookies nécessaires',
      // German
      'Alle ablehnen',
      'Alle Cookies ablehnen',
      'Nur notwendige Cookies',
      'Nur technisch notwendige Cookies',
      // Spanish
      'Rechazar todo',
      'Rechazar todas las cookies',
      'Solo necesarias',
      // Italian
      'Rifiuta tutto',
      'Solo cookie necessari',
      // Dutch
      'Alles weigeren',
      'Alleen noodzakelijke cookies',
      // Portuguese
      'Rejeitar tudo',
      'Recusar tudo',
      'Só necessários',
      'Continuar sem aceitar',
    ];
    for (const label of refusals)
      expect(isRefusalLabel(label), label).toBe(true);
  });

  it('reads the label whole, whatever its spacing, case, accents and the symbols around it', () => {
    expect(isRefusalLabel('  tout\n   REFUSER ')).toBe(true);
    expect(isRefusalLabel('Rejeter tout ›')).toBe(true);
    expect(isRefusalLabel('Nécessaires uniquement')).toBe(true);
  });

  it('refuses the labels that accept, that customise or manage, or that are not about cookies', () => {
    const others = [
      'Accepter tout',
      'Tout accepter',
      'Accept all',
      'Accept only necessary cookies',
      'Allow all',
      'Accepter',
      'Personnaliser',
      'Paramètres',
      'Gérer les cookies',
      'Manage cookies',
      'Customize',
      'Settings',
      'OK',
      'Continue',
      'Refuser la demande',
      'Cookies nécessaires',
      'Nécessaires',
      'Decline the invitation',
      'Reject all cookies and continue without tracking for this visit',
      '',
      '   ',
    ];
    for (const label of others)
      expect(isRefusalLabel(label), label).toBe(false);
  });
});

describe('refuseCookies', () => {
  let browser: Browser;
  beforeEach(async () => {
    browser = await launchBrowser();
  });
  afterEach(async () => {
    await browser.close();
  });

  it(
    'clicks the refusing button among the buttons of a banner, and never the accepting one',
    async () => {
      const page = await browser.newPage();
      try {
        await page.setContent(`<!doctype html><body>
          <div id="banner">
            <button id="accept" type="button">Accepter tout</button>
            <button id="customize" type="button">Personnaliser</button>
            <button id="reject" type="button">Rejeter tout</button>
          </div>
          <script>
            document.getElementById('accept').addEventListener('click', () => { document.title = 'accept'; });
            document.getElementById('customize').addEventListener('click', () => { document.title = 'customize'; });
            document.getElementById('reject').addEventListener('click', () => { document.title = 'reject'; });
          </script></body>`);
        expect(await refuseCookies(page)).toBe('refused');
        expect(await page.title()).toBe('reject');
      } finally {
        await page.close();
      }
    },
    TIMEOUT_MS,
  );

  it(
    'clicks the refusing button of a banner that shows after the page has loaded',
    async () => {
      const page = await browser.newPage();
      try {
        await page.setContent(`<!doctype html><body>
          <script>
            setTimeout(() => {
              const banner = document.createElement('div');
              banner.innerHTML = '<button type="button">Rejeter tout</button>';
              banner.querySelector('button').addEventListener('click', () => { document.title = 'late'; });
              document.body.append(banner);
            }, 600);
          </script></body>`);
        expect(await refuseCookies(page)).toBe('refused');
        expect(await page.title()).toBe('late');
      } finally {
        await page.close();
      }
    },
    TIMEOUT_MS,
  );

  it(
    'clicks the refusing button of a banner in a frame of the page',
    async () => {
      const page = await browser.newPage();
      try {
        await page.setContent('<!doctype html><body><p>An article.</p></body>');
        await page.evaluate(() => {
          const frame = document.createElement('iframe');
          frame.srcdoc =
            '<!doctype html><body><button type="button">Tout accepter</button><button id="reject" type="button">Tout refuser</button></body>';
          frame.addEventListener('load', () => {
            frame.contentDocument
              ?.getElementById('reject')
              ?.addEventListener('click', () => {
                document.title = 'frame';
              });
          });
          document.body.append(frame);
        });
        expect(await refuseCookies(page)).toBe('refused');
        expect(await page.title()).toBe('frame');
      } finally {
        await page.close();
      }
    },
    TIMEOUT_MS,
  );

  it(
    'never clicks the accepting button, and resolves that the banner is left in view',
    async () => {
      const page = await browser.newPage();
      try {
        await page.setContent(`<!doctype html><body>
          <button id="accept" type="button">Accept all</button>
          <button id="customize" type="button">Customize</button>
          <script>
            document.getElementById('accept').addEventListener('click', () => { document.title = 'accepted'; });
          </script></body>`);
        expect(await refuseCookies(page)).toBe('left');
        expect(await page.title()).toBe('');
      } finally {
        await page.close();
      }
    },
    TIMEOUT_MS,
  );

  it(
    'clicks the refusing label of a banner drawn as text in blocks, not as buttons',
    async () => {
      const page = await browser.newPage();
      try {
        await page.setContent(`<!doctype html><body>
          <p>An article.</p>
          <div style="position: fixed; bottom: 16px; left: 16px; padding: 16px; background: #fff;">
            <p>We use cookies.</p>
            <div style="display: flex; gap: 8px;">
              <div id="accept" style="cursor: pointer; padding: 8px;"><p>Accepter tout</p></div>
              <div id="reject" style="cursor: pointer; padding: 8px;"><p>Rejeter tout</p></div>
            </div>
          </div>
          <script>
            document.getElementById('accept').addEventListener('click', () => { document.title = 'accept'; });
            document.getElementById('reject').addEventListener('click', () => { document.title = 'reject'; });
          </script></body>`);
        expect(await refuseCookies(page)).toBe('refused');
        expect(await page.title()).toBe('reject');
      } finally {
        await page.close();
      }
    },
    TIMEOUT_MS,
  );

  it(
    'clicks the refusing button input of a banner, whose label is its value',
    async () => {
      const page = await browser.newPage();
      try {
        await page.setContent(`<!doctype html><body>
          <div style="position: fixed; bottom: 16px; left: 16px; padding: 16px; background: #fff;">
            <input id="accept" type="button" value="Accepter tout">
            <input id="reject" type="button" value="Rejeter tout">
          </div>
          <script>
            document.getElementById('accept').addEventListener('click', () => { document.title = 'accept'; });
            document.getElementById('reject').addEventListener('click', () => { document.title = 'reject'; });
          </script></body>`);
        expect(await refuseCookies(page)).toBe('refused');
        expect(await page.title()).toBe('reject');
      } finally {
        await page.close();
      }
    },
    TIMEOUT_MS,
  );

  it(
    'never submits a form to another page by its refusing button',
    async () => {
      const page = await browser.newPage();
      try {
        await page.setContent(`<!doctype html><body>
          <form action="https://example.invalid/consent">
            <input type="submit" value="Rejeter tout">
          </form>
          <script>
            document.querySelector('form').addEventListener('submit', (event) => {
              event.preventDefault();
              document.title = 'submitted';
            });
          </script></body>`);
        expect(await refuseCookies(page)).toBe('left');
        expect(await page.title()).toBe('');
      } finally {
        await page.close();
      }
    },
    TIMEOUT_MS,
  );

  it(
    'never clicks a refusing label whose link leads to another page',
    async () => {
      const page = await browser.newPage();
      try {
        await page.setContent(`<!doctype html><body>
          <div id="banner"><a id="leave" href="https://example.invalid/refuse"><p>Refuser</p></a></div>
          <script>
            document.getElementById('leave').addEventListener('click', (event) => {
              event.preventDefault();
              document.title = 'followed';
            });
          </script></body>`);
        expect(await refuseCookies(page)).toBe('left');
        expect(await page.title()).toBe('');
      } finally {
        await page.close();
      }
    },
    TIMEOUT_MS,
  );

  it(
    'resolves none on a page with no banner, though its text and a link speak of cookies',
    async () => {
      const page = await browser.newPage();
      try {
        await page.setContent(`<!doctype html><body>
          <main><h1>Gardens</h1><p>We write about cookies of the soil.</p></main>
          <footer><a href="/cookies">Cookie policy</a></footer>
        </body>`);
        expect(await refuseCookies(page)).toBe('none');
      } finally {
        await page.close();
      }
    },
    TIMEOUT_MS,
  );

  it(
    'resolves none for a banner that is hidden',
    async () => {
      const page = await browser.newPage();
      try {
        await page.setContent(`<!doctype html><body>
          <div id="banner" style="display: none;"><button type="button">Accept all</button></div>
        </body>`);
        expect(await refuseCookies(page)).toBe('none');
      } finally {
        await page.close();
      }
    },
    TIMEOUT_MS,
  );

  it(
    'resolves left for a cookie dialog that offers no control refusing the cookies',
    async () => {
      const page = await browser.newPage();
      try {
        await page.setContent(`<!doctype html><body>
          <div role="dialog" aria-label="Cookies" style="position: fixed; bottom: 16px; left: 16px; background: #fff;">
            <p>We use cookies to measure the visits.</p>
            <button type="button">More information</button>
          </div>
        </body>`);
        expect(await refuseCookies(page)).toBe('left');
      } finally {
        await page.close();
      }
    },
    TIMEOUT_MS,
  );

  it(
    'waits for the reload that a refusal causes, so that the page it returns on is the reloaded one',
    async () => {
      // The click stores the choice and reloads the page a second later: the reloaded page reads the choice, and shows no
      // banner. A page read before the reload would still have it.
      const site = await startSite({
        '/': `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Reload</title></head><body>
          <div id="banner"><button id="reject" type="button">Reject all</button></div>
          <script>
            if (document.cookie.includes('choice=refused')) document.getElementById('banner').remove();
            document.getElementById('reject').addEventListener('click', () => {
              document.cookie = 'choice=refused; path=/';
              setTimeout(() => location.reload(), 800);
            });
          </script></body></html>`,
      });
      const page = await browser.newPage();
      try {
        await page.goto(site.origin + '/', { waitUntil: 'load' });
        expect(await refuseCookies(page)).toBe('refused');
        expect(await page.locator('#banner').count()).toBe(0);
      } finally {
        await page.close();
        await site.close();
      }
    },
    TIMEOUT_MS,
  );

  it(
    'clicks the refusing button whose label it read, when the banner adds a button before it as the label is read',
    async () => {
      // The label is read from the value of the button. The first read adds an accepting button before it: the buttons
      // are listed before that, so the click must land on the refusing one, not on the button now standing at its index.
      const page = await browser.newPage();
      try {
        await page.setContent(`<!doctype html><body>
          <div style="position: fixed; bottom: 16px; left: 16px; padding: 16px; background: #fff;">
            <input id="reject" type="button" value="Rejeter tout">
          </div>
          <script>
            const reject = document.getElementById('reject');
            reject.addEventListener('click', () => { document.title = 'reject'; });
            let added = false;
            Object.defineProperty(reject, 'value', {
              configurable: true,
              get() {
                if (!added) {
                  added = true;
                  const accept = document.createElement('input');
                  accept.type = 'button';
                  accept.value = 'Accepter tout';
                  accept.addEventListener('click', () => { document.title = 'accept'; });
                  reject.before(accept);
                }
                return 'Rejeter tout';
              },
            });
          </script></body>`);
        expect(await refuseCookies(page)).toBe('refused');
        expect(await page.title()).toBe('reject');
      } finally {
        await page.close();
      }
    },
    TIMEOUT_MS,
  );

  it(
    'never submits a form to another page by the formaction of its refusing button',
    async () => {
      const page = await browser.newPage();
      try {
        await page.setContent(`<!doctype html><body>
          <form action="#">
            <button type="submit" formaction="https://example.invalid/consent">Rejeter tout</button>
          </form>
          <script>
            document.querySelector('form').addEventListener('submit', (event) => {
              event.preventDefault();
              document.title = 'submitted';
            });
          </script></body>`);
        expect(await refuseCookies(page)).toBe('left');
        expect(await page.title()).toBe('');
      } finally {
        await page.close();
      }
    },
    TIMEOUT_MS,
  );
});
