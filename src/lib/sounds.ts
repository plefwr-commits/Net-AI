// Short sound effects (Stage 7): a soft bloop for a log, a tick for a quest, a
// fanfare for a level, bells for a badge. Quiet when the phone is on silent,
// mixed under any music, and switchable in Settings (kept on this phone).
// Never a sound for anything but logging, protein, quests, levels, badges and
// (Stage 15) a Chef mode timer running out.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { type AudioPlayer, createAudioPlayer, setAudioModeAsync } from 'expo-audio';

import { createStore, useStore } from '@/state/store.ts';

// Bundled assets load with require().
const SOURCES = {
  log: require('../../assets/sounds/log.wav'),
  quest: require('../../assets/sounds/quest.wav'),
  quests: require('../../assets/sounds/quests.wav'),
  level: require('../../assets/sounds/level.wav'),
  badge: require('../../assets/sounds/badge.wav'),
  open: require('../../assets/sounds/open.wav'),
} as const;

export type SoundName = keyof typeof SOURCES;

const KEY = 'net-ai/sounds/v1';
/** Sounds on unless turned off in Settings. */
export const soundsOnStore = createStore(true);

export function useSoundsOn(): boolean {
  return useStore(soundsOnStore);
}

export async function loadSoundSetting(): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (raw !== null) soundsOnStore.set(raw === '1');
  } catch {
    // keep the default
  }
}

export async function setSoundsOn(on: boolean): Promise<void> {
  soundsOnStore.set(on);
  try {
    await AsyncStorage.setItem(KEY, on ? '1' : '0');
  } catch {
    // best effort
  }
}

const players: Partial<Record<SoundName, AudioPlayer>> = {};
let modeSet = false;

export function playSound(name: SoundName): void {
  if (!soundsOnStore.get()) return;
  try {
    if (!modeSet) {
      modeSet = true;
      // Respect the silent switch, and play under other audio rather than stopping it.
      void setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' }).catch(() => {});
    }
    const player = players[name] ?? (players[name] = createAudioPlayer(SOURCES[name]));
    void player.seekTo(0);
    player.play();
  } catch {
    // A sound is never worth an error.
  }
}

/** Forgets the players (tests). */
export function resetSoundsForTests(): void {
  for (const key of Object.keys(players) as SoundName[]) delete players[key];
  modeSet = false;
}
