import React from 'react';
import { TEAMS } from '../game/teams';
import type { TeamId } from '../game/types';

interface TeamCrestProps {
  teamId: TeamId;
  size?: number;
  className?: string;
}

export const TeamCrest: React.FC<TeamCrestProps> = ({ teamId, size = 36, className = '' }) => {
  const team = TEAMS[teamId];

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={`shrink-0 ${className}`}
      aria-label={team.name}
    >
      <circle cx="32" cy="32" r="29" fill={team.primary} stroke="#0B1324" strokeWidth="4" />
      <circle cx="32" cy="32" r="25" fill="none" stroke={team.secondary} strokeWidth="2.5" opacity="0.9" />

      {team.crestPattern === 'eagle_v' && (
        <>
          <path d="M12 24 L32 42 L52 24 L47 19 L32 32 L17 19 Z" fill={team.secondary} />
          <path d="M16 17 L32 29 L48 17 L44 13 L32 22 L20 13 Z" fill={team.accent} />
          <circle cx="32" cy="14" r="4.5" fill={team.secondary} />
        </>
      )}

      {team.crestPattern === 'stripes' && (
        <g clipPath="circle(23px at 32px 32px)">
          <rect x="13" y="8" width="7" height="48" fill={team.secondary} />
          <rect x="28.5" y="8" width="7" height="48" fill={team.secondary} />
          <rect x="44" y="8" width="7" height="48" fill={team.secondary} />
        </g>
      )}

      {team.crestPattern === 'cross' && (
        <>
          <rect x="27" y="14" width="10" height="36" rx="2" fill={team.secondary} />
          <rect x="14" y="27" width="36" height="10" rx="2" fill={team.secondary} />
          <circle cx="32" cy="32" r="5" fill={team.accent} />
        </>
      )}

      {team.crestPattern === 'puma' && (
        <>
          <path d="M16 24 Q32 14 48 24 L43 44 Q32 50 21 44 Z" fill={team.secondary} />
          <circle cx="25" cy="29" r="3" fill={team.primary} />
          <circle cx="39" cy="29" r="3" fill={team.primary} />
          <polygon points="32,34 36,39 28,39" fill={team.primary} />
        </>
      )}

      {team.crestPattern === 'tiger' && (
        <>
          <path d="M14 22 L28 29 L16 36" stroke={team.secondary} strokeWidth="4" fill="none" strokeLinecap="round" />
          <path d="M50 22 L36 29 L48 36" stroke={team.secondary} strokeWidth="4" fill="none" strokeLinecap="round" />
          <circle cx="32" cy="40" r="6" fill={team.secondary} />
        </>
      )}

      {team.crestPattern === 'rays' && (
        <>
          <rect x="14" y="16" width="6" height="32" fill={team.secondary} />
          <rect x="29" y="12" width="6" height="40" fill={team.secondary} />
          <rect x="44" y="16" width="6" height="32" fill={team.secondary} />
        </>
      )}

      {team.crestPattern === 'crown' && (
        <>
          <path d="M16 41 L18 22 L26 30 L32 18 L38 30 L46 22 L48 41 Z" fill={team.secondary} />
          <circle cx="32" cy="17" r="3" fill={team.accent} />
        </>
      )}
    </svg>
  );
};
