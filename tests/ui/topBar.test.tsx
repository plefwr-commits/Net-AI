import { fireEvent, render, screen } from '@testing-library/react-native';
import { View } from 'react-native';

import { Screen } from '@/components/Screen.tsx';
import { ScreenHeader } from '@/components/ScreenHeader.tsx';
import { size } from '@/theme/tokens.ts';

import { allText } from './helpers.ts';

// The way out at the top left: a chevron back or a cross, and the page's name
// once its title has scrolled away.

describe('the top bar', () => {
  it('goes back from a place, and closes something that came up from below', async () => {
    const leave = jest.fn();
    await render(
      <Screen back={leave}>
        <View />
      </Screen>,
    );
    expect(screen.getByTestId('screen-leave').props.accessibilityLabel).toBe('Back');
    await fireEvent.press(screen.getByTestId('screen-leave'));
    expect(leave).toHaveBeenCalledTimes(1);
    await screen.rerender(
      <Screen close={leave}>
        <View />
      </Screen>,
    );
    expect(screen.getByTestId('screen-leave').props.accessibilityLabel).toBe('Close');
  });

  it('is not there on a tab, which has nowhere to go back to', async () => {
    await render(
      <Screen tab>
        <View />
      </Screen>,
    );
    expect(screen.queryByTestId('screen-leave')).toBeNull();
  });

  it('carries the name once the title has scrolled away', async () => {
    await render(
      <Screen back={jest.fn()}>
        <ScreenHeader title="Your cookbook" />
      </Screen>,
    );
    const names = () => allText(screen.toJSON()).filter((t) => t === 'Your cookbook').length;
    const before = names();
    await fireEvent.scroll(screen.getByTestId('screen-scroll'), { nativeEvent: { contentOffset: { x: 0, y: size.barNameAfter + 1 }, contentSize: { height: 2000, width: 390 }, layoutMeasurement: { height: 800, width: 390 } } });
    expect(names()).toBeGreaterThanOrEqual(before);
    expect(names()).toBe(2);
  });
});
