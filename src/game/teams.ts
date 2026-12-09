import type { FormationId, MatchRuleMode, TeamDef, TeamId } from './types';

export const TEAMS: Record<TeamId, TeamDef> = {
  america: {
    id: 'america',
    name: 'Club América',
    shortName: 'AME',
    nickname: 'Las Águilas',
    primary: '#FACC15',
    secondary: '#0B2559',
    accent: '#DC2626',
    textOnPrimary: '#0B2559',
    crestPattern: 'eagle_v',
  },
  america_away: {
    id: 'america_away',
    name: 'América Visitante',
    shortName: 'AME-V',
    nickname: 'Águilas Azul',
    primary: '#0B2559',
    secondary: '#FACC15',
    accent: '#EF4444',
    textOnPrimary: '#FACC15',
    crestPattern: 'eagle_v',
  },
  chivas: {
    id: 'chivas',
    name: 'Guadalajara',
    shortName: 'GDL',
    nickname: 'El Rebaño',
    primary: '#DC2626',
    secondary: '#FFFFFF',
    accent: '#1D4ED8',
    textOnPrimary: '#FFFFFF',
    crestPattern: 'stripes',
  },
  cruz_azul: {
    id: 'cruz_azul',
    name: 'Cruz Azul',
    shortName: 'CAZ',
    nickname: 'La Máquina',
    primary: '#0284C7',
    secondary: '#FFFFFF',
    accent: '#DC2626',
    textOnPrimary: '#FFFFFF',
    crestPattern: 'cross',
  },
  pumas: {
    id: 'pumas',
    name: 'Pumas UNAM',
    shortName: 'PUM',
    nickname: 'Universitarios',
    primary: '#1E3A8A',
    secondary: '#D97706',
    accent: '#FBBF24',
    textOnPrimary: '#FBBF24',
    crestPattern: 'puma',
  },
  tigres: {
    id: 'tigres',
    name: 'Tigres UANL',
    shortName: 'TIG',
    nickname: 'Felinos',
    primary: '#F59E0B',
    secondary: '#1D4ED8',
    accent: '#FFFFFF',
    textOnPrimary: '#0F172A',
    crestPattern: 'tiger',
  },
  monterrey: {
    id: 'monterrey',
    name: 'Monterrey',
    shortName: 'MTY',
    nickname: 'Rayados',
    primary: '#0F172A',
    secondary: '#FFFFFF',
    accent: '#38BDF8',
    textOnPrimary: '#FFFFFF',
    crestPattern: 'rays',
  },
  toluca: {
    id: 'toluca',
    name: 'Toluca',
    shortName: 'TOL',
    nickname: 'Diablos Rojos',
    primary: '#B91C1C',
    secondary: '#FFFFFF',
    accent: '#FACC15',
    textOnPrimary: '#FFFFFF',
    crestPattern: 'crown',
  },
};

export const TEAM_LIST: TeamDef[] = Object.values(TEAMS);

export interface FormationSlot {
  role: 'gk' | 'def' | 'mid' | 'fwd';
  number: number;
  // Normalized coordinates on left half of pitch: x in 0..0.5, y in 0..1
  nx: number;
  ny: number;
}

export const FORMATIONS: Record<FormationId, { label: string; desc: string; slots: FormationSlot[] }> = {
  '1-2-2': {
    label: '1-2-2 Clásica',
    desc: 'Equilibrio perfecto defensa y ataque',
    slots: [
      { role: 'gk', number: 1, nx: 0.07, ny: 0.5 },
      { role: 'def', number: 4, nx: 0.21, ny: 0.3 },
      { role: 'def', number: 3, nx: 0.21, ny: 0.7 },
      { role: 'fwd', number: 10, nx: 0.38, ny: 0.33 },
      { role: 'fwd', number: 9, nx: 0.38, ny: 0.67 },
    ],
  },
  '1-3-1': {
    label: '1-3-1 Control',
    desc: 'Dominio del mediocampo y pases rápidos',
    slots: [
      { role: 'gk', number: 1, nx: 0.07, ny: 0.5 },
      { role: 'mid', number: 8, nx: 0.24, ny: 0.22 },
      { role: 'mid', number: 5, nx: 0.22, ny: 0.5 },
      { role: 'mid', number: 7, nx: 0.24, ny: 0.78 },
      { role: 'fwd', number: 21, nx: 0.41, ny: 0.5 },
    ],
  },
  '1-1-3': {
    label: '1-1-3 Ofensiva',
    desc: 'Presión alta con tres delanteros',
    slots: [
      { role: 'gk', number: 1, nx: 0.07, ny: 0.5 },
      { role: 'def', number: 2, nx: 0.2, ny: 0.5 },
      { role: 'fwd', number: 11, nx: 0.39, ny: 0.22 },
      { role: 'fwd', number: 10, nx: 0.42, ny: 0.5 },
      { role: 'fwd', number: 9, nx: 0.39, ny: 0.78 },
    ],
  },
  '2-2-1': {
    label: '2-2-1 Muralla',
    desc: 'Doble muro defensivo y contragolpe',
    slots: [
      { role: 'gk', number: 1, nx: 0.06, ny: 0.5 },
      { role: 'def', number: 4, nx: 0.16, ny: 0.34 },
      { role: 'def', number: 3, nx: 0.16, ny: 0.66 },
      { role: 'mid', number: 8, nx: 0.31, ny: 0.32 },
      { role: 'fwd', number: 10, nx: 0.39, ny: 0.64 },
    ],
  },
};

export interface RuleModeConfig {
  id: MatchRuleMode;
  label: string;
  desc: string;
  goalTarget: number;
  matchSeconds: number;
  discFriction: number;
  ballFriction: number;
  restitution: number;
  maxShotSpeed: number;
  superChargeMultiplier: number;
}

export const RULE_MODES: Record<MatchRuleMode, RuleModeConfig> = {
  clasico: {
    id: 'clasico',
    label: 'Clásico',
    desc: 'Primero a 3 goles o 3 min',
    goalTarget: 3,
    matchSeconds: 180,
    discFriction: 0.978,
    ballFriction: 0.987,
    restitution: 0.88,
    maxShotSpeed: 980,
    superChargeMultiplier: 1,
  },
  turbo: {
    id: 'turbo',
    label: 'Turbo Águila',
    desc: 'Tiros súper rápidos y carga 2×',
    goalTarget: 3,
    matchSeconds: 180,
    discFriction: 0.982,
    ballFriction: 0.99,
    restitution: 0.93,
    maxShotSpeed: 1260,
    superChargeMultiplier: 2,
  },
  hielo: {
    id: 'hielo',
    label: 'Cancha de Hielo',
    desc: 'Piso resbaladizo y rebotes largos',
    goalTarget: 3,
    matchSeconds: 180,
    discFriction: 0.991,
    ballFriction: 0.994,
    restitution: 0.91,
    maxShotSpeed: 960,
    superChargeMultiplier: 1.25,
  },
  goleada: {
    id: 'goleada',
    label: 'Goleada 5',
    desc: 'Duelo largo a 5 goles',
    goalTarget: 5,
    matchSeconds: 240,
    discFriction: 0.979,
    ballFriction: 0.988,
    restitution: 0.9,
    maxShotSpeed: 1040,
    superChargeMultiplier: 1.35,
  },
};

export const QUICK_EMOTES = [
  '🦅 ¡Vamos Águilas!',
  '⚽ ¡GOOOL!',
  '🔥 ¡Qué tiro!',
  '👏 ¡Buena!',
  '😅 ¡Casi!',
  '🧱 ¡Pared!',
];
