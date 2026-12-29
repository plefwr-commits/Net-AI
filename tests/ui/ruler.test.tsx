import { fireEvent, render, screen } from '@testing-library/react-native';
import { ScrollView } from 'react-native';

import { RulerPicker } from '@/components/RulerPicker.tsx';
import { size } from '@/theme/tokens.ts';

function ruler(value: number | null, onChange = jest.fn()) {
  return <RulerPicker testID="w" value={value} min={67} max={500} start={160} onChange={onChange} format={String} accessibilityLabel="Weight" />;
}

async function layout(width: number) {
  await fireEvent(screen.getByTestId('w-ruler'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width, height: size.rulerHeight } } });
}

describe('RulerPicker', () => {
  let scrollTo: jest.SpyInstance;
  beforeEach(() => {
    scrollTo = jest.spyOn(ScrollView.prototype, 'scrollTo').mockImplementation(() => {});
  });
  afterEach(() => scrollTo.mockRestore());

  // A Plan edit opens with the weight already set: the ruler must sit on it, not on its minimum.
  it('opens on a value that was already set, without animating', async () => {
    await render(ruler(154));
    await layout(320);
    expect(scrollTo).toHaveBeenLastCalledWith({ x: (154 - 67) * size.rulerTick, animated: false });
  });

  it('opens on the starting point when nothing is set yet', async () => {
    await render(ruler(null));
    await layout(320);
    expect(scrollTo).toHaveBeenLastCalledWith({ x: (160 - 67) * size.rulerTick, animated: false });
  });

  it('follows a value set from outside with a glide, and places itself again after a new width', async () => {
    await render(ruler(154));
    await layout(320);
    await screen.rerender(ruler(155));
    expect(scrollTo).toHaveBeenLastCalledWith({ x: (155 - 67) * size.rulerTick, animated: true });
    await layout(400);
    expect(scrollTo).toHaveBeenLastCalledWith({ x: (155 - 67) * size.rulerTick, animated: false });
  });

  // Someone the starting number already fits has nothing to drag: a tap says so.
  it('takes the number it opens on with a tap, by hand or with a screen reader', async () => {
    const onChange = jest.fn();
    await render(ruler(null, onChange));
    await fireEvent.press(screen.getByTestId('w-pick'));
    expect(onChange).toHaveBeenLastCalledWith(160);
    await fireEvent(screen.getByTestId('w'), 'accessibilityAction', { nativeEvent: { actionName: 'activate' } });
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it('is only a number once something is picked', async () => {
    const onChange = jest.fn();
    await render(ruler(154, onChange));
    await fireEvent.press(screen.getByTestId('w-pick'));
    expect(onChange).not.toHaveBeenCalled();
  });
});
