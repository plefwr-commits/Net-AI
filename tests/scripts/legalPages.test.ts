import { legalCopy } from '../../src/copy/legalCopy.ts';
import { escapeHtml, renderLegalPage } from '../../scripts/legal/pages.ts';

const visible = (html: string) =>
  html
    .replace(/<style>[\s\S]*?<\/style>/, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ');

describe('Public privacy and terms pages', () => {
  it.each(['privacy', 'terms'] as const)('%s has every word the app screen has', (kind) => {
    const doc = legalCopy[kind];
    const text = visible(renderLegalPage(kind, { base: '/Net-AI' }));
    for (const line of [doc.kicker, doc.title, doc.intro, legalCopy.updated, legalCopy.shortVersion, legalCopy.details]) expect(text).toContain(line);
    for (const promise of doc.promises) expect(text).toContain(`${promise.title} ${promise.body}`);
    for (const section of doc.sections) {
      expect(text).toContain(section.title);
      for (const point of section.points) expect(text).toContain(point);
    }
  });

  it('keeps the app copy rules on the page too', () => {
    for (const kind of ['privacy', 'terms'] as const) {
      const text = visible(renderLegalPage(kind, { base: '/Net-AI', contactEmail: 'help@example.com' }));
      expect(text).not.toMatch(/\b(left|remaining|budgets?|goals?)\b/i);
      expect(text).not.toContain(String.fromCodePoint(0x2014));
      expect(text).not.toMatch(/\p{Extended_Pictographic}/u);
    }
  });

  it('links between the two pages and back to the app under the base path', () => {
    const privacy = renderLegalPage('privacy', { base: '/Net-AI' });
    expect(privacy).toContain('<a href="/Net-AI/terms/">Terms of use</a>');
    expect(privacy).toContain('<a href="/Net-AI/">Open Net AI</a>');
    expect(privacy).toContain('<link rel="icon" href="/Net-AI/favicon.ico">');
    expect(privacy).toContain('<title>Net AI Privacy policy</title>');
    expect(renderLegalPage('terms', { base: '/Net-AI' })).toContain('<a href="/Net-AI/privacy/">Privacy policy</a>');
  });

  it('adds a mail link only when a contact address is set', () => {
    expect(renderLegalPage('privacy', { base: '/Net-AI' })).not.toContain('mailto:');
    const page = renderLegalPage('privacy', { base: '/Net-AI', contactEmail: 'help@example.com' });
    expect(page).toContain('<a href="mailto:help@example.com">help@example.com</a>');
    expect(visible(page).replace(' .', '.')).toContain(legalCopy.contact('help@example.com'));
  });

  it('works without JavaScript and opens every detail', () => {
    const page = renderLegalPage('privacy', { base: '/Net-AI' });
    expect(page).not.toContain('<script');
    expect(page.match(/<details open/g)).toHaveLength(legalCopy.privacy.sections.length);
    expect(page).toContain('prefers-reduced-motion');
  });

  it('escapes text before it goes into the page', () => {
    expect(escapeHtml('<b>"Tom" & Jerry</b>')).toBe('&lt;b&gt;&quot;Tom&quot; &amp; Jerry&lt;/b&gt;');
    expect(renderLegalPage('privacy', { base: '/Net-AI', contactEmail: '<x>@example.com' })).not.toContain('<x>');
  });
});
