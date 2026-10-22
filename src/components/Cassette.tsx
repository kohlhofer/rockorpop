import { Component } from 'react';
import reel from '../assets/reel.svg';
import tape1 from '../assets/tapes/1.svg';
import tape2 from '../assets/tapes/2.svg';
import tape3 from '../assets/tapes/3.svg';
import tape4 from '../assets/tapes/4.svg';
import tape5 from '../assets/tapes/5.svg';
import '../styles/cassette.scss';
import { BODY_COLORS, BodyColor, TOTAL_BODY_COLORS, TOTAL_COVERS, randomOption } from '../lib/tape';

type PlayState = 'STOP' | 'FW' | 'BW' | 'FFW' | 'FBW';

interface CassetteProps {
  label?: string;
  cover?: number;
  bodyColor?: number;
  playState?: PlayState;
  progress?: number; // 0-100, represents tape progress
}

interface CassetteState {
  play: boolean;
}

const tapeCovers: Record<number, string> = {
  1: tape1,
  2: tape2,
  3: tape3,
  4: tape4,
  5: tape5
};

// Default labels to choose from when none is provided
const defaultLabels = [
  "Mix Tape",
  "Summer Vibes",
  "Road Trip",
  "Chill Out",
  "Dance Party",
  "Study Session",
  "Workout Mix",
  "Late Night",
  "Good Times",
  "Memories"
];

class Cassette extends Component<CassetteProps, CassetteState> {
  private randomCover: number;
  private randomBodyColor: number;
  private randomLabel: string;

  constructor(props: CassetteProps) {
    super(props);
    this.state = {
      play: false
    };
    
    // Generate random defaults that will be consistent for this instance
    this.randomCover = randomOption(TOTAL_COVERS);
    this.randomBodyColor = randomOption(TOTAL_BODY_COLORS);
    this.randomLabel = defaultLabels[Math.floor(Math.random() * defaultLabels.length)];
  }

  // Generate dynamic spools based on progress
  generateSpools = (progress: number = 50): string => {
    // Ensure progress is between 0 and 100
    const normalizedProgress = Math.max(0, Math.min(100, progress));
    
    // Calculate spool sizes based on progress
    // At 0%: Left spool is full (large), Right spool is empty (small)
    // At 100%: Left spool is empty (small), Right spool is full (large)
    const minTapeRadius = 65; // Minimum tape radius (ensures spool always visible)
    const maxTapeRadius = 145; // Maximum tape radius (from original SVG)
    
    const leftTapeRadius = minTapeRadius + (maxTapeRadius - minTapeRadius) * (1 - normalizedProgress / 100);
    const rightTapeRadius = minTapeRadius + (maxTapeRadius - minTapeRadius) * (normalizedProgress / 100);
    
    // Fixed center points and inner opening sizes
    const leftCenter = { x: 143, y: 143 }; // Spool A center
    const rightCenter = { x: 106, y: 106 }; // Spool B center (relative to its transform)
    const innerRadius = 50; // Fixed inner opening radius
    const rimRadius = 65; // Fixed light grey rim radius (small and constant)
    
    return `
      <svg width="350px" height="219px" viewBox="0 0 670 420" version="1.1" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <!-- Mask for left spool with hole -->
          <mask id="leftSpoolMask">
            <circle cx="${leftCenter.x}" cy="${leftCenter.y}" r="${leftTapeRadius + 10}" fill="white"/>
            <circle cx="${leftCenter.x}" cy="${leftCenter.y}" r="${innerRadius}" fill="black"/>
          </mask>
          <!-- Mask for right spool with hole -->
          <mask id="rightSpoolMask">
            <circle cx="${rightCenter.x}" cy="${rightCenter.y}" r="${rightTapeRadius + 10}" fill="white"/>
            <circle cx="${rightCenter.x}" cy="${rightCenter.y}" r="${innerRadius}" fill="black"/>
          </mask>
        </defs>
        
        <g transform="translate(55.000000, 44.000000)">
          <!-- Left Spool (Spool-A) -->
          <g mask="url(#leftSpoolMask)">
            <!-- Variable tape area (dark grey) - this scales with progress -->
            <circle 
              cx="${leftCenter.x}" 
              cy="${leftCenter.y}" 
              r="${leftTapeRadius}" 
              fill="#3E3D3E" 
            />
            <!-- Outer edge of tape -->
            <circle 
              cx="${leftCenter.x}" 
              cy="${leftCenter.y}" 
              r="${leftTapeRadius - 2}" 
              fill="none" 
              stroke="#6C6C6C" 
              stroke-width="2" 
            />
            <!-- Fixed light grey rim (small and constant) -->
            <circle 
              cx="${leftCenter.x}" 
              cy="${leftCenter.y}" 
              r="${rimRadius}" 
              fill="#B5B5B5" 
            />
            <!-- Inner edge of rim -->
            <circle 
              cx="${leftCenter.x}" 
              cy="${leftCenter.y}" 
              r="${rimRadius}" 
              fill="none" 
              stroke="#3E3D3E" 
              stroke-width="4" 
            />
          </g>
          
          <!-- Right Spool (Spool-B) -->
          <g transform="translate(312.000000, 37.000000)" mask="url(#rightSpoolMask)">
            <!-- Variable tape area (dark grey) - this scales with progress -->
            <circle 
              cx="${rightCenter.x}" 
              cy="${rightCenter.y}" 
              r="${rightTapeRadius}" 
              fill="#3E3D3E" 
            />
            <!-- Outer edge of tape -->
            <circle 
              cx="${rightCenter.x}" 
              cy="${rightCenter.y}" 
              r="${rightTapeRadius}" 
              fill="none" 
              stroke="#6C6C6C" 
              stroke-width="2" 
            />
            <!-- Fixed light grey rim (small and constant) -->
            <circle 
              cx="${rightCenter.x}" 
              cy="${rightCenter.y}" 
              r="${rimRadius}" 
              fill="#B5B5B5" 
            />
            <!-- Inner edge of rim -->
            <circle 
              cx="${rightCenter.x}" 
              cy="${rightCenter.y}" 
              r="${rimRadius}" 
              fill="none" 
              stroke="#3E3D3E" 
              stroke-width="4" 
            />
          </g>
        </g>
      </svg>
    `;
  };

  render() {
    const { 
      label: rawLabel, 
      cover: rawCover, 
      bodyColor: rawBodyColor, 
      playState: rawPlayState, 
      progress: rawProgress 
    } = this.props;
    
    // Validate and normalize all parameters
    const label = typeof rawLabel === 'string' && rawLabel.trim() !== '' 
      ? rawLabel 
      : this.randomLabel;
    
    const cover = typeof rawCover === 'number' && rawCover >= 1 && rawCover <= TOTAL_COVERS && Number.isInteger(rawCover)
      ? rawCover 
      : this.randomCover;
    
    const bodyColor = typeof rawBodyColor === 'number' && rawBodyColor >= 1 && rawBodyColor <= TOTAL_BODY_COLORS && Number.isInteger(rawBodyColor)
      ? rawBodyColor 
      : this.randomBodyColor;
    
    const validPlayStates = ['STOP', 'FW', 'BW', 'FFW', 'FBW'];
    const playState = typeof rawPlayState === 'string' && validPlayStates.includes(rawPlayState)
      ? rawPlayState 
      : 'FW';
    
    const progress = typeof rawProgress === 'number' && !isNaN(rawProgress)
      ? Math.max(0, Math.min(100, rawProgress)) // Clamp between 0 and 100
      : 25;
    
    const coverImage = tapeCovers[cover];
    const selectedBodyColor = BODY_COLORS[bodyColor];
    const playStateClass = `tape-${playState.toLowerCase()}`;

    return (
      <div className={`tape ${playStateClass}`}>
        <img src={reel} alt="Reel A" className="tape-reelA" />
        <img src={reel} alt="Reel B" className="tape-reelB" />
        <div className="tape-spools" dangerouslySetInnerHTML={{ __html: this.generateSpools(progress) }} />
        <CoverWithBodyColor 
          coverImage={coverImage} 
          bodyColor={selectedBodyColor} 
        />
        <p className="tape-label">{label}</p>
      </div>
    );
  }
}

// Each cover SVG is fetched once and recoloured from the cached text
const coverCache = new Map<string, Promise<string>>();

const fetchCover = (url: string): Promise<string> => {
  let pending = coverCache.get(url);
  if (!pending) {
    pending = fetch(url).then(response => {
      if (!response.ok) throw new Error(`Cover ${url} returned ${response.status}`);
      return response.text();
    });
    pending.catch(() => coverCache.delete(url));
    coverCache.set(url, pending);
  }
  return pending;
};

// Component to handle SVG modification and rendering
interface CoverWithBodyColorProps {
  coverImage: string;
  bodyColor: BodyColor;
}

interface CoverWithBodyColorState {
  modifiedSVG: string;
}

class CoverWithBodyColor extends Component<CoverWithBodyColorProps, CoverWithBodyColorState> {
  constructor(props: CoverWithBodyColorProps) {
    super(props);
    this.state = {
      modifiedSVG: ''
    };
  }

  async componentDidMount() {
    await this.loadModifiedSVG();
  }

  async componentDidUpdate(prevProps: CoverWithBodyColorProps) {
    if (prevProps.coverImage !== this.props.coverImage || 
        prevProps.bodyColor !== this.props.bodyColor) {
      await this.loadModifiedSVG();
    }
  }

  loadModifiedSVG = async () => {
    const { coverImage, bodyColor } = this.props;
    try {
      let svgText = await fetchCover(coverImage);

      // Replace the body and outline colors in the SVG
      svgText = svgText.replace(
        /(<path[^>]*id="Body[^"]*"[^>]*fill=")[^"]*(")/g,
        `$1${bodyColor.body}$2`
      );

      svgText = svgText.replace(
        /(<path[^>]*id="Outline[^"]*"[^>]*fill=")[^"]*(")/g,
        `$1${bodyColor.outline}$2`
      );

      // A newer cover or colour may have been picked while this one loaded
      if (coverImage === this.props.coverImage && bodyColor === this.props.bodyColor) {
        this.setState({ modifiedSVG: svgText });
      }
    } catch (error) {
      console.error('Error loading SVG:', error);
    }
  };

  render() {
    return (
      <div 
        className="tape-cover" 
        dangerouslySetInnerHTML={{ __html: this.state.modifiedSVG }} 
      />
    );
  }
}

export default Cassette; 