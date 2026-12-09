// Stage 42: the privacy policy and terms, in plain words. The short version as
// four tiles, the details as cards that open with a tap, a bar that fills as
// you read and a check at the end, and links between the two and to the web.

import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Linking } from 'react-native';

import { config } from '@/config.ts';
import { copy } from '@/copy/en-US.ts';
import { LegalAgree } from '@/screens/legal/LegalAgree.tsx';
import { LegalScreen } from '@/screens/legal/LegalScreen.tsx';

import { allText, countPrimaryButtons, setReduceMotion } from './helpers.ts';

jest.mock('expo-web-browser', () => ({ openBrowserAsync: jest.fn(async () => ({ type: 'opened' })) }));

const l = copy.legal;
const text = () => allText(screen.toJSON()).join(' | ');
const BANNED = /\b(left|remaining|budgets?|goals?)\b/i;
const settable = config as { contactEmail: string };

async function scrollTo(y: number) {
  await fireEvent.scroll(screen.getByTestId('screen-scroll'), {
    nativeEvent: { contentOffset: { x: 0, y }, contentSize: { width: 390, height: 2000 }, layoutMeasurement: { width: 390, height: 800 } },
  });
}

afterEach(() => {
  settable.contactEmail = '';
});

describe('Privacy policy', () => {
  it('opens on the hero and the short version, with the details folded away', async () => {
    await render(<LegalScreen kind="privacy" />);
    expect(screen.getByTestId('legal-title')).toHaveTextContent(l.privacy.title, { exact: false });
    expect(text()).toContain(l.privacy.kicker);
    expect(text()).toContain(l.updated);
    for (const promise of l.privacy.promises) expect(screen.getByTestId(`legal-promise-${promise.key}`)).toHaveTextContent(`${promise.title}${promise.body}`, { exact: false });
    for (const section of l.privacy.sections) {
      expect(screen.getByTestId(`legal-section-${section.key}`)).toHaveTextContent(`${section.title}${l.pointCount(section.points.length)}`, { exact: false });
      expect(text()).not.toContain(section.points[0]);
    }
    expect(text()).not.toMatch(BANNED);
    expect(countPrimaryButtons(screen.toJSON())).toBe(0);
  });

  it('opens and closes a card with a tap', async () => {
    await render(<LegalScreen kind="privacy" />);
    const ai = l.privacy.sections.find((s) => s.key === 'ai');
    const toggle = screen.getByTestId('legal-toggle-ai');
    expect(toggle.props.accessibilityState).toEqual({ expanded: false });
    expect(toggle.props.accessibilityLabel).toBe(l.expand(ai?.title ?? ''));

    await fireEvent.press(toggle);
    for (const point of ai?.points ?? []) expect(text()).toContain(point);
    expect(screen.getByTestId('legal-toggle-ai').props.accessibilityState).toEqual({ expanded: true });

    await fireEvent.press(screen.getByTestId('legal-toggle-ai'));
    expect(text()).not.toContain(ai?.points[0]);
  });

  it('shows and hides every card at once', async () => {
    await render(<LegalScreen kind="privacy" />);
    await fireEvent.press(screen.getByTestId('legal-toggle-all'));
    for (const section of l.privacy.sections) for (const point of section.points) expect(text()).toContain(point);
    expect(screen.getByTestId('legal-toggle-all')).toHaveTextContent(l.hideAll, { exact: false });
    expect(text()).not.toMatch(BANNED);

    await fireEvent.press(screen.getByTestId('legal-toggle-all'));
    expect(text()).not.toContain(l.privacy.sections[0].points[0]);
    expect(screen.getByTestId('legal-toggle-all')).toHaveTextContent(l.showAll, { exact: false });
  });

  it('says you are all caught up once you read to the end', async () => {
    await render(<LegalScreen kind="privacy" />);
    await scrollTo(600);
    expect(screen.queryByTestId('legal-caught-up')).toBeNull();
    await scrollTo(1200);
    expect(await screen.findByTestId('legal-caught-up')).toHaveTextContent(l.caughtUp, { exact: false });
    await scrollTo(0);
    expect(screen.getByTestId('legal-caught-up')).toBeTruthy();
  });

  it('has no contact line until a support address is set', async () => {
    await render(<LegalScreen kind="privacy" />);
    expect(screen.queryByTestId('legal-contact')).toBeNull();
  });

  it('shows the support address and opens mail from it', async () => {
    settable.contactEmail = 'help@example.com';
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await render(<LegalScreen kind="privacy" />);
    expect(screen.getByTestId('legal-contact')).toHaveTextContent(l.contact('help@example.com'), { exact: false });
    await fireEvent.press(screen.getByTestId('legal-contact'));
    expect(open).toHaveBeenCalledWith('mailto:help@example.com');
    open.mockRestore();
  });

  it('links to the terms and to its public page', async () => {
    await render(<LegalScreen kind="privacy" />);
    await fireEvent.press(screen.getByTestId('legal-other'));
    expect(router.push).toHaveBeenCalledWith('/terms');
    await fireEvent.press(screen.getByTestId('legal-web'));
    expect(WebBrowser.openBrowserAsync).toHaveBeenCalledWith(config.privacyPolicyUrl);
    expect(config.privacyPolicyUrl).toBe('https://plefwr-commits.github.io/Net-AI/privacy/');
  });

  it('breathes and pops with Reduce Motion off', async () => {
    await setReduceMotion(false);
    await render(<LegalScreen kind="privacy" />);
    await scrollTo(1200);
    expect(await screen.findByTestId('legal-caught-up')).toBeTruthy();
    await setReduceMotion(true);
  });
});

describe('Terms of use', () => {
  it('leads with estimates, not medical advice, and links back to privacy', async () => {
    await render(<LegalScreen kind="terms" />);
    expect(screen.getByTestId('legal-title')).toHaveTextContent(l.terms.title, { exact: false });
    expect(screen.getByTestId('legal-promise-estimates')).toHaveTextContent(/not medical advice/, { exact: false });
    await fireEvent.press(screen.getByTestId('legal-toggle-all'));
    expect(text()).toContain(copy.setup.estimatesLine);
    expect(text()).not.toMatch(BANNED);

    await fireEvent.press(screen.getByTestId('legal-other'));
    expect(router.push).toHaveBeenCalledWith('/privacy');
    await fireEvent.press(screen.getByTestId('legal-web'));
    expect(WebBrowser.openBrowserAsync).toHaveBeenCalledWith(config.termsUrl);
  });
});

describe('The agreement line', () => {
  it('opens each screen from its name', async () => {
    await render(<LegalAgree />);
    expect(screen.getByTestId('legal-agree')).toHaveTextContent(`${l.agree} ${l.seeTerms} ${l.and} ${l.seePrivacy}.`, { exact: false });
    await fireEvent.press(screen.getByTestId('legal-agree-terms'));
    expect(router.push).toHaveBeenCalledWith('/terms');
    await fireEvent.press(screen.getByTestId('legal-agree-privacy'));
    expect(router.push).toHaveBeenCalledWith('/privacy');
  });
});
