import { TOTAL_BACKGROUNDS, TOTAL_BODY_COLORS, TOTAL_COVERS } from './tape';

export interface TapeSettings {
  cover: number;
  bodyColor: number;
  background: number;
  label: string;
  playlistId: string;
  videoId: string;
}

// Extract YouTube playlist ID and video ID from a pasted URL
export const extractYouTubeIds = (url: string): { playlistId: string; videoId: string } => {
  if (!url) return { playlistId: '', videoId: '' };

  try {
    const urlObj = new URL(url);
    const host = urlObj.hostname.replace(/^(www\.|m\.|music\.)/, '');

    if (host === 'youtube.com' || host === 'youtu.be') {
      const playlistId = urlObj.searchParams.get('list') || '';

      // Standard playlist URL: https://www.youtube.com/playlist?list=PLxxxxxx
      if (urlObj.pathname === '/playlist') {
        return { playlistId, videoId: '' };
      }

      // Video URL with playlist: https://www.youtube.com/watch?v=xxxxx&list=PLxxxxxx
      if (urlObj.pathname === '/watch') {
        return { playlistId, videoId: urlObj.searchParams.get('v') || '' };
      }

      // Short URL with playlist: https://youtu.be/xxxxx?list=PLxxxxxx
      if (host === 'youtu.be') {
        return { playlistId, videoId: urlObj.pathname.slice(1) };
      }
    }
  } catch {
    // Not a URL yet, e.g. while the user is still typing
  }

  return { playlistId: '', videoId: '' };
};

// Rebuild a YouTube URL from IDs, for the playlist input field
export const reconstructYouTubeUrl = (playlistId: string, videoId: string): string => {
  if (!playlistId) return '';
  return videoId
    ? `https://www.youtube.com/watch?v=${videoId}&list=${playlistId}`
    : `https://www.youtube.com/playlist?list=${playlistId}`;
};

// An integer option in [1, max], or undefined when missing or out of range
const parseOption = (value: string | null, max: number): number | undefined => {
  if (value === null) return undefined;
  const n = Number(value);
  return Number.isInteger(n) && n >= 1 && n <= max ? n : undefined;
};

// Links shared before this fix carry a label that was encoded twice, so
// URLSearchParams hands back "Road%20Trip". Decode once more when that works;
// a label with a bare "%" (new links, or hand-typed ones) stays as it is.
const decodeLabel = (value: string): string => {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
};

// Read tape settings from a query string. Missing or invalid options come back
// as 1, the value serializeTapeParams leaves out; a missing label comes back
// undefined so the caller can choose one.
export const parseTapeParams = (search: string): Omit<TapeSettings, 'label'> & { label?: string } => {
  const params = new URLSearchParams(search);
  const label = params.get('label');

  return {
    cover: parseOption(params.get('cover'), TOTAL_COVERS) ?? 1,
    bodyColor: parseOption(params.get('shell'), TOTAL_BODY_COLORS) ?? 1,
    background: parseOption(params.get('bg'), TOTAL_BACKGROUNDS) ?? 1,
    label: label ? decodeLabel(label) : undefined,
    playlistId: params.get('playlist') || '',
    videoId: params.get('video') || '',
  };
};

// Write tape settings as a query string (without "?"), leaving out defaults
export const serializeTapeParams = (settings: TapeSettings): string => {
  const params = new URLSearchParams();

  if (settings.cover !== 1) params.set('cover', settings.cover.toString());
  if (settings.bodyColor !== 1) params.set('shell', settings.bodyColor.toString());
  if (settings.background !== 1) params.set('bg', settings.background.toString());
  if (settings.label) params.set('label', settings.label);
  if (settings.playlistId) params.set('playlist', settings.playlistId);
  // A start video only means something inside a playlist
  if (settings.playlistId && settings.videoId) params.set('video', settings.videoId);

  return params.toString();
};
