import { fireEvent, render, screen } from '@testing-library/react-native';
import { ScrollView } from 'react-native';

import { RulerPicker } from '@/components/RulerPicker.tsx';
import { WheelPicker } from '@/components/WheelPicker.tsx';
import { duration, size } from '@/theme/tokens.ts';

// A wheel or a ruler moves by itself when it opens and when a value is set from
// outside. Reading the rows it passes as choices once changed a birth date just
// by opening Plan, so nothing it passes on its own may ever be reported.

const YEARS = Array.from({ length: 101 }, (_, i) => String(1927 + i)).map((y) => ({ value: y, label: y }));
const at = (year: number) => (year - 1927) * size.wheelItem;

function wheel(value: string, onChange: jest.Mock) {
  return <WheelPicker testID="year" items={YEARS} value={value} picked onChange={onChange} accessibilityLabel="Year" />;
}

const scrollWheel = (y: number) => fireEvent.scroll(screen.getByTestId('year-wheel'), { nativeEvent: { contentOffset: { x: 0, y } } });
const layOut = (testID: string) => fireEvent(screen.getByTestId(testID), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 320, height: 200 } } });

describe('pickers that move by themselves', () => {
  let scrollTo: jest.SpyInstance;
  let now = 1_000_000;
  beforeEach(() => {
    now = 1_000_000;
    scrollTo = jest.spyOn(ScrollView.prototype, 'scrollTo').mockImplementation(() => {});
    jest.spyOn(Date, 'now').mockImplementation(() => now);
  });
  afterEach(() => jest.restoreAllMocks());

  it('opens the wheel already on its row, without passing the others', async () => {
    await render(wheel('1996', jest.fn()));
    await layOut('year');
    expect(scrollTo).toHaveBeenLastCalledWith({ y: at(1996), animated: false });
  });

  it('never reports the rows the wheel passes on its own, however long that takes', async () => {
    const onChange = jest.fn();
    await render(wheel('1996', onChange));
    await layOut('year');
    await scrollWheel(at(1996));
    await screen.rerender(wheel('1970', onChange));
    expect(scrollTo).toHaveBeenLastCalledWith({ y: at(1970), animated: true });
    now += duration.rulerSettle + 100;
    await scrollWheel(at(1984));
    await scrollWheel(at(1975));
    await scrollWheel(at(1970));
    expect(onChange).not.toHaveBeenCalled();
    // And from then on, it is the person who turns it.
    await scrollWheel(at(1971));
    expect(onChange).toHaveBeenCalledWith('1971');
  });

  it('a finger on the wheel wins over its own glide', async () => {
    const onChange = jest.fn();
    await render(wheel('1996', onChange));
    await layOut('year');
    await fireEvent(screen.getByTestId('year-wheel'), 'scrollBeginDrag');
    await scrollWheel(at(1995));
    expect(onChange).toHaveBeenCalledWith('1995');
  });

  it('never reports the notches a ruler passes after a unit switch', async () => {
    const onChange = jest.fn();
    const ruler = (value: number, min: number, max: number) => (
      <RulerPicker testID="w" value={value} min={min} max={max} start={min} onChange={onChange} format={String} accessibilityLabel="Weight" />
    );
    const scrollRuler = (x: number) => fireEvent.scroll(screen.getByTestId('w-ruler'), { nativeEvent: { contentOffset: { x, y: 0 } } });
    await render(ruler(70, 30, 227));
    await layOut('w-ruler');
    await scrollRuler(40 * size.rulerTick);
    await screen.rerender(ruler(154, 67, 500));
    now += duration.rulerSettle + 100;
    await scrollRuler(60 * size.rulerTick);
    await scrollRuler(87 * size.rulerTick);
    expect(onChange).not.toHaveBeenCalled();
    await scrollRuler(88 * size.rulerTick);
    expect(onChange).toHaveBeenCalledWith(155);
  });
});
