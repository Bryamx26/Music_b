import { detectAudioFormat } from '@/domain/audioFormat';

const bytes = (text: string) => Uint8Array.from(text, (char) => char.charCodeAt(0));

describe('detectAudioFormat', () => {
  it.each([
    ['mp3 with tags', bytes('ID3\x04\0\0\0\0\0\0\0\0'), 'mp3'],
    ['mp3 without tags', Uint8Array.of(0xff, 0xfb, 0x90, 0x64), 'mp3'],
    ['m4a', bytes('\0\0\0\x1cftypM4A '), 'm4a'],
    ['flac', bytes('fLaC\0\0\0\x22\0\0\0\0'), 'flac'],
    ['wav', bytes('RIFF\0\0\0\0WAVE'), 'wav'],
  ])('recognises %s', (_, header, format) => {
    expect(detectAudioFormat(header)).toBe(format);
  });

  it.each([
    ['an AVI video, which is also a RIFF file', bytes('RIFF\0\0\0\0AVI ')],
    ['a raw AAC stream', Uint8Array.of(0xff, 0xf1, 0x50, 0x80)],
    ['a picture', Uint8Array.of(0xff, 0xd8, 0xff, 0xe0)],
    ['an empty file', new Uint8Array()],
  ])('refuses %s', (_, header) => {
    expect(detectAudioFormat(header)).toBeNull();
  });
});
