// The look of the app and how it talks both follow the profile the first time
// it's known (theme/appLook.ts, copy/voice.ts). After that they only change
// when the person changes them.

import { useLayoutEffect } from 'react';

import type { Sex } from '@core/types.ts';

import { followVoice } from '@/copy/voice.ts';
import { followLook } from '@/theme/appLook.ts';

import { useProfile } from './profile.ts';

export async function followProfile(sex: Sex): Promise<void> {
  await Promise.all([followLook(sex), followVoice(sex)]);
}

/** For the first screen after setup or signing in: both are right before it's seen. */
export function useFollowProfile(): void {
  const sex = useProfile()?.sex;
  useLayoutEffect(() => {
    if (sex) void followProfile(sex);
  }, [sex]);
}
