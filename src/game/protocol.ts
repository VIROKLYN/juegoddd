import type {
  AimState,
  EmoteEvent,
  FormationId,
  MatchConfig,
  MatchRuleMode,
  MatchState,
  PhysicsEvent,
  Side,
  TeamId,
} from './types';

export interface RoomPlayerInfo {
  name: string;
  teamId: TeamId;
  formation: FormationId;
  connected: boolean;
  wantsRematch?: boolean;
}

export interface RoomLobbySnapshot {
  code: string;
  mySide: Side;
  players: {
    home: RoomPlayerInfo | null;
    away: RoomPlayerInfo | null;
  };
  ruleMode: MatchRuleMode;
  status: 'waiting' | 'playing';
}

export type ClientWsMessage =
  | {
      type: 'room:create';
      playerName: string;
      teamId: TeamId;
      formation: FormationId;
      ruleMode: MatchRuleMode;
    }
  | {
      type: 'room:join';
      code: string;
      playerName: string;
      teamId: TeamId;
      formation: FormationId;
    }
  | {
      type: 'room:rejoin';
      code: string;
      side: Side;
    }
  | {
      type: 'room:leave';
    }
  | {
      type: 'game:aim';
      aim: AimState | null;
    }
  | {
      type: 'game:shoot';
      discId: string;
      pullX: number;
      pullY: number;
      useSuper: boolean;
    }
  | {
      type: 'game:emote';
      text: string;
    }
  | {
      type: 'game:rematch';
    };

export type ServerWsMessage =
  | {
      type: 'room:joined';
      lobby: RoomLobbySnapshot;
      state: MatchState | null;
    }
  | {
      type: 'room:updated';
      lobby: Omit<RoomLobbySnapshot, 'mySide'>;
    }
  | {
      type: 'room:error';
      message: string;
    }
  | {
      type: 'game:started';
      config: MatchConfig;
      state: MatchState;
    }
  | {
      type: 'game:state';
      state: MatchState;
      events?: PhysicsEvent[];
    }
  | {
      type: 'game:aim_remote';
      side: Side;
      aim: AimState | null;
    }
  | {
      type: 'game:emote';
      emote: EmoteEvent;
    };
