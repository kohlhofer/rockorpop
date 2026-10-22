// Design options a tape can take. Covers, shells and backgrounds are 1-based
// everywhere: in the URL, in CSS class names and in og-image file names.

export const TOTAL_COVERS = 5;
export const TOTAL_BODY_COLORS = 10;
export const TOTAL_BACKGROUNDS = 24;

export interface BodyColor {
  name: string;
  body: string;
  outline: string;
}

export const BODY_COLORS: Record<number, BodyColor> = {
  1: { name: 'Blue', body: '#0E9DCC', outline: '#0080AA' },
  2: { name: 'Orange', body: '#FF6C24', outline: '#DF4900' },
  3: { name: 'Dark Grey', body: '#686868', outline: '#4B4B4B' },
  4: { name: 'Light Grey', body: '#A7A7A7', outline: '#838383' },
  5: { name: 'Grass Green', body: '#4CAF50', outline: '#388E3C' },
  6: { name: 'Cheerful Yellow', body: '#FFD54F', outline: '#FFB300' },
  7: { name: 'Red', body: '#F44336', outline: '#D32F2F' },
  8: { name: 'Purple', body: '#7B1FA2', outline: '#4A148C' },
  9: { name: 'Pink', body: '#F48FB1', outline: '#F06292' },
  10: { name: 'Cream', body: '#F5F0E8', outline: '#D0C5B8' },
};

export const BACKGROUND_NAMES = [
  'Default', 'Checkerboard', 'Diagonal Stripes', 'Pride', 'Psychedelic',
  'Wood Grain', 'Denim', 'Neon Grid', 'Notebook Paper', 'Vinyl Records',
  'Soft Lavender', 'Warm Cream', 'Isometric Cubes', 'Dot Grid', 'Graph Paper',
  'Rock or Pop', 'Memphis Style', 'Holographic Waves', 'Circuit Board', 'Retro TV Static',
  'Neon Zigzag', 'Retro Bubble Grid', 'Digital Rain', 'Retro Waves'
];

export const LABEL_OPTIONS = [
  'This tape is for you',
  'Summer Vibes \'24',
  'Road Trip Mix',
  'Late Night Sessions',
  'Workout Beats',
  'Chill & Study',
  'Party Anthems',
  'Acoustic Sessions',
  'Throwback Hits',
  'Coffee Shop Jazz',
  'Rainy Day Blues',
  'Feel Good Mix',
  'Dance Floor Fire',
  'Midnight Drive',
  'Sunday Morning'
];

// Inclusive random integer in [1, max]
export const randomOption = (max: number) => Math.floor(Math.random() * max) + 1;

export const randomLabel = () => LABEL_OPTIONS[Math.floor(Math.random() * LABEL_OPTIONS.length)];
