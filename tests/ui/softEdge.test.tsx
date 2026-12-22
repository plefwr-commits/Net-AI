// A page's soft edges show only where there is more to scroll to.

import { fireEvent, render, screen } from '@testing-library/react-native';

import { AppText } from '@/components/AppText.tsx';
import { Screen } from '@/components/Screen.tsx';

const edges = () => ['top', 'bottom'].filter((end) => screen.queryByTestId(`soft-edge-${end}`));
const scrollTo = (y: number) =>
  fireEvent.scroll(screen.getByTestId('screen-scroll'), { nativeEvent: { contentOffset: { y }, layoutMeasurement: { height: 600 }, contentSize: { height: 1000 } } });

describe('soft edges', () => {
  beforeEach(async () => {
    await render(
      <Screen footer={<AppText>Footer</AppText>}>
        <AppText>Body</AppText>
      </Screen>,
    );
  });

  it('stay away while the whole page fits', async () => {
    await fireEvent(screen.getByTestId('screen-scroll'), 'layout', { nativeEvent: { layout: { height: 600 } } });
    await fireEvent(screen.getByTestId('screen-scroll'), 'contentSizeChange', 390, 600);
    expect(edges()).toEqual([]);
  });

  it('follow what is beyond each end', async () => {
    await fireEvent(screen.getByTestId('screen-scroll'), 'layout', { nativeEvent: { layout: { height: 600 } } });
    await fireEvent(screen.getByTestId('screen-scroll'), 'contentSizeChange', 390, 1000);
    expect(edges()).toEqual(['bottom']);
    await scrollTo(200);
    expect(edges()).toEqual(['top', 'bottom']);
    await scrollTo(400);
    expect(edges()).toEqual(['top']);
    // Pulled past the top, as an iPhone allows.
    await scrollTo(-40);
    expect(edges()).toEqual(['bottom']);
  });
});
