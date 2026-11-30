// Screen tests run with Reduce Motion on by default, so animations show their
// final state and nothing updates after a test ends. Tests that check an
// animation turn it off themselves.

import { AccessibilityInfo } from 'react-native';

beforeEach(() => {
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
});
