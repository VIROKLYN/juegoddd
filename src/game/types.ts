export type TeamId =
  | 'america'
  | 'america_away'
  | 'chivas'
  | 'cruz_azul'
  | 'pumas'
  | 'tigres'
  | 'monterrey'
  | 'toluca';

export type CrestPattern =
  | 'eagle_v'
  | 'stripes'
  | 'cross'
  | 'puma'
  | 'tiger'
  | 'rays'
  | 'crown';

export interface TeamDef {
  id: TeamId;
  name: string;
  shortName: string;
  nickname: string;
  primary: string;
  secondary: string;
  accent: string;
  textOnPrimary: string;
  crestPattern: CrestPattern;
}

export type FormationId = '1-2-2' | '1-3-1' | '1-1-3' | '2-2-1';

export type MatchRuleMode = 'clasico' | 'turbo' | 'hielo' | 'goleada';

export type CpuDifficulty = 'relajado' | 'normal' | 'leyenda';

export type GameMode = 'online' | 'cpu' | 'local';

export type Side = 'home' | 'away';

export type MatchPhase = 'aiming' | 'simulating' | 'goal_pause' | 'finished';

export interface DiscEntity {
  id: string;
  side: Side;
  role: 'gk' | 'def' | 'mid' | 'fwd';
  number: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  mass: number;
}

export interface BallEntity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  mass: number;
  angle: number;
  spin: number;
}

export interface MatchStats {
  homeShots: number;
  awayShots: number;
  homeSuperShots: number;
  awaySuperShots: number;
  postHits: number;
  turnCount: number;
}

export interface MatchConfig {
  homeTeamId: TeamId;
  awayTeamId: TeamId;
  homeFormation: FormationId;
  awayFormation: FormationId;
  ruleMode: MatchRuleMode;
  homeName: string;
  awayName: string;
}

export interface MatchState {
  config: MatchConfig;
  discs: DiscEntity[];
  ball: BallEntity;
  score: { home: number; away: number };
  superCharge: { home: number; away: number };
  activeSide: Side;
  phase: MatchPhase;
  goalTarget: number;
  matchTimeLeft: number; // seconds, used in classic/timed tiebreaks
  turnTimeLeft: number; // seconds per turn
  goalPauseTimer: number;
  lastGoalBy: Side | null;
  lastTouchedBy: Side | null;
  lastShotWasSuper: boolean;
  winner: Side | null;
  goldenGoal: boolean;
  stats: MatchStats;
  ballTrail: Array<{ x: number; y: number }>;
}

export interface AimState {
  discId: string;
  side: Side;
  pullX: number; // vector from disc center to pointer (dragged back)
  pullY: number;
  power: number; // 0..1
  isSuper: boolean;
}

export interface PhysicsEvent {
  type: 'kick' | 'disc_hit' | 'wall_hit' | 'post_hit' | 'goal' | 'super_hit';
  x: number;
  y: number;
  intensity: number; // 0..1
  side?: Side;
}

export interface EmoteEvent {
  id: string;
  side: Side;
  senderName: string;
  text: string;
  timestamp: number;
}
