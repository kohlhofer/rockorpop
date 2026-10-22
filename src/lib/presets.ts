import presets from './presets.json';

export interface TapePreset {
  // Path segment of the tape's own page, /tapes/<slug>/
  slug: string;
  label: string;
  // Spelled-out name for the tape page when the label is an abbreviation
  title?: string;
  section: string;
  // The tape as a query string, the same format a shared link uses
  url: string;
  // One or two sentences for the tape page; also its meta description
  blurb: string;
}

export const tapePresets: TapePreset[] = presets;

export const tapePagePath = (preset: TapePreset) => `/tapes/${preset.slug}/`;
