# Rock or Pop? 🎵

A beautiful web app for creating and sharing virtual mixtapes with a retro cassette interface. Turn your YouTube playlists into virtual cassette tapes with a nostalgic, interactive UI.

## 🌟 Features

- **YouTube Playlist Integration**: Turn any YouTube playlist into a virtual cassette tape
- **Interactive Cassette UI**: Beautiful, animated cassette interface with realistic tape movement
- **Customization Options**:
  - 5 different cassette cover designs
  - 10 shell colors to choose from
  - 24 background styles
  - Custom tape labels
- **Playback Controls**: Play, pause, previous, and next track controls
- **Progress Tracking**: Visual tape spool movement reflecting playlist progress
- **Share Your Tapes**: Generate shareable links to your customized mixtapes
- **Tape Pages**: Each curated tape has its own page at `/tapes/<slug>/` with its own words and a link preview of that cassette

## 🌐 Live Demo

Visit [rockorpop.com](https://rockorpop.com) to try it out!

## 🛠️ Built With

- React 18
- TypeScript
- Vite
- TailwindCSS
- SASS
- YouTube IFrame Player API

## 🎨 Design

The app features a skeuomorphic design that brings the nostalgic feel of cassette tapes to the digital age. The interface includes:

- Animated tape spools that reflect actual playback progress
- Realistic cassette shell designs
- Custom cover art options
- Interactive playback controls
- Customizable tape labels

## 📼 Tape Pages and Guides

`npm run build` runs `scripts/build-pages.mjs` after Vite. It writes a static page per preset in `src/lib/presets.json` to `dist/tapes/<slug>/`, each with its own title, description, canonical and og:image, a page per guide in `content/guides/<slug>.html` to `dist/guides/<slug>/`, and `dist/sitemap.xml`. A guide file opens with a comment holding `title:` and `description:`, followed by plain HTML. Crawlers and link previews read these from the HTML, so they work on GitHub Pages without the app running.

Each page needs its preview image in `public/og-image/tapes/<slug>.png`, and the build stops if one is missing. After adding or changing a preset, render them with the dev server running:

```
npm run dev
PUPPETEER_EXECUTABLE_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" npm run generate-tape-og
```

## 📝 License

**All Rights Reserved**

This project is proprietary software. It is NOT open source. No part of this software may be reproduced, distributed, or transmitted in any form or by any means without the prior written permission of the owner.

Copyright © 2025 Alex. All rights reserved.

## 🔄 Recent Updates

- **Enhanced Social Sharing**: Added rich social media previews with Open Graph meta tags
- **Improved YouTube Integration**: Fixed player cleanup and initialization for smoother playlist switching
- **Better State Management**: Improved handling of player state during navigation and customization
- **Performance Optimizations**: Optimized DOM management for YouTube player integration 