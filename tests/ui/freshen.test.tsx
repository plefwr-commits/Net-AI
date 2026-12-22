// The restaurant finish's wrapper: the size it works at, and giving up quietly.

import { developPhoto } from '@/photos/developPhoto';

import { photoFolder } from './photoFilesMock.ts';

const mockResize = jest.fn();
jest.mock('@/photos/developPhoto', () => ({ developPhoto: jest.fn() }));
jest.mock('expo-image-manipulator', () => ({
  SaveFormat: { JPEG: 'jpeg' },
  ImageManipulator: {
    manipulate: () => ({ resize: mockResize, renderAsync: async () => ({ saveAsync: async () => ({ uri: 'file:///work.jpg', width: 1600, height: 1200 }) }) }),
  },
}));

const { freshenPhoto, FRESHEN_LIMIT_MS } = jest.requireActual<typeof import('@/photos/freshen.ts')>('@/photos/freshen.ts');
const develop = developPhoto as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  photoFolder.reset();
});

it('works from a smaller copy, and cleans up after itself', async () => {
  develop.mockResolvedValue('file:///fresh.jpg');
  expect(await freshenPhoto('file:///big.jpg', 4032, 3024)).toBe('file:///fresh.jpg');
  expect(mockResize).toHaveBeenCalledWith({ width: 1920, height: null });
  expect(develop).toHaveBeenCalledWith('file:///work.jpg', 1600, 1200);
  expect(photoFolder.dropped).toEqual(['file:///work.jpg']);
});

it('keeps the photo as it is when the phone cannot do it', async () => {
  develop.mockRejectedValue(new Error('No graphics'));
  expect(await freshenPhoto('file:///big.jpg', 800, 600)).toBeNull();
  expect(mockResize).not.toHaveBeenCalled();
  expect(photoFolder.dropped).toEqual(['file:///work.jpg']);
});

it('never holds up logging: a slow one is given up, and thrown away when it turns up', async () => {
  jest.useFakeTimers();
  let finish = (_uri: string) => {};
  develop.mockImplementation(() => new Promise((resolve) => (finish = resolve)));
  const waiting = freshenPhoto('file:///big.jpg', 800, 600);
  await jest.advanceTimersByTimeAsync(FRESHEN_LIMIT_MS + 1);
  expect(await waiting).toBeNull();
  finish('file:///late.jpg');
  await jest.advanceTimersByTimeAsync(0);
  expect(photoFolder.dropped).toContain('file:///late.jpg');
  jest.useRealTimers();
});
