// A phone's browser can throw the page away in the middle of Setup and load it
// again. The answers come back with it, and nothing of anyone under 18 is kept.

import { render, screen } from '@testing-library/react-native';

import type { SetupDraft } from '@/screens/setup/setupFlow.ts';

const KEY = 'net-ai/setup-draft/v1';
const memory = new Map<string, string>();
const tab = {
  getItem: (k: string) => memory.get(k) ?? null,
  setItem: (k: string, v: string) => void memory.set(k, v),
  removeItem: (k: string) => void memory.delete(k),
};

/** Loads the Setup answers the way a freshly opened page does. */
function openPage() {
  let page!: typeof import('@/screens/setup/draftStore.ts') & typeof import('@/screens/setup/draftStash.ts') & typeof import('@/screens/setup/setupFlow.ts');
  jest.isolateModules(() => {
    page = { ...require('@/screens/setup/draftStore.ts'), ...require('@/screens/setup/draftStash.ts'), ...require('@/screens/setup/setupFlow.ts') };
  });
  return page;
}

const her: Partial<SetupDraft> = { goal: 'lose', name: 'Sam', sex: 'female', birthYear: '1981', birthMonth: '5', birthDay: '12' };
const today = '2027-01-04';

beforeEach(() => {
  memory.clear();
  Object.defineProperty(globalThis, 'sessionStorage', { value: tab, configurable: true });
  jest.useFakeTimers({ now: new Date('2027-01-04T18:00:00Z') });
});
afterEach(() => {
  jest.useRealTimers();
  Reflect.deleteProperty(globalThis, 'sessionStorage');
});

describe('Setup answers through a reload', () => {
  it('come back, on the question they were on', () => {
    const before = openPage();
    before.updateDraft(her);
    before.stashCard('height', before.setupDraftStore.get());
    const after = openPage();
    expect(after.setupDraftStore.get()).toMatchObject(her);
    expect(after.aboutCards(after.setupDraftStore.get())[after.cardToOpen(after.stashedCard(), after.setupDraftStore.get(), today)]).toBe('height');
  });

  it('never open past a question that is still open', () => {
    const page = openPage();
    page.updateDraft({ goal: 'lose', name: 'Sam' });
    expect(page.aboutCards(page.setupDraftStore.get())[page.cardToOpen('weight', page.setupDraftStore.get(), today)]).toBe('you');
    expect(page.cardToOpen(null, page.setupDraftStore.get(), today)).toBe(0);
  });

  it('are wiped the moment the birthday says under 18, and stay wiped', () => {
    const page = openPage();
    page.updateDraft(her);
    expect(memory.has(KEY)).toBe(true);
    page.updateDraft({ birthYear: '2012' });
    expect(memory.size).toBe(0);
    page.stashCard('height', page.setupDraftStore.get());
    page.updateDraft({ heightFt: '5' });
    expect(memory.size).toBe(0);
    expect(openPage().setupDraftStore.get().goal).toBeNull();
  });

  it('are gone once Setup is done', () => {
    const page = openPage();
    page.updateDraft(her);
    page.resetDraft();
    expect(memory.size).toBe(0);
  });

  it('ignore anything they did not write themselves', () => {
    for (const odd of ['not json', '[]', '{"draft":7}', JSON.stringify({ draft: { goal: 'lose', name: 4, help: 'all', extra: 1 }, card: 9 })]) {
      memory.set(KEY, odd);
      const draft = openPage().setupDraftStore.get();
      expect(draft).not.toHaveProperty('extra');
      expect(typeof draft.name).toBe('string');
      expect(Array.isArray(draft.help)).toBe(true);
    }
  });

  it('are no trouble where the browser keeps nothing, or on a phone', () => {
    Object.defineProperty(globalThis, 'sessionStorage', { get: () => { throw new Error('blocked'); }, configurable: true });
    const page = openPage();
    page.updateDraft(her);
    expect(page.setupDraftStore.get()).toMatchObject(her);
    expect(() => page.resetDraft()).not.toThrow();
  });
});

describe('About you after a reload', () => {
  it('opens on the question they were on', async () => {
    const { AboutYouStep } = require('@/screens/setup/AboutYouStep.tsx');
    const { setupDraftStore } = require('@/screens/setup/draftStore.ts');
    const { stashCard } = require('@/screens/setup/draftStash.ts');
    const { emptyDraft } = require('@/screens/setup/setupFlow.ts');
    jest.useRealTimers();
    setupDraftStore.set({ ...emptyDraft, ...her });
    stashCard('height', setupDraftStore.get());
    await render(<AboutYouStep />);
    expect(screen.getByTestId('about-card-height')).toBeTruthy();
  });
});
