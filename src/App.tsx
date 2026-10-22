import React, { useState, useEffect, useRef, useCallback } from 'react';
import Cassette from './components/Cassette';
import TapeDropdown from './components/TapeDropdown';
import { BACKGROUND_NAMES, BODY_COLORS, TOTAL_BACKGROUNDS, TOTAL_BODY_COLORS, TOTAL_COVERS, randomLabel, randomOption } from './lib/tape';
import { TapeSettings, extractYouTubeIds, parseTapeParams, reconstructYouTubeUrl, serializeTapeParams } from './lib/tapeUrl';
import { tapePagePath, tapePresets } from './lib/presets';

// YT.PlayerState values from the IFrame API
const YT_ENDED = 0;
const YT_PLAYING = 1;
const YT_PAUSED = 2;
const YT_BUFFERING = 3;

const presetPlaylistIds = tapePresets.map(p => parseTapeParams(p.url).playlistId);

// Each preset in the form serializeTapeParams writes, to recognise one in the app state
const presetQueries = tapePresets.map(p => {
  const parsed = parseTapeParams(p.url);
  return serializeTapeParams({ ...parsed, label: parsed.label ?? '' });
});

// Settings for the first render: the URL's query when it has one, then the
// tape whose page this is (/tapes/<slug>/), otherwise a random preset
const loadInitialSettings = (): TapeSettings => {
  const pagePreset = tapePresets.find(p => tapePagePath(p) === window.location.pathname);
  const search = window.location.search
    || pagePreset?.url
    || tapePresets[Math.floor(Math.random() * tapePresets.length)].url;
  const parsed = parseTapeParams(search);
  return { ...parsed, label: parsed.label ?? randomLabel() };
};

function App() {
  const [initialSettings] = useState(loadInitialSettings);
  // A visit to a bare page (the homepage, a tape page) keeps the title its
  // HTML was served with; a shared tape link names the tape in the tab
  const [openedFromLink] = useState(() => window.location.search !== '');
  const searchParams = new URLSearchParams(window.location.search);
  const isPreviewMode = searchParams.get('preview') === 'true';

  const [currentCover, setCurrentCover] = useState<number>(initialSettings.cover);
  const [currentBodyColor, setCurrentBodyColor] = useState<number>(initialSettings.bodyColor);
  const [currentLabel, setCurrentLabel] = useState<string>(initialSettings.label);
  const [currentBackground, setCurrentBackground] = useState<number>(initialSettings.background);
  const [playlistUrl, setPlaylistUrl] = useState<string>(
    reconstructYouTubeUrl(initialSettings.playlistId, initialSettings.videoId)
  );
  const [configPanelOpen, setConfigPanelOpen] = useState<boolean>(false);
  const [shareDialogOpen, setShareDialogOpen] = useState<boolean>(false);
  const [copySuccess, setCopySuccess] = useState<boolean>(false);
  const [player, setPlayer] = useState<any>(null);
  const [ytReady, setYtReady] = useState(false);
  const [ytPlayState, setYtPlayState] = useState<'STOP' | 'FW'>('STOP');
  const playerHostRef = useRef<HTMLDivElement>(null);
  const shareCloseRef = useRef<HTMLButtonElement>(null);
  const configPanelRef = useRef<HTMLDivElement>(null);
  const configOpenerRef = useRef<HTMLButtonElement>(null);
  const { playlistId, videoId } = extractYouTubeIds(playlistUrl);
  const [currentProgress, setCurrentProgress] = useState<number>(0);
  const [currentVideoTitle, setCurrentVideoTitle] = useState<string>('');
  const [currentTrackIndex, setCurrentTrackIndex] = useState<number>(0);
  const [playlistLength, setPlaylistLength] = useState<number>(0);

  // Detect if we're on mobile
  const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
  const updateInterval = isMobile ? 2000 : 1000; // 2s on mobile, 1s on desktop

  const canShareNatively = typeof navigator.share === 'function';
  const activePreset = tapePresets.find((_, i) => presetPlaylistIds[i] === playlistId);

  const randomizeAll = () => {
    setCurrentCover(randomOption(TOTAL_COVERS));
    setCurrentBodyColor(randomOption(TOTAL_BODY_COLORS));
    setCurrentBackground(randomOption(TOTAL_BACKGROUNDS));
    // Label is excluded from randomization - user can edit it manually
  };

  // Sync state changes to URL parameters
  useEffect(() => {
    const query = serializeTapeParams({
      cover: currentCover,
      bodyColor: currentBodyColor,
      background: currentBackground,
      label: currentLabel,
      playlistId,
      videoId,
    });
    // A preset as it was designed lives at its own page, which has its own
    // share preview; anything else is the homepage plus the tape's query
    const preset = tapePresets[presetQueries.indexOf(query)];
    window.history.replaceState(null, '', preset ? tapePagePath(preset) : '/' + (query ? '?' + query : ''));
  }, [currentCover, currentBodyColor, currentBackground, currentLabel, playlistId, videoId]);

  // Load YouTube IFrame API
  useEffect(() => {
    if ((window as any).YT && (window as any).YT.Player) {
      setYtReady(true);
      return;
    }
    (window as any).onYouTubeIframeAPIReady = () => setYtReady(true);
    if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      document.body.appendChild(tag);
    }
  }, []);

  // One player per playlist and start video. The instance lives in this
  // closure, so cleanup always destroys the player this run created.
  useEffect(() => {
    const host = playerHostRef.current;
    if (!ytReady || !playlistId || !host) return;

    const readTrackInfo = (target: any) => {
      try {
        setCurrentVideoTitle(target.getVideoData()?.title || '');
        setPlaylistLength(target.getPlaylist()?.length || 0);
        setCurrentTrackIndex(Math.max(0, target.getPlaylistIndex()));
      } catch (e) {
        console.error('Error getting video data:', e);
      }
    };

    // YT.Player swaps the element it is given for an iframe, so hand it a fresh child
    const target = document.createElement('div');
    host.appendChild(target);

    const instance = new (window as any).YT.Player(target, {
      height: '100%',
      width: '100%',
      // The API throws on a videoId key that is present but empty
      ...(videoId ? { videoId } : {}),
      playerVars: {
        listType: 'playlist',
        list: playlistId,
        controls: 0,
        disablekb: 1,
        modestbranding: 1,
        playsinline: 1,
        rel: 0,
      },
      events: {
        onReady: (event: any) => {
          setPlayer(event.target);
          readTrackInfo(event.target);
        },
        onStateChange: (event: any) => {
          readTrackInfo(event.target);

          // The reels follow what the player actually does, not what was asked of it
          if (event.data === YT_PLAYING || event.data === YT_BUFFERING) {
            setYtPlayState('FW');
          } else if (event.data === YT_PAUSED) {
            setYtPlayState('STOP');
          } else if (event.data === YT_ENDED) {
            const playlist = event.target.getPlaylist?.() || [];
            if (event.target.getPlaylistIndex?.() >= playlist.length - 1) {
              setYtPlayState('STOP');
            }
          }
        },
        onError: (event: any) => {
          console.error('YouTube player error:', event.data);
        }
      }
    });

    return () => {
      setPlayer(null);
      setYtPlayState('STOP');
      setCurrentProgress(0);
      setCurrentVideoTitle('');
      setCurrentTrackIndex(0);
      setPlaylistLength(0);
      try {
        instance.destroy();
      } catch (e) {
        console.warn('Error cleaning up player:', e);
      }
      host.replaceChildren();
    };
  }, [ytReady, playlistId, videoId]);

  // Memoize progress calculation
  const calculateProgress = useCallback(() => {
    if (!player?.getCurrentTime || !player?.getDuration || !playlistLength) return null;

    try {
      const current = player.getCurrentTime();
      const total = player.getDuration();

      if (typeof current === 'number' && typeof total === 'number' && total > 0) {
        // Each track takes an equal share of the tape
        const percentPerTrack = 100 / playlistLength;
        return currentTrackIndex * percentPerTrack + (current / total) * percentPerTrack;
      }
    } catch (e) {
      console.error('Error calculating progress:', e);
    }
    return null;
  }, [player, currentTrackIndex, playlistLength]);

  // Track progress
  useEffect(() => {
    if (!player) return;

    const updateProgress = () => {
      const progress = calculateProgress();
      if (progress !== null) {
        setCurrentProgress(progress);
      }
    };

    // Update progress immediately and then at interval
    updateProgress();
    const progressInterval = setInterval(updateProgress, updateInterval);

    return () => {
      clearInterval(progressInterval);
    };
  }, [player, calculateProgress, updateInterval]);

  // Escape closes whichever overlay is open
  useEffect(() => {
    if (!shareDialogOpen && !configPanelOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShareDialogOpen(false);
        setConfigPanelOpen(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [shareDialogOpen, configPanelOpen]);

  useEffect(() => {
    if (shareDialogOpen) shareCloseRef.current?.focus();
  }, [shareDialogOpen]);

  // Focus moves into the panel when it opens and back to its opener when it
  // closes, so focus never sits inside a hidden panel
  useEffect(() => {
    if (configPanelOpen) {
      configPanelRef.current?.focus();
    } else if (configPanelRef.current?.contains(document.activeElement)) {
      configOpenerRef.current?.focus();
    }
  }, [configPanelOpen]);

  // Playback is started from the click itself: iOS only lets media start
  // inside a user gesture. The play state follows from onStateChange.
  const handlePlay = () => {
    try {
      player?.playVideo();
    } catch (e) {
      console.error('Error starting playback:', e);
    }
  };

  const handlePause = () => {
    try {
      player?.pauseVideo();
    } catch (e) {
      console.error('Error pausing playback:', e);
    }
  };

  const handlePrev = () => {
    try {
      player?.previousVideo();
    } catch (e) {
      console.error('Error playing previous video:', e);
    }
  };

  const handleNext = () => {
    try {
      player?.nextVideo();
    } catch (e) {
      console.error('Error playing next video:', e);
    }
  };

  const handleLabelChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setCurrentLabel(e.target.value);
  };

  const handlePlaylistUrlChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setPlaylistUrl(e.target.value);
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopySuccess(true);
      setTimeout(() => setCopySuccess(false), 2000);
    } catch (err) {
      console.error('Failed to copy URL:', err);
    }
  };

  const handleNativeShare = async () => {
    try {
      await navigator.share({ title: `${currentLabel} | rockorpop.com`, url: window.location.href });
    } catch (err) {
      // AbortError means the person closed the share sheet
      if ((err as Error).name !== 'AbortError') console.error('Failed to share:', err);
    }
  };

  // Each preset has its own page, with its own words below the player
  const handlePresetSelect = (selectedUrl: string) => {
    const preset = tapePresets.find(p => p.url === selectedUrl);
    if (preset) window.location.assign(tapePagePath(preset));
  };

  useEffect(() => {
    if (!openedFromLink) return;
    const trackInfo = currentVideoTitle ? ` - ${currentVideoTitle}` : '';
    document.title = `${currentLabel}${trackInfo} | rockorpop.com`;
  }, [openedFromLink, currentLabel, currentVideoTitle]);

  return (
    <div className={`app background-${currentBackground}`}>

      <nav className="fixed top-0 left-0 right-0 h-14 md:h-16 flex items-center justify-between px-3 md:px-4 z-[2000]">
        <div className="flex items-center gap-2 md:gap-3">
          <button
            onClick={() => setShareDialogOpen(true)}
            className="inline-flex items-center gap-1.5 md:gap-2 px-3 md:px-4 py-1.5 md:py-2 rounded-lg text-[13px] md:text-sm font-bold text-white bg-[#0E9DCC]/70 hover:bg-[#0E9DCC]/80 backdrop-blur-md shadow-lg hover:shadow-xl transition-all duration-200"
          >
            <svg width="14" height="14" className="md:w-4 md:h-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M18 16.08c-.76 0-1.44.3-1.96.77L8.91 12.7c.05-.23.09-.46.09-.7s-.04-.47-.09-.7l7.05-4.11c.54.5 1.25.81 2.04.81 1.66 0 3-1.34 3-3s-1.34-3-3-3-3 1.34-3 3c0 .24.04.47.09.7L8.04 9.81C7.5 9.31 6.79 9 6 9c-1.66 0-3 1.34-3 3s1.34 3 3 3c.79 0 1.5-.31 2.04-.81l7.12 4.16c-.05.21-.08.43-.08.65 0 1.61 1.31 2.92 2.92 2.92s2.92-1.31 2.92-2.92-1.31-2.92-2.92-2.92z"/>
            </svg>
            Share
          </button>
          <TapeDropdown
            options={tapePresets.map(p => ({ label: p.label, value: p.url, section: p.section }))}
            value={activePreset?.url ?? ''}
            onSelect={handlePresetSelect}
            label="Tapes..."
          />
        </div>
        <div className="flex items-center">
          <button
            ref={configOpenerRef}
            onClick={() => setConfigPanelOpen(!configPanelOpen)}
            className="inline-flex items-center whitespace-nowrap gap-1.5 md:gap-2 px-3 md:px-4 py-1.5 md:py-2 rounded-lg text-[13px] md:text-sm font-bold text-[#1a1a1a] bg-[#FFD700]/90 hover:bg-[#FFD700] backdrop-blur-md shadow-lg hover:shadow-xl transition-all duration-200"
          >
            <svg width="14" height="14" className="md:w-4 md:h-4 text-[#FF4081]" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>
            </svg>
            Make a tape...
          </button>
        </div>
      </nav>

      <div className="min-h-screen flex flex-col">
        {/* Main Content */}
        <main className="flex-1">
          {/* Cassette Section */}
          <div className={`${isPreviewMode ? 'pt-8' : 'pt-48'} pb-32 flex flex-col items-center`}>
            <div className="w-full max-w-3xl mx-auto flex flex-col items-center gap-12">
              {/* Cassette Component */}
              <div className="w-full flex flex-col items-center gap-8">
                <Cassette
                  label={currentLabel}
                  cover={currentCover}
                  bodyColor={currentBodyColor}
                  playState={ytPlayState}
                  progress={currentProgress}
                />

                <div className="flex justify-center items-center bg-black/50 backdrop-blur-md rounded-full px-4 py-1 shadow-lg">
                  <div className="flex items-center gap-3">
                    <button
                      className="w-8 h-8 flex items-center justify-center text-white/90 hover:text-white disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                      onClick={handlePrev}
                      title="Previous"
                      disabled={!player || currentTrackIndex === 0}
                      aria-label="Previous"
                    >
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <rect x="3" y="5" width="3" height="14" rx="1.5" fill="currentColor"/>
                        <polygon points="20,5 8,12 20,19" fill="currentColor"/>
                      </svg>
                    </button>
                    {ytPlayState === 'FW' ? (
                      <button
                        className="w-12 h-12 flex items-center justify-center text-white/90 hover:text-white disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                        onClick={handlePause}
                        title="Pause"
                        disabled={!player}
                        aria-label="Pause"
                      >
                        <svg width="32" height="32" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
                          <rect x="8" y="7" width="5" height="18" rx="2" fill="currentColor"/>
                          <rect x="19" y="7" width="5" height="18" rx="2" fill="currentColor"/>
                        </svg>
                      </button>
                    ) : (
                      <button
                        className="w-12 h-12 flex items-center justify-center text-white/90 hover:text-white disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                        onClick={handlePlay}
                        title="Play"
                        disabled={!player}
                        aria-label="Play"
                      >
                        <svg width="32" height="32" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
                          <polygon points="10,7 26,16 10,25" fill="currentColor"/>
                        </svg>
                      </button>
                    )}
                    <button
                      className="w-8 h-8 flex items-center justify-center text-white/90 hover:text-white disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                      onClick={handleNext}
                      title="Next"
                      disabled={!player || currentTrackIndex >= playlistLength - 1}
                      aria-label="Next"
                    >
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <rect x="18" y="5" width="3" height="14" rx="1.5" fill="currentColor"/>
                        <polygon points="4,5 16,12 4,19" fill="currentColor"/>
                      </svg>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </main>

        <footer className="w-full">
          {/* Current Track Info Bar */}
          <div className="w-full h-[60px] bg-black/60 flex items-center px-4">
            <div className="flex-1 min-w-0 mr-4 flex flex-col justify-center text-white">
              <div className="text-sm font-medium mb-0.5 whitespace-nowrap overflow-hidden text-ellipsis text-left">
                {currentVideoTitle || 'No track playing'}
              </div>
              <div className="text-xs text-white/70 text-left">
                {playlistLength > 0 ? `${currentTrackIndex + 1}/${playlistLength}` : ''}
              </div>
            </div>
          </div>

          {/* Video Player */}
          {playlistId && (
            <div className="w-full flex justify-center bg-black pt-5 pb-10">
              <div className="w-full max-w-[356px] aspect-video">
                <div
                  ref={playerHostRef}
                  className="w-full h-full"
                />
              </div>
            </div>
          )}

        </footer>
      </div>

      {/* Share Dialog */}
      {shareDialogOpen && (
        <>
          <div
            className="fixed inset-0 bg-black/20 z-[2001]"
            onClick={() => setShareDialogOpen(false)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="share-dialog-title"
            className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-lg
            bg-gradient-to-br from-[rgba(250,250,250,0.55)] to-[rgba(240,240,240,0.45)]
            backdrop-blur-lg backdrop-saturate-[1.1] border border-[rgba(0,0,0,0.06)]
            shadow-[0_8px_32px_rgba(0,0,0,0.12)] rounded-2xl z-[2002] overflow-hidden"
          >
            <div className="sticky top-0 left-0 right-0 h-12 md:h-14 flex items-center justify-between px-6
              bg-gradient-to-b from-[rgba(250,250,250,0.65)] to-transparent border-b border-[rgba(0,0,0,0.04)]">
              <h2 id="share-dialog-title" className="text-[#1a1a1a] text-base font-bold">Share Your Tape</h2>
              <button
                ref={shareCloseRef}
                onClick={() => setShareDialogOpen(false)}
                className="w-7 h-7 md:w-8 md:h-8 rounded-full flex items-center justify-center
                text-[#1a1a1a] text-lg font-medium transition-all duration-200 hover:bg-black/5
                hover:shadow-sm active:bg-black/10 active:shadow-none"
                title="Close"
                aria-label="Close"
              >
                ✕
              </button>
            </div>
            <div className="p-4 md:p-6">
              <p className="mb-4 text-sm text-[#1a1a1a]/60">Save this URL to get back to your current tape or share it with others.</p>
              <div className="flex gap-2 mb-6">
                <input
                  type="text"
                  value={window.location.href}
                  readOnly
                  aria-label="Tape link"
                  onFocus={e => e.target.select()}
                  className="flex-1 min-w-0 px-3 py-2 text-[14px] border border-[rgba(0,0,0,0.15)]
                  rounded-lg bg-white/75 text-[#1a1a1a]
                  shadow-[inset_0_1px_2px_rgba(0,0,0,0.04)]"
                />
                <button
                  className={`px-4 py-2 text-sm font-medium text-white rounded-lg transition-all duration-200
                    ${copySuccess
                      ? 'bg-[#4CAF50]/90 hover:bg-[#4CAF50]'
                      : 'bg-[#0E9DCC]/90 hover:bg-[#0E9DCC]'
                    } backdrop-blur-md shadow-lg hover:shadow-xl`}
                  onClick={handleCopyUrl}
                  title="Copy to clipboard"
                >
                  {copySuccess ? '✓ Copied!' : '📋 Copy'}
                </button>
              </div>

              <div className="space-y-3">
                <p className="text-sm font-medium text-[#1a1a1a]/80">Share on social media</p>
                <div className="grid grid-cols-2 gap-1.5">
                  {canShareNatively && (
                    <button
                      onClick={handleNativeShare}
                      className="col-span-2 flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white
                      bg-[#1a1a1a]/90 hover:bg-[#1a1a1a] rounded-lg transition-all duration-200
                      backdrop-blur-md shadow-lg hover:shadow-xl"
                    >
                      <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M18 16.08c-.76 0-1.44.3-1.96.77L8.91 12.7c.05-.23.09-.46.09-.7s-.04-.47-.09-.7l7.05-4.11c.54.5 1.25.81 2.04.81 1.66 0 3-1.34 3-3s-1.34-3-3-3-3 1.34-3 3c0 .24.04.47.09.7L8.04 9.81C7.5 9.31 6.79 9 6 9c-1.66 0-3 1.34-3 3s1.34 3 3 3c.79 0 1.5-.31 2.04-.81l7.12 4.16c-.05.21-.08.43-.08.65 0 1.61 1.31 2.92 2.92 2.92s2.92-1.31 2.92-2.92-1.31-2.92-2.92-2.92z"/>
                      </svg>
                      Share via…
                    </button>
                  )}
                  <a
                    href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(window.location.href)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white
                    bg-[#1877F2]/90 hover:bg-[#1877F2] rounded-lg transition-all duration-200
                    backdrop-blur-md shadow-lg hover:shadow-xl"
                  >
                    <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.325a8.623 8.623 0 0 0-.653-.036 26.805 26.805 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.686 1.686 0 0 0-.679.622c-.258.42-.374.995-.374 1.752v1.297h3.919l-.386 2.103-.287 1.564h-3.246v8.245C19.396 23.238 24 18.179 24 12.044c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.628 3.874 10.35 9.101 11.647Z"/>
                    </svg>
                    Facebook
                  </a>
                  <a
                    href={`https://twitter.com/intent/tweet?url=${encodeURIComponent(window.location.href)}&text=${encodeURIComponent('Check out my mixtape on rockorpop.com! 🎵')}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white
                    bg-black/90 hover:bg-black rounded-lg transition-all duration-200
                    backdrop-blur-md shadow-lg hover:shadow-xl"
                  >
                    <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                    </svg>
                    Twitter
                  </a>
                  <a
                    href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(window.location.href)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white
                    bg-[#0A66C2]/90 hover:bg-[#0A66C2] rounded-lg transition-all duration-200
                    backdrop-blur-md shadow-lg hover:shadow-xl"
                  >
                    <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>
                    </svg>
                    LinkedIn
                  </a>
                  <a
                    href={`https://api.whatsapp.com/send?text=${encodeURIComponent('Check out my mixtape on rockorpop.com! 🎵\n' + window.location.href)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white
                    bg-[#25D366]/90 hover:bg-[#25D366] rounded-lg transition-all duration-200
                    backdrop-blur-md shadow-lg hover:shadow-xl"
                  >
                    <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/>
                    </svg>
                    WhatsApp
                  </a>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Config Panel: always mounted so it can slide; invisible (and out of
          the tab order) once the slide-out has finished */}
      {configPanelOpen && (
        <div
          className="fixed inset-0 bg-black/20 z-[2000]"
          onClick={() => setConfigPanelOpen(false)}
        />
      )}
      <div
        ref={configPanelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="config-panel-title"
        aria-hidden={!configPanelOpen}
        className={`fixed top-0 right-0 w-full md:w-[350px] lg:w-[400px] h-full
        bg-gradient-to-br from-[rgba(250,250,250,0.55)] to-[rgba(240,240,240,0.45)]
        backdrop-blur-lg backdrop-saturate-[1.1] border-l border-[rgba(0,0,0,0.06)]
        shadow-[-4px_0_20px_rgba(0,0,0,0.06)] duration-300 ease-in-out z-[2002] overflow-y-auto outline-none
        ${configPanelOpen
          // Visible at once so focus can move in (the panel itself: children with
          // transition-all would still be fading in); hidden only after sliding out
          ? 'translate-x-0 visible transition-transform'
          : 'translate-x-full invisible transition-[transform,visibility]'
        }`}
      >
        <div className="sticky top-0 left-0 right-0 h-12 md:h-14 flex items-center justify-between px-6 bg-gradient-to-b from-[rgba(250,250,250,0.65)] to-transparent border-b border-[rgba(0,0,0,0.04)]">
          <h2 id="config-panel-title" className="text-[#1a1a1a] text-base font-bold">Design Your Tape</h2>
          <button
            className="w-7 h-7 md:w-8 md:h-8 rounded-full flex items-center justify-center
            text-[#1a1a1a] text-lg font-medium transition-all duration-200 hover:bg-black/5
            hover:shadow-sm active:bg-black/10 active:shadow-none"
            onClick={() => setConfigPanelOpen(false)}
            title="Close Settings"
            aria-label="Close Settings"
          >
            ✕
          </button>
        </div>

        <div className="p-4 md:p-6">
          {/* Cassette Label Section */}
          <div className="mb-6">
            <label
              htmlFor="cassette-label"
              className="block mb-1.5 text-[#1a1a1a] text-sm font-medium"
            >
              Name Your Tape
            </label>
            <input
              id="cassette-label"
              type="text"
              value={currentLabel}
              onChange={handleLabelChange}
              placeholder="Enter a catchy title..."
              className="w-full px-3 py-2 text-[14px] border border-[rgba(0,0,0,0.15)]
              rounded-lg bg-white/75 text-[#1a1a1a] transition-all duration-200
              shadow-[inset_0_1px_2px_rgba(0,0,0,0.04)]
              focus:outline-none focus:border-black/30 focus:ring-2 focus:ring-black/5 focus:bg-white/85
              placeholder:text-[#1a1a1a]/40"
            />
          </div>

          {/* YouTube Playlist Section */}
          <div className="mb-6">
            <label
              htmlFor="playlist-url"
              className="block mb-1.5 text-[#1a1a1a] text-sm font-medium"
            >
              Add Your Music
            </label>
            <p className="mb-2 text-xs text-[#1a1a1a]/60">Paste a YouTube playlist URL to load your favorite tracks.</p>
            <input
              id="playlist-url"
              type="url"
              value={playlistUrl}
              onChange={handlePlaylistUrlChange}
              placeholder="Paste YouTube playlist URL..."
              className="w-full px-3 py-2 text-[14px] border border-[rgba(0,0,0,0.15)]
              rounded-lg bg-white/75 text-[#1a1a1a] transition-all duration-200
              shadow-[inset_0_1px_2px_rgba(0,0,0,0.04)]
              focus:outline-none focus:border-black/30 focus:ring-2 focus:ring-black/5 focus:bg-white/85
              placeholder:text-[#1a1a1a]/40"
            />
            {playlistUrl.trim() && !playlistId && (
              <p className="mt-1.5 text-xs text-[#B71C1C]">That link has no playlist. Paste one that contains <code>list=</code>.</p>
            )}
          </div>

          {/* Style Options */}
          <div className="space-y-6">
            {/* Cover Art Section */}
            <div>
              <p className="block mb-2 text-xs text-[#1a1a1a]/60 font-medium">
                Choose Cover Design
              </p>
              <div className="flex flex-wrap gap-1.5">
                {Array.from({ length: TOTAL_COVERS }, (_, i) => i + 1).map(coverNum => (
                  <button
                    key={coverNum}
                    onClick={() => setCurrentCover(coverNum)}
                    aria-pressed={currentCover === coverNum}
                    className={`w-7 h-7 md:w-8 md:h-8 rounded-full border
                    ${currentCover === coverNum
                      ? 'bg-[#1a1a1a]/90 text-white border-[#1a1a1a]/90 shadow-sm'
                      : 'bg-white/75 text-[#1a1a1a] border-[rgba(0,0,0,0.15)] hover:border-[#1a1a1a]/75 hover:shadow-sm'
                    }
                    text-xs md:text-sm font-medium transition-all duration-200 flex items-center justify-center`}
                  >
                    {String.fromCharCode(64 + coverNum)}
                  </button>
                ))}
              </div>
            </div>

            {/* Shell Color Section */}
            <div>
              <p className="block mb-2 text-xs text-[#1a1a1a]/60 font-medium">
                Pick Shell Color
              </p>
              <div className="flex flex-wrap gap-1.5">
                {Array.from({ length: TOTAL_BODY_COLORS }, (_, i) => i + 1).map(colorNum => (
                  <button
                    key={colorNum}
                    onClick={() => setCurrentBodyColor(colorNum)}
                    title={BODY_COLORS[colorNum].name}
                    aria-label={BODY_COLORS[colorNum].name}
                    aria-pressed={currentBodyColor === colorNum}
                    className={`w-7 h-7 md:w-8 md:h-8 rounded-full border-2 transition-all duration-200
                    ${currentBodyColor === colorNum
                      ? 'scale-110 shadow-md'
                      : 'hover:scale-105 hover:shadow-sm'
                    }`}
                    style={{
                      backgroundColor: BODY_COLORS[colorNum].body,
                      borderColor: BODY_COLORS[colorNum].outline,
                    }}
                  />
                ))}
              </div>
            </div>

            {/* Background Section */}
            <div>
              <p className="block mb-2 text-xs text-[#1a1a1a]/60 font-medium">
                Set Background Style
              </p>
              <div className="flex flex-wrap gap-1.5">
                {Array.from({ length: TOTAL_BACKGROUNDS }, (_, i) => i + 1).map(bgNum => (
                  <button
                    key={bgNum}
                    onClick={() => setCurrentBackground(bgNum)}
                    title={BACKGROUND_NAMES[bgNum - 1]}
                    aria-label={BACKGROUND_NAMES[bgNum - 1]}
                    aria-pressed={currentBackground === bgNum}
                    className={`w-7 h-7 md:w-8 md:h-8 rounded-full border
                    ${currentBackground === bgNum
                      ? 'bg-[#1a1a1a]/90 text-white border-[#1a1a1a]/90 shadow-sm'
                      : 'bg-white/75 text-[#1a1a1a] border-[rgba(0,0,0,0.15)] hover:border-[#1a1a1a]/75 hover:shadow-sm'
                    }
                    text-xs md:text-sm font-medium transition-all duration-200 flex items-center justify-center`}
                  >
                    {bgNum}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Randomize Button */}
          <div className="mt-6 pt-4 border-t border-[rgba(0,0,0,0.04)]">
            <button
              onClick={randomizeAll}
              className="w-full px-4 py-2.5 text-sm font-medium text-white
              bg-[#1a1a1a]/90 rounded-lg
              shadow-sm transition-all duration-200
              hover:bg-black/90 hover:shadow
              active:bg-black/85 active:shadow-none"
            >
              Surprise Me with Random Design
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;
