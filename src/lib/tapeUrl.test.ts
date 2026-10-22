import { describe, expect, it } from 'vitest';
import { extractYouTubeIds, parseTapeParams, reconstructYouTubeUrl, serializeTapeParams, TapeSettings } from './tapeUrl';
import { tapePresets } from './presets';

const tape: TapeSettings = {
  cover: 3,
  bodyColor: 5,
  background: 7,
  label: 'Road Trip Mix',
  playlistId: 'PL221B13914A7EF3A2',
  videoId: '4yxQzAUMdfQ',
};

describe('serializeTapeParams / parseTapeParams', () => {
  it('round-trips a tape, video included', () => {
    expect(parseTapeParams(serializeTapeParams(tape))).toEqual(tape);
  });

  it('encodes the label once', () => {
    expect(serializeTapeParams(tape)).toContain('label=Road+Trip+Mix');
  });

  it('round-trips labels with %, & and +', () => {
    for (const label of ['100%', 'Rock & Roll', 'A+B', '50% off', "Summer '24"]) {
      expect(parseTapeParams(serializeTapeParams({ ...tape, label })).label).toBe(label);
    }
  });

  it('drops a start video that has no playlist', () => {
    expect(serializeTapeParams({ ...tape, playlistId: '' })).not.toContain('video');
  });

  it('leaves out options at their default and reads them back as 1', () => {
    const query = serializeTapeParams({ ...tape, cover: 1, bodyColor: 1, background: 1 });
    expect(query).not.toMatch(/cover|shell|bg/);
    expect(parseTapeParams(query)).toMatchObject({ cover: 1, bodyColor: 1, background: 1 });
  });
});

describe('parseTapeParams', () => {
  it('keeps a bare % in a hand-typed label instead of throwing', () => {
    expect(parseTapeParams('?label=100%').label).toBe('100%');
  });

  it('still reads double-encoded labels from links shared before the fix', () => {
    expect(parseTapeParams('?label=Road%2520Trip%2520Mix').label).toBe('Road Trip Mix');
  });

  it('clamps out-of-range and non-numeric options to 1', () => {
    expect(parseTapeParams('?cover=9&shell=0&bg=abc')).toMatchObject({ cover: 1, bodyColor: 1, background: 1 });
    expect(parseTapeParams('?cover=2.5&bg=24')).toMatchObject({ cover: 1, background: 24 });
  });

  it('returns no label when none is given', () => {
    expect(parseTapeParams('?cover=2').label).toBeUndefined();
  });

  it('parses every preset into a valid tape with a playlist', () => {
    for (const preset of tapePresets) {
      const parsed = parseTapeParams(preset.url);
      expect(parsed.playlistId).not.toBe('');
      expect(parsed.label).toBeTruthy();
    }
  });
});

describe('extractYouTubeIds', () => {
  it('reads playlist, watch and short URLs', () => {
    expect(extractYouTubeIds('https://www.youtube.com/playlist?list=PLabc')).toEqual({ playlistId: 'PLabc', videoId: '' });
    expect(extractYouTubeIds('https://www.youtube.com/watch?v=vid&list=PLabc')).toEqual({ playlistId: 'PLabc', videoId: 'vid' });
    expect(extractYouTubeIds('https://youtu.be/vid?list=PLabc')).toEqual({ playlistId: 'PLabc', videoId: 'vid' });
    expect(extractYouTubeIds('https://music.youtube.com/playlist?list=PLabc')).toEqual({ playlistId: 'PLabc', videoId: '' });
  });

  it('rejects partial input and look-alike hosts', () => {
    expect(extractYouTubeIds('https://www.yout')).toEqual({ playlistId: '', videoId: '' });
    expect(extractYouTubeIds('https://notyoutube.com/playlist?list=PLabc')).toEqual({ playlistId: '', videoId: '' });
  });

  it('inverts reconstructYouTubeUrl', () => {
    expect(extractYouTubeIds(reconstructYouTubeUrl('PLabc', 'vid'))).toEqual({ playlistId: 'PLabc', videoId: 'vid' });
    expect(extractYouTubeIds(reconstructYouTubeUrl('PLabc', ''))).toEqual({ playlistId: 'PLabc', videoId: '' });
  });
});
