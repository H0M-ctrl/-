import type { AvatarId } from '../../shared/types';

export const AVATAR_IDS: AvatarId[] = [
  'crown',
  'moon',
  'bolt',
  'flame',
  'diamond',
  'mask',
  'comet',
  'lotus',
  'falcon',
  'vinyl',
  'compass',
  'sphinx',
];

const AVATAR_PALETTES: Record<AvatarId, { bg: string; stroke: string; fill: string }> = {
  crown: { bg: '#1e1b4b', stroke: '#a78bfa', fill: '#60a5fa' },
  moon: { bg: '#0f172a', stroke: '#60a5fa', fill: '#c4b5fd' },
  bolt: { bg: '#172554', stroke: '#38bdf8', fill: '#818cf8' },
  flame: { bg: '#2e1065', stroke: '#c084fc', fill: '#f472b6' },
  diamond: { bg: '#0c192c', stroke: '#60a5fa', fill: '#a5f3fc' },
  mask: { bg: '#1e1b4b', stroke: '#818cf8', fill: '#e879f9' },
  comet: { bg: '#09152b', stroke: '#3b82f6', fill: '#c084fc' },
  lotus: { bg: '#251442', stroke: '#d8b4fe', fill: '#60a5fa' },
  falcon: { bg: '#111827', stroke: '#60a5fa', fill: '#93c5fd' },
  vinyl: { bg: '#1a1536', stroke: '#a855f7', fill: '#38bdf8' },
  compass: { bg: '#0f1c2e', stroke: '#38bdf8', fill: '#a78bfa' },
  sphinx: { bg: '#1c1936', stroke: '#c4b5fd', fill: '#60a5fa' },
};

function renderAvatarGlyph(avatar: AvatarId, stroke: string, fill: string) {
  switch (avatar) {
    case 'crown':
      return (
        <path
          d="M5 17h14l1-9-4.5 3.5L12 6l-3.5 5.5L4 8l1 9z"
          fill={fill}
          fillOpacity="0.28"
          stroke={stroke}
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
      );
    case 'moon':
      return (
        <path
          d="M15.5 4.5a7.5 7.5 0 1 0 4 13.8A6.5 6.5 0 0 1 15.5 4.5z"
          fill={fill}
          fillOpacity="0.3"
          stroke={stroke}
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
      );
    case 'bolt':
      return (
        <path
          d="M13 3L5 14h6l-1 7 9-11h-6l0-7z"
          fill={fill}
          fillOpacity="0.3"
          stroke={stroke}
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
      );
    case 'flame':
      return (
        <path
          d="M12 3c2.5 3 5 5.6 5 9.2a5 5 0 1 1-10 0c0-2.4 1.3-4.6 3-6.4 0 1.8 1 2.7 2 3.2 0-2-.3-4.2 0-6z"
          fill={fill}
          fillOpacity="0.3"
          stroke={stroke}
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
      );
    case 'diamond':
      return (
        <path
          d="M12 3l7 6-7 12L5 9l7-6zM5 9h14"
          fill={fill}
          fillOpacity="0.26"
          stroke={stroke}
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
      );
    case 'mask':
      return (
        <path
          d="M4 7c3-1.5 13-1.5 16 0v4c0 4.5-3.5 8-8 8s-8-3.5-8-8V7zm4.5 4h2m3 0h2"
          fill={fill}
          fillOpacity="0.22"
          stroke={stroke}
          strokeWidth="1.75"
          strokeLinecap="round"
        />
      );
    case 'comet':
      return (
        <>
          <circle cx="15.5" cy="8.5" r="3.5" fill={fill} fillOpacity="0.35" stroke={stroke} strokeWidth="1.75" />
          <path d="M4 19l7-7M6 13l4-4M10 19l4-4" stroke={stroke} strokeWidth="1.75" strokeLinecap="round" />
        </>
      );
    case 'lotus':
      return (
        <path
          d="M12 4c2.2 3.2 2.5 6.8 0 10-2.5-3.2-2.2-6.8 0-10zm0 10c3-2 6.5-1.5 8 1-2.5 2.5-5.5 3-8 2.5-2.5.5-5.5 0-8-2.5 1.5-2.5 5-3 8-1z"
          fill={fill}
          fillOpacity="0.28"
          stroke={stroke}
          strokeWidth="1.65"
          strokeLinejoin="round"
        />
      );
    case 'falcon':
      return (
        <path
          d="M4 8l8 3 8-3-4 6-4 6-4-6-4-6z"
          fill={fill}
          fillOpacity="0.28"
          stroke={stroke}
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
      );
    case 'vinyl':
      return (
        <>
          <circle cx="12" cy="12" r="7.5" fill={fill} fillOpacity="0.2" stroke={stroke} strokeWidth="1.75" />
          <circle cx="12" cy="12" r="2.2" fill={stroke} />
        </>
      );
    case 'compass':
      return (
        <>
          <circle cx="12" cy="12" r="8" fill={fill} fillOpacity="0.18" stroke={stroke} strokeWidth="1.75" />
          <path d="M15 9l-2 5-4 1 2-5 4-1z" fill={stroke} />
        </>
      );
    case 'sphinx':
      return (
        <path
          d="M12 4l8 14H4L12 4zm0 5.5v4.5"
          fill={fill}
          fillOpacity="0.26"
          stroke={stroke}
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
      );
  }
}

export function PlayerAvatar({
  avatar,
  size = 44,
  isSpeaking = false,
  roleHighlight,
}: {
  avatar: AvatarId;
  size?: number;
  isSpeaking?: boolean;
  roleHighlight?: 'questioner' | 'answerer' | null;
}) {
  const palette = AVATAR_PALETTES[avatar] ?? AVATAR_PALETTES.crown;

  let ringClass = 'border-white/15';
  if (roleHighlight === 'answerer') {
    ringClass = 'border-blue-400 shadow-[0_0_18px_rgba(59,130,246,0.55)]';
  } else if (roleHighlight === 'questioner') {
    ringClass = 'border-violet-400 shadow-[0_0_18px_rgba(139,92,246,0.55)]';
  } else if (isSpeaking) {
    ringClass = 'border-sky-400 shadow-[0_0_14px_rgba(56,189,248,0.5)]';
  }

  return (
    <div
      className={`relative inline-flex items-center justify-center rounded-2xl border-2 transition-transform duration-150 ${ringClass}`}
      style={{
        width: size,
        height: size,
        backgroundColor: palette.bg,
      }}
    >
      <svg
        viewBox="0 0 24 24"
        width={Math.round(size * 0.62)}
        height={Math.round(size * 0.62)}
        aria-hidden="true"
      >
        {renderAvatarGlyph(avatar, palette.stroke, palette.fill)}
      </svg>
    </div>
  );
}
