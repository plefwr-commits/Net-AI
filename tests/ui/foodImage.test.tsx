import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { FoodImage } from '@/components/FoodImage.tsx';
import { getSupabase } from '@/lib/supabase.ts';
import { resetFoodImagesForTests } from '@/food/foodImages.ts';

jest.mock('@/config.ts', () => ({
  config: { supabaseUrl: 'https://proj.supabase.co', supabaseAnonKey: 'anon', privacyPolicyUrl: 'https://example.com/privacy', openFoodFactsUserAgent: 'NetAI/1.0' },
  isBackendConfigured: () => true,
}));
jest.mock('@/lib/supabase.ts', () => {
  const invoke = jest.fn();
  return { getSupabase: () => ({ functions: { invoke } }) };
});

const invoke = getSupabase().functions.invoke as jest.Mock;
const URL = 'https://proj.supabase.co/storage/v1/object/public/food-images/v1/protein-nice-cream.webp';

beforeEach(() => {
  invoke.mockReset();
  resetFoodImagesForTests();
});

async function settle() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

describe('FoodImage', () => {
  it("loads the dish's picture from its public address, over the dish's art, and tags it as AI", async () => {
    await render(<FoodImage name="Protein nice cream" emoji="🍦" testID="pic" />);
    expect(screen.getByTestId('pic').props.accessibilityLabel).toBe('Picture of Protein nice cream');
    expect(screen.getByTestId('pic-art')).toBeTruthy();
    expect(screen.getByTestId('pic-image').props.source).toEqual({ uri: URL });
    expect(screen.queryByTestId('pic-ai')).toBeNull();
    await fireEvent(screen.getByTestId('pic-image'), 'load');
    expect(screen.getByTestId('pic-ai')).toBeTruthy();
    expect(invoke).not.toHaveBeenCalled();
  });

  it('asks for a dish with no picture yet to be drawn once, then shows it', async () => {
    invoke.mockResolvedValue({ data: { status: 'ok', url: URL }, error: null });
    await render(<FoodImage name="Protein nice cream" emoji="🍦" testID="pic" />);
    await fireEvent(screen.getByTestId('pic-image'), 'error');
    expect(screen.getByTestId('pic-drawing')).toBeTruthy();
    expect(invoke).toHaveBeenCalledWith('food-image', { body: { name: 'Protein nice cream' } });
    await settle();
    expect(screen.getByTestId('pic-image').props.source).toEqual({ uri: `${URL}?v=1` });
    await fireEvent(screen.getByTestId('pic-image'), 'load');
    expect(screen.getByTestId('pic-ai')).toBeTruthy();
  });

  it("keeps the dish's art when no picture can be drawn", async () => {
    invoke.mockResolvedValue({ data: { status: 'unavailable' }, error: null });
    await render(<FoodImage name="Protein nice cream" emoji="🍦" testID="pic" />);
    await fireEvent(screen.getByTestId('pic-image'), 'error');
    await settle();
    expect(screen.queryByTestId('pic-image')).toBeNull();
    expect(screen.queryByTestId('pic-drawing')).toBeNull();
    expect(screen.getByTestId('pic-art')).toBeTruthy();
  });

  it('asks only once per dish, however many places show it', async () => {
    invoke.mockResolvedValue({ data: { status: 'unavailable' }, error: null });
    await render(
      <>
        <FoodImage name="Greek yogurt bowl" testID="a" />
        <FoodImage name="Greek yogurt bowl" testID="b" />
      </>,
    );
    await fireEvent(screen.getByTestId('a-image'), 'error');
    await fireEvent(screen.getByTestId('b-image'), 'error');
    await settle();
    expect(invoke).toHaveBeenCalledTimes(1);
  });
});
