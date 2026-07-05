import React, { useId } from 'react';
import { cn } from '@/lib/utils';

type DotPattern = 'full';
type DotShape = 'square' | 'circle';
type ColorPreset = 'grad-sunset' | 'iris' | 'current' | 'custom';

export const loaderPlaygroundDefaults = {
  loader: 'dotm-square-12',
  size: 81,
  dotSize: 16,
  speed: 1.1,
  colorPreset: 'grad-sunset',
  customColor: '#f4f4f5',
  pattern: 'full',
  dotShape: 'square',
  'states.animated': true,
  'states.hoverAnimated': false,
  'states.muted': true,
  'states.bloom': true,
  'states.halo': 0,
  'opacity.base': 0.12,
  'opacity.mid': 0.42,
  'opacity.peak': 1,
  'preview.zoom': 1,
  'layout.cellPadding': 0,
  'layout.boxSize': 0,
  'layout.minSize': 0,
} as const;

interface DotmSquare12Props {
  size?: number;
  dotSize?: number;
  speed?: number;
  pattern?: DotPattern;
  dotShape?: DotShape;
  colorPreset?: ColorPreset;
  customColor?: string;
  animated?: boolean;
  muted?: boolean;
  bloom?: boolean;
  opacityBase?: number;
  opacityMid?: number;
  opacityPeak?: number;
  className?: string;
  label?: string;
}

interface LoaderProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const VIEWBOX_SIZE = 81;
const DOT_COUNT = 5;
const DEFAULT_DOT_SIZE = loaderPlaygroundDefaults.dotSize;
const DOT_COORDS = [
  [0, 0],
  [1, 0],
  [2, 0],
  [3, 0],
  [4, 0],
  [0, 1],
  [1, 1],
  [2, 1],
  [3, 1],
  [4, 1],
  [0, 2],
  [1, 2],
  [2, 2],
  [3, 2],
  [4, 2],
  [0, 3],
  [1, 3],
  [2, 3],
  [3, 3],
  [4, 3],
  [0, 4],
  [1, 4],
  [2, 4],
  [3, 4],
  [4, 4],
] as const;

const LOADER_SIZES: Record<NonNullable<LoaderProps['size']>, number> = {
  sm: 18,
  md: 36,
  lg: 81,
};

const CLASS_SIZE_RE = /\b(?:h|w)-(\d+)\b/;

const inferTailwindSize = (className: string) => {
  const match = className.match(CLASS_SIZE_RE);

  if (!match) return null;

  return Number(match[1]) * 4;
};

const stripLegacySpin = (className: string) =>
  className.replace(/\banimate-spin\b/g, '').replace(/\s+/g, ' ').trim();

const getGradientStops = (preset: ColorPreset, customColor: string) => {
  switch (preset) {
    case 'iris':
      return ['#9281f7', '#baa7ff', '#3b9eff'];
    case 'custom':
      return [customColor, customColor, customColor];
    case 'current':
      return ['currentColor', 'currentColor', 'currentColor'];
    case 'grad-sunset':
    default:
      return ['#ffe09a', '#f08b6a', '#40362d'];
  }
};

const DotmSquare12Styles = () => (
  <style>
    {`
      .dotm-square12__dot {
        opacity: var(--dotm-opacity-base);
        transform-box: fill-box;
        transform-origin: center;
      }

      .dotm-square12__tile-base {
        opacity: 0.32;
      }

      .dotm-square12__bloom {
        pointer-events: none;
      }

      .dotm-square12--animated .dotm-square12__dot {
        animation: dotm-square12-pulse var(--dotm-duration) cubic-bezier(0.16, 1, 0.3, 1) infinite;
        animation-delay: var(--dotm-delay);
      }

      .dotm-square12--muted {
        filter: saturate(0.82) brightness(0.92);
      }

      .dotm-square12--bloom {
        overflow: visible;
        filter: saturate(0.95) brightness(0.95) drop-shadow(0 0 18px rgb(240 139 106 / 0.32)) drop-shadow(0 0 38px rgb(255 202 22 / 0.16));
      }

      .dotm-square12--muted.dotm-square12--bloom {
        filter: saturate(0.84) brightness(0.94) drop-shadow(0 0 16px rgb(240 139 106 / 0.26)) drop-shadow(0 0 34px rgb(255 202 22 / 0.14));
      }

      @keyframes dotm-square12-pulse {
        0%,
        100% {
          opacity: var(--dotm-opacity-peak);
          filter: brightness(1.08);
        }

        16% {
          opacity: var(--dotm-opacity-mid);
          filter: brightness(1);
        }

        28% {
          opacity: var(--dotm-opacity-base);
          filter: brightness(0.82);
        }

        44% {
          opacity: var(--dotm-opacity-peak);
          filter: brightness(1.1);
        }

        62% {
          opacity: var(--dotm-opacity-mid);
          filter: brightness(1);
        }

        82% {
          opacity: var(--dotm-opacity-base);
          filter: brightness(0.84);
        }
      }

      @media (prefers-reduced-motion: reduce) {
        .dotm-square12--animated .dotm-square12__dot {
          animation: none;
          opacity: var(--dotm-opacity-mid);
          filter: none;
        }
      }
    `}
  </style>
);

export const DotmSquare12: React.FC<DotmSquare12Props> = ({
  size = loaderPlaygroundDefaults.size,
  dotSize = loaderPlaygroundDefaults.dotSize,
  speed = loaderPlaygroundDefaults.speed,
  pattern = loaderPlaygroundDefaults.pattern,
  dotShape = loaderPlaygroundDefaults.dotShape,
  colorPreset = loaderPlaygroundDefaults.colorPreset,
  customColor = loaderPlaygroundDefaults.customColor,
  animated = loaderPlaygroundDefaults['states.animated'],
  muted = loaderPlaygroundDefaults['states.muted'],
  bloom = loaderPlaygroundDefaults['states.bloom'],
  opacityBase = loaderPlaygroundDefaults['opacity.base'],
  opacityMid = loaderPlaygroundDefaults['opacity.mid'],
  opacityPeak = loaderPlaygroundDefaults['opacity.peak'],
  className,
  label = 'Loading',
}) => {
  const safeId = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const gradientId = `dotm-square12-${safeId}`;
  const glowId = `dotm-square12-glow-${safeId}`;
  const glowFilterId = `dotm-square12-glow-filter-${safeId}`;
  const stops = getGradientStops(colorPreset, customColor);
  const safeSpeed = Math.max(speed, 0.1);
  const gap = Math.max(0, (VIEWBOX_SIZE - DOT_COUNT * dotSize) / (DOT_COUNT - 1));
  const radius = dotShape === 'circle' ? dotSize / 2 : 0;
  const coords = pattern === 'full' ? DOT_COORDS : DOT_COORDS;
  const duration = 1.5 / safeSpeed;

  return (
    <svg
      role="status"
      aria-label={label}
      className={cn(
        'dotm-square12 block shrink-0',
        animated && 'dotm-square12--animated',
        muted && 'dotm-square12--muted',
        bloom && 'dotm-square12--bloom',
        className,
      )}
      width={size}
      height={size}
      viewBox={`0 0 ${VIEWBOX_SIZE} ${VIEWBOX_SIZE}`}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      overflow="visible"
      style={
        {
          '--dotm-duration': `${duration}s`,
          '--dotm-opacity-base': opacityBase,
          '--dotm-opacity-mid': opacityMid,
          '--dotm-opacity-peak': opacityPeak,
        } as React.CSSProperties
      }
    >
      <DotmSquare12Styles />
      <defs>
        <linearGradient
          id={gradientId}
          x1="0"
          y1="0"
          x2="81"
          y2="81"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor={stops[0]} />
          <stop offset="50%" stopColor={stops[1]} />
          <stop offset="100%" stopColor={stops[2]} />
        </linearGradient>
        <radialGradient
          id={glowId}
          cx="50%"
          cy="50%"
          r="58%"
          fx="50%"
          fy="50%"
        >
          <stop offset="0%" stopColor="#ffe09a" stopOpacity="0.5" />
          <stop offset="38%" stopColor="#f08b6a" stopOpacity="0.42" />
          <stop offset="68%" stopColor="#8f4937" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0" />
        </radialGradient>
        <filter
          id={glowFilterId}
          x="-80%"
          y="-80%"
          width="260%"
          height="260%"
          colorInterpolationFilters="sRGB"
        >
          <feGaussianBlur stdDeviation="18" />
        </filter>
      </defs>
      {bloom && (
        <rect
          className="dotm-square12__bloom"
          x="-42"
          y="-42"
          width="165"
          height="165"
          fill={`url(#${glowId})`}
          filter={`url(#${glowFilterId})`}
        />
      )}
      {coords.map(([col, row]) => (
        <rect
          key={`base-${col}-${row}`}
          className="dotm-square12__tile-base"
          x={col * (dotSize + gap)}
          y={row * (dotSize + gap)}
          width={dotSize}
          height={dotSize}
          rx={radius}
          fill={colorPreset === 'current' ? 'currentColor' : `url(#${gradientId})`}
          stroke="rgba(24, 18, 16, 0.42)"
          strokeWidth={0.38}
        />
      ))}
      {coords.map(([col, row], index) => (
        <rect
          key={`${col}-${row}`}
          className="dotm-square12__dot"
          x={col * (dotSize + gap)}
          y={row * (dotSize + gap)}
          width={dotSize}
          height={dotSize}
          rx={radius}
          fill={colorPreset === 'current' ? 'currentColor' : `url(#${gradientId})`}
          stroke="rgba(24, 18, 16, 0.36)"
          strokeWidth={0.35}
          style={
            {
              '--dotm-delay': `${-((col + row) * 0.16 + (index % 2) * 0.025) / safeSpeed}s`,
            } as React.CSSProperties
          }
        />
      ))}
    </svg>
  );
};

export const Loader: React.FC<LoaderProps> = ({ size, className = '' }) => {
  const normalizedClassName = stripLegacySpin(className);
  const inferredSize = size ? null : inferTailwindSize(className);

  return (
    <DotmSquare12
      size={size ? LOADER_SIZES[size] : inferredSize ?? LOADER_SIZES.md}
      dotSize={loaderPlaygroundDefaults.dotSize}
      speed={loaderPlaygroundDefaults.speed}
      pattern={loaderPlaygroundDefaults.pattern}
      dotShape={loaderPlaygroundDefaults.dotShape}
      colorPreset={loaderPlaygroundDefaults.colorPreset}
      customColor={loaderPlaygroundDefaults.customColor}
      animated={loaderPlaygroundDefaults['states.animated']}
      muted={loaderPlaygroundDefaults['states.muted']}
      bloom={loaderPlaygroundDefaults['states.bloom']}
      opacityBase={loaderPlaygroundDefaults['opacity.base']}
      opacityMid={loaderPlaygroundDefaults['opacity.mid']}
      opacityPeak={loaderPlaygroundDefaults['opacity.peak']}
      className={normalizedClassName}
    />
  );
};
