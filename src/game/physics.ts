import { FORMATIONS, RULE_MODES } from './teams';
import type {
  BallEntity,
  CpuDifficulty,
  DiscEntity,
  MatchConfig,
  MatchState,
  PhysicsEvent,
  Side,
} from './types';

export const WORLD_WIDTH = 1000;
export const WORLD_HEIGHT = 600;

export const PITCH_LEFT = 64;
export const PITCH_RIGHT = 936;
export const PITCH_TOP = 44;
export const PITCH_BOTTOM = 556;
export const PITCH_WIDTH = PITCH_RIGHT - PITCH_LEFT;
export const PITCH_HEIGHT = PITCH_BOTTOM - PITCH_TOP;

export const GOAL_TOP = 212;
export const GOAL_BOTTOM = 388;
export const GOAL_DEPTH = 44;
export const POST_RADIUS = 8;
export const CORNER_CUT = 38;

export const DISC_RADIUS = 25;
export const DISC_MASS = 2.6;
export const BALL_RADIUS = 15;
export const BALL_MASS = 1.0;

export const MAX_PULL_DISTANCE = 135;
export const MIN_PULL_DISTANCE = 14;
export const TURN_DURATION_SECONDS = 16;
export const STOP_SPEED_THRESHOLD = 9;

interface PostPoint {
  x: number;
  y: number;
}

const GOAL_POSTS: PostPoint[] = [
  { x: PITCH_LEFT, y: GOAL_TOP },
  { x: PITCH_LEFT, y: GOAL_BOTTOM },
  { x: PITCH_RIGHT, y: GOAL_TOP },
  { x: PITCH_RIGHT, y: GOAL_BOTTOM },
];

export function buildFormationDiscs(config: MatchConfig): DiscEntity[] {
  const homeSlots = FORMATIONS[config.homeFormation].slots;
  const awaySlots = FORMATIONS[config.awayFormation].slots;

  const discs: DiscEntity[] = [];

  homeSlots.forEach((slot, idx) => {
    discs.push({
      id: `home_${idx}`,
      side: 'home',
      role: slot.role,
      number: slot.number,
      x: PITCH_LEFT + slot.nx * PITCH_WIDTH,
      y: PITCH_TOP + slot.ny * PITCH_HEIGHT,
      vx: 0,
      vy: 0,
      radius: DISC_RADIUS,
      mass: DISC_MASS,
    });
  });

  awaySlots.forEach((slot, idx) => {
    discs.push({
      id: `away_${idx}`,
      side: 'away',
      role: slot.role,
      number: slot.number,
      x: PITCH_RIGHT - slot.nx * PITCH_WIDTH,
      y: PITCH_TOP + slot.ny * PITCH_HEIGHT,
      vx: 0,
      vy: 0,
      radius: DISC_RADIUS,
      mass: DISC_MASS,
    });
  });

  return discs;
}

export function createInitialBall(): BallEntity {
  return {
    x: WORLD_WIDTH / 2,
    y: WORLD_HEIGHT / 2,
    vx: 0,
    vy: 0,
    radius: BALL_RADIUS,
    mass: BALL_MASS,
    angle: 0,
    spin: 0,
  };
}

export function createMatchState(
  config: MatchConfig,
  startingSide: Side = 'home'
): MatchState {
  const rule = RULE_MODES[config.ruleMode];
  return {
    config,
    discs: buildFormationDiscs(config),
    ball: createInitialBall(),
    score: { home: 0, away: 0 },
    superCharge: { home: 0, away: 0 },
    activeSide: startingSide,
    phase: 'aiming',
    goalTarget: rule.goalTarget,
    matchTimeLeft: rule.matchSeconds,
    turnTimeLeft: TURN_DURATION_SECONDS,
    goalPauseTimer: 0,
    lastGoalBy: null,
    lastTouchedBy: null,
    lastShotWasSuper: false,
    winner: null,
    goldenGoal: false,
    stats: {
      homeShots: 0,
      awayShots: 0,
      homeSuperShots: 0,
      awaySuperShots: 0,
      postHits: 0,
      turnCount: 0,
    },
    ballTrail: [],
  };
}

export function resetPositionsForKickoff(state: MatchState, kickoffSide: Side): void {
  state.discs = buildFormationDiscs(state.config);
  state.ball = createInitialBall();
  state.activeSide = kickoffSide;
  state.phase = 'aiming';
  state.turnTimeLeft = TURN_DURATION_SECONDS;
  state.lastShotWasSuper = false;
  state.ballTrail = [];
}

export function applyShot(
  state: MatchState,
  discId: string,
  pullX: number,
  pullY: number,
  useSuper: boolean
): boolean {
  if (state.phase !== 'aiming') return false;
  const disc = state.discs.find((d) => d.id === discId);
  if (!disc || disc.side !== state.activeSide) return false;

  const pullDist = Math.hypot(pullX, pullY);
  if (pullDist < MIN_PULL_DISTANCE) return false;

  const rule = RULE_MODES[state.config.ruleMode];
  const power = Math.min(1, pullDist / MAX_PULL_DISTANCE);
  const canSuper = useSuper && state.superCharge[state.activeSide] >= 100;
  const superMultiplier = canSuper ? 1.42 : 1.0;

  const speed = power * rule.maxShotSpeed * superMultiplier;
  const dirX = -pullX / pullDist;
  const dirY = -pullY / pullDist;

  disc.vx = dirX * speed;
  disc.vy = dirY * speed;

  if (canSuper) {
    state.superCharge[state.activeSide] = 0;
    state.lastShotWasSuper = true;
    if (state.activeSide === 'home') {
      state.stats.homeSuperShots += 1;
    } else {
      state.stats.awaySuperShots += 1;
    }
  } else {
    state.lastShotWasSuper = false;
  }

  if (state.activeSide === 'home') {
    state.stats.homeShots += 1;
  } else {
    state.stats.awayShots += 1;
  }
  state.stats.turnCount += 1;
  state.phase = 'simulating';
  return true;
}

function resolveCircleCollision(
  a: { x: number; y: number; vx: number; vy: number; radius: number; mass: number },
  b: { x: number; y: number; vx: number; vy: number; radius: number; mass: number },
  restitution: number
): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const minDist = a.radius + b.radius;

  if (dist >= minDist || dist === 0) {
    if (dist === 0) {
      b.x += 0.5;
    }
    return 0;
  }

  const nx = dx / dist;
  const ny = dy / dist;
  const overlap = minDist - dist;
  const totalInvMass = 1 / a.mass + 1 / b.mass;

  // Positional correction
  a.x -= nx * overlap * ((1 / a.mass) / totalInvMass);
  a.y -= ny * overlap * ((1 / a.mass) / totalInvMass);
  b.x += nx * overlap * ((1 / b.mass) / totalInvMass);
  b.y += ny * overlap * ((1 / b.mass) / totalInvMass);

  // Relative velocity along normal
  const rvx = b.vx - a.vx;
  const rvy = b.vy - a.vy;
  const velAlongNormal = rvx * nx + rvy * ny;

  if (velAlongNormal > 0) return 0;

  const j = (-(1 + restitution) * velAlongNormal) / totalInvMass;
  const ix = j * nx;
  const iy = j * ny;

  a.vx -= ix / a.mass;
  a.vy -= iy / a.mass;
  b.vx += ix / b.mass;
  b.vy += iy / b.mass;

  return Math.abs(velAlongNormal);
}

function resolveCornerBumpers(
  body: { x: number; y: number; vx: number; vy: number; radius: number },
  restitution: number
): boolean {
  let hit = false;
  // 4 corners: beveled at 45 degrees with intercept CORNER_CUT from corner
  const corners: Array<{ cx: number; cy: number; nx: number; ny: number }> = [
    { cx: PITCH_LEFT, cy: PITCH_TOP, nx: Math.SQRT1_2, ny: Math.SQRT1_2 },
    { cx: PITCH_RIGHT, cy: PITCH_TOP, nx: -Math.SQRT1_2, ny: Math.SQRT1_2 },
    { cx: PITCH_LEFT, cy: PITCH_BOTTOM, nx: Math.SQRT1_2, ny: -Math.SQRT1_2 },
    { cx: PITCH_RIGHT, cy: PITCH_BOTTOM, nx: -Math.SQRT1_2, ny: -Math.SQRT1_2 },
  ];

  // Distance from corner line: dot((x - cx, y - cy), (nx, ny)) >= CORNER_CUT * SQRT1_2 + radius
  const minProj = CORNER_CUT * Math.SQRT1_2 + body.radius;

  for (const corner of corners) {
    const px = body.x - corner.cx;
    const py = body.y - corner.cy;
    const proj = px * corner.nx + py * corner.ny;
    if (proj < minProj) {
      const push = minProj - proj;
      body.x += corner.nx * push;
      body.y += corner.ny * push;
      const vn = body.vx * corner.nx + body.vy * corner.ny;
      if (vn < 0) {
        body.vx -= (1 + restitution) * vn * corner.nx;
        body.vy -= (1 + restitution) * vn * corner.ny;
        hit = true;
      }
    }
  }
  return hit;
}

function resolvePostCollisions(
  body: { x: number; y: number; vx: number; vy: number; radius: number },
  restitution: number
): PostPoint | null {
  for (const post of GOAL_POSTS) {
    const dx = body.x - post.x;
    const dy = body.y - post.y;
    const dist = Math.hypot(dx, dy);
    const minDist = body.radius + POST_RADIUS;
    if (dist < minDist && dist > 0) {
      const nx = dx / dist;
      const ny = dy / dist;
      body.x = post.x + nx * minDist;
      body.y = post.y + ny * minDist;
      const vn = body.vx * nx + body.vy * ny;
      if (vn < 0) {
        body.vx -= (1 + restitution) * vn * nx;
        body.vy -= (1 + restitution) * vn * ny;
        return post;
      }
    }
  }
  return null;
}

function constrainDiscToPitch(disc: DiscEntity, restitution: number): boolean {
  let hit = false;
  if (disc.x - disc.radius < PITCH_LEFT) {
    disc.x = PITCH_LEFT + disc.radius;
    if (disc.vx < 0) {
      disc.vx = -disc.vx * restitution;
      hit = true;
    }
  } else if (disc.x + disc.radius > PITCH_RIGHT) {
    disc.x = PITCH_RIGHT - disc.radius;
    if (disc.vx > 0) {
      disc.vx = -disc.vx * restitution;
      hit = true;
    }
  }

  if (disc.y - disc.radius < PITCH_TOP) {
    disc.y = PITCH_TOP + disc.radius;
    if (disc.vy < 0) {
      disc.vy = -disc.vy * restitution;
      hit = true;
    }
  } else if (disc.y + disc.radius > PITCH_BOTTOM) {
    disc.y = PITCH_BOTTOM - disc.radius;
    if (disc.vy > 0) {
      disc.vy = -disc.vy * restitution;
      hit = true;
    }
  }

  if (resolveCornerBumpers(disc, restitution)) hit = true;
  resolvePostCollisions(disc, restitution);
  return hit;
}

function constrainBallToPitch(
  ball: BallEntity,
  restitution: number,
  events: PhysicsEvent[]
): Side | null {
  const inGoalMouthY = ball.y > GOAL_TOP + ball.radius * 0.35 && ball.y < GOAL_BOTTOM - ball.radius * 0.35;

  // Top & Bottom pitch walls
  if (ball.y - ball.radius < PITCH_TOP) {
    ball.y = PITCH_TOP + ball.radius;
    if (ball.vy < 0) {
      const impact = Math.min(1, Math.abs(ball.vy) / 700);
      ball.vy = -ball.vy * restitution;
      events.push({ type: 'wall_hit', x: ball.x, y: PITCH_TOP, intensity: impact });
    }
  } else if (ball.y + ball.radius > PITCH_BOTTOM) {
    ball.y = PITCH_BOTTOM - ball.radius;
    if (ball.vy > 0) {
      const impact = Math.min(1, Math.abs(ball.vy) / 700);
      ball.vy = -ball.vy * restitution;
      events.push({ type: 'wall_hit', x: ball.x, y: PITCH_BOTTOM, intensity: impact });
    }
  }

  // Left & Right walls (outside goal mouth) or Goal Net detection
  if (!inGoalMouthY) {
    if (ball.x - ball.radius < PITCH_LEFT && ball.x > PITCH_LEFT - GOAL_DEPTH) {
      // Check if it hit inside top/bottom net walls when already inside goal
      if (ball.x < PITCH_LEFT - 2) {
        if (ball.y - ball.radius < GOAL_TOP) {
          ball.y = GOAL_TOP + ball.radius;
          ball.vy = Math.abs(ball.vy) * 0.5;
        } else if (ball.y + ball.radius > GOAL_BOTTOM) {
          ball.y = GOAL_BOTTOM - ball.radius;
          ball.vy = -Math.abs(ball.vy) * 0.5;
        }
      } else {
        ball.x = PITCH_LEFT + ball.radius;
        if (ball.vx < 0) {
          const impact = Math.min(1, Math.abs(ball.vx) / 700);
          ball.vx = -ball.vx * restitution;
          events.push({ type: 'wall_hit', x: PITCH_LEFT, y: ball.y, intensity: impact });
        }
      }
    } else if (ball.x + ball.radius > PITCH_RIGHT && ball.x < PITCH_RIGHT + GOAL_DEPTH) {
      if (ball.x > PITCH_RIGHT + 2) {
        if (ball.y - ball.radius < GOAL_TOP) {
          ball.y = GOAL_TOP + ball.radius;
          ball.vy = Math.abs(ball.vy) * 0.5;
        } else if (ball.y + ball.radius > GOAL_BOTTOM) {
          ball.y = GOAL_BOTTOM - ball.radius;
          ball.vy = -Math.abs(ball.vy) * 0.5;
        }
      } else {
        ball.x = PITCH_RIGHT - ball.radius;
        if (ball.vx > 0) {
          const impact = Math.min(1, Math.abs(ball.vx) / 700);
          ball.vx = -ball.vx * restitution;
          events.push({ type: 'wall_hit', x: PITCH_RIGHT, y: ball.y, intensity: impact });
        }
      }
    }
  }

  // Corner bevel bumpers
  if (resolveCornerBumpers(ball, restitution)) {
    events.push({ type: 'wall_hit', x: ball.x, y: ball.y, intensity: 0.5 });
  }

  // Goalpost collisions
  const postHit = resolvePostCollisions(ball, Math.min(0.95, restitution + 0.05));
  if (postHit) {
    events.push({ type: 'post_hit', x: postHit.x, y: postHit.y, intensity: 0.9 });
  }

  // Check if ball completely crossed goal line into Left Goal (Away scores!) or Right Goal (Home scores!)
  if (ball.x + ball.radius * 0.55 < PITCH_LEFT && ball.y > GOAL_TOP && ball.y < GOAL_BOTTOM) {
    // Clamp inside back net
    if (ball.x - ball.radius < PITCH_LEFT - GOAL_DEPTH + 4) {
      ball.x = PITCH_LEFT - GOAL_DEPTH + 4 + ball.radius;
      ball.vx = -ball.vx * 0.25;
    }
    return 'away';
  }
  if (ball.x - ball.radius * 0.55 > PITCH_RIGHT && ball.y > GOAL_TOP && ball.y < GOAL_BOTTOM) {
    if (ball.x + ball.radius > PITCH_RIGHT + GOAL_DEPTH - 4) {
      ball.x = PITCH_RIGHT + GOAL_DEPTH - 4 - ball.radius;
      ball.vx = -ball.vx * 0.25;
    }
    return 'home';
  }

  return null;
}

export function stepMatchPhysics(state: MatchState, rawDt: number): PhysicsEvent[] {
  const dt = Math.min(Math.max(rawDt, 0), 0.05);
  const events: PhysicsEvent[] = [];

  if (state.phase === 'finished') {
    return events;
  }

  // Countdown match timer during active aiming/simulating
  if (state.phase === 'aiming' || state.phase === 'simulating') {
    if (!state.goldenGoal && state.matchTimeLeft > 0) {
      state.matchTimeLeft = Math.max(0, state.matchTimeLeft - dt);
      if (state.matchTimeLeft === 0) {
        if (state.score.home > state.score.away) {
          state.winner = 'home';
          state.phase = 'finished';
          return events;
        } else if (state.score.away > state.score.home) {
          state.winner = 'away';
          state.phase = 'finished';
          return events;
        } else {
          // Tie at 0:00 -> Golden Goal!
          state.goldenGoal = true;
        }
      }
    }
  }

  if (state.phase === 'aiming') {
    state.turnTimeLeft = Math.max(0, state.turnTimeLeft - dt);
    if (state.turnTimeLeft === 0) {
      state.activeSide = state.activeSide === 'home' ? 'away' : 'home';
      state.turnTimeLeft = TURN_DURATION_SECONDS;
    }
    return events;
  }

  if (state.phase === 'goal_pause') {
    state.goalPauseTimer = Math.max(0, state.goalPauseTimer - dt);
    // Still gently damp ball in net
    state.ball.x += state.ball.vx * dt;
    state.ball.y += state.ball.vy * dt;
    state.ball.vx *= 0.88;
    state.ball.vy *= 0.88;
    if (state.goalPauseTimer === 0) {
      const winnerSide =
        state.score.home >= state.goalTarget || (state.goldenGoal && state.score.home > state.score.away)
          ? 'home'
          : state.score.away >= state.goalTarget || (state.goldenGoal && state.score.away > state.score.home)
            ? 'away'
            : null;
      if (winnerSide) {
        state.winner = winnerSide;
        state.phase = 'finished';
      } else {
        // Team that conceded kicks off
        const kickoffSide: Side = state.lastGoalBy === 'home' ? 'away' : 'home';
        resetPositionsForKickoff(state, kickoffSide);
      }
    }
    return events;
  }

  // Simulating phase
  const rule = RULE_MODES[state.config.ruleMode];
  const subSteps = 4;
  const subDt = dt / subSteps;
  const discDecay = Math.pow(rule.discFriction, (dt * 60) / subSteps);
  const ballDecay = Math.pow(rule.ballFriction, (dt * 60) / subSteps);

  for (let s = 0; s < subSteps; s++) {
    // Move discs
    for (const disc of state.discs) {
      disc.x += disc.vx * subDt;
      disc.y += disc.vy * subDt;
      disc.vx *= discDecay;
      disc.vy *= discDecay;
    }

    // Move ball
    state.ball.x += state.ball.vx * subDt;
    state.ball.y += state.ball.vy * subDt;
    state.ball.vx *= ballDecay;
    state.ball.vy *= ballDecay;
    const ballSpeed = Math.hypot(state.ball.vx, state.ball.vy);
    state.ball.angle += (ballSpeed * subDt) / state.ball.radius;

    // Disc-to-disc collisions
    for (let i = 0; i < state.discs.length; i++) {
      for (let j = i + 1; j < state.discs.length; j++) {
        const impactSpeed = resolveCircleCollision(
          state.discs[i],
          state.discs[j],
          rule.restitution
        );
        if (impactSpeed > 45 && s === 0) {
          events.push({
            type: 'disc_hit',
            x: (state.discs[i].x + state.discs[j].x) / 2,
            y: (state.discs[i].y + state.discs[j].y) / 2,
            intensity: Math.min(1, impactSpeed / 750),
          });
        }
      }
    }

    // Disc-to-ball collisions
    for (const disc of state.discs) {
      const impactSpeed = resolveCircleCollision(disc, state.ball, rule.restitution + 0.04);
      if (impactSpeed > 15) {
        state.lastTouchedBy = disc.side;
        const chargeGain = Math.min(45, Math.max(12, Math.round((impactSpeed / 550) * 34))) * rule.superChargeMultiplier;
        state.superCharge[disc.side] = Math.min(100, state.superCharge[disc.side] + chargeGain);

        const isHeavy = state.lastShotWasSuper && disc.side === state.activeSide;
        events.push({
          type: isHeavy ? 'super_hit' : 'kick',
          x: state.ball.x,
          y: state.ball.y,
          intensity: Math.min(1, impactSpeed / 650),
          side: disc.side,
        });
      }
    }

    // Wall constraints
    for (const disc of state.discs) {
      constrainDiscToPitch(disc, rule.restitution);
    }

    const prevEventsLen = events.length;
    const scoredBy = constrainBallToPitch(state.ball, rule.restitution, events);
    for (let eIdx = prevEventsLen; eIdx < events.length; eIdx++) {
      if (events[eIdx].type === 'post_hit') {
        state.stats.postHits += 1;
      }
    }

    if (scoredBy) {
      if (scoredBy === 'home') {
        state.score.home += 1;
      } else {
        state.score.away += 1;
      }
      state.lastGoalBy = scoredBy;
      state.phase = 'goal_pause';
      state.goalPauseTimer = 2.1;
      events.push({
        type: 'goal',
        x: state.ball.x,
        y: state.ball.y,
        intensity: 1,
        side: scoredBy,
      });
      return events;
    }
  }

  // Record ball trail while fast
  const currentBallSpeed = Math.hypot(state.ball.vx, state.ball.vy);
  if (currentBallSpeed > 90) {
    state.ballTrail.push({ x: state.ball.x, y: state.ball.y });
    if (state.ballTrail.length > 14) {
      state.ballTrail.shift();
    }
  } else if (state.ballTrail.length > 0) {
    state.ballTrail.shift();
  }

  // Check if all bodies have settled
  let moving = currentBallSpeed > STOP_SPEED_THRESHOLD;
  if (!moving) {
    for (const disc of state.discs) {
      if (Math.hypot(disc.vx, disc.vy) > STOP_SPEED_THRESHOLD) {
        moving = true;
        break;
      }
    }
  }

  if (!moving) {
    for (const disc of state.discs) {
      disc.vx = 0;
      disc.vy = 0;
    }
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ballTrail = [];
    state.lastShotWasSuper = false;
    state.activeSide = state.activeSide === 'home' ? 'away' : 'home';
    state.phase = 'aiming';
    state.turnTimeLeft = TURN_DURATION_SECONDS;
  }

  return events;
}

export interface AimPreview {
  discEndX: number;
  discEndY: number;
  ballHitPoint: { x: number; y: number } | null;
  ballDirX: number;
  ballDirY: number;
  power: number;
}

export function predictAimTrajectory(
  state: MatchState,
  discId: string,
  pullX: number,
  pullY: number,
  useSuper: boolean
): AimPreview | null {
  const disc = state.discs.find((d) => d.id === discId);
  if (!disc) return null;
  const pullDist = Math.hypot(pullX, pullY);
  if (pullDist < MIN_PULL_DISTANCE) return null;

  const power = Math.min(1, pullDist / MAX_PULL_DISTANCE);
  const dirX = -pullX / pullDist;
  const dirY = -pullY / pullDist;

  const maxRayLength = (110 + power * 230) * (useSuper ? 1.25 : 1);

  // Ray-circle intersection against expanded ball radius (disc.radius + ball.radius)
  const combinedR = disc.radius + state.ball.radius;
  const fx = disc.x - state.ball.x;
  const fy = disc.y - state.ball.y;

  const b = 2 * (fx * dirX + fy * dirY);
  const c = fx * fx + fy * fy - combinedR * combinedR;
  const discriminant = b * b - 4 * c;

  let hitT: number | null = null;
  if (discriminant >= 0) {
    const sqrtD = Math.sqrt(discriminant);
    const t1 = (-b - sqrtD) / 2;
    if (t1 > 0 && t1 <= maxRayLength) {
      hitT = t1;
    }
  }

  // Clamp preview inside pitch walls
  let endDist = hitT ?? maxRayLength;
  if (dirX < 0) endDist = Math.min(endDist, (PITCH_LEFT + disc.radius - disc.x) / dirX);
  if (dirX > 0) endDist = Math.min(endDist, (PITCH_RIGHT - disc.radius - disc.x) / dirX);
  if (dirY < 0) endDist = Math.min(endDist, (PITCH_TOP + disc.radius - disc.y) / dirY);
  if (dirY > 0) endDist = Math.min(endDist, (PITCH_BOTTOM - disc.radius - disc.y) / dirY);
  endDist = Math.max(12, endDist);

  const discEndX = disc.x + dirX * endDist;
  const discEndY = disc.y + dirY * endDist;

  if (hitT !== null && hitT <= endDist + 1) {
    const contactX = disc.x + dirX * hitT;
    const contactY = disc.y + dirY * hitT;
    const bdx = state.ball.x - contactX;
    const bdy = state.ball.y - contactY;
    const bLen = Math.hypot(bdx, bdy) || 1;
    return {
      discEndX: contactX,
      discEndY: contactY,
      ballHitPoint: { x: state.ball.x, y: state.ball.y },
      ballDirX: bdx / bLen,
      ballDirY: bdy / bLen,
      power,
    };
  }

  return {
    discEndX,
    discEndY,
    ballHitPoint: null,
    ballDirX: 0,
    ballDirY: 0,
    power,
  };
}

export interface CpuShotDecision {
  discId: string;
  pullX: number;
  pullY: number;
  useSuper: boolean;
}

export function computeCpuShot(
  state: MatchState,
  difficulty: CpuDifficulty,
  rng: () => number = Math.random
): CpuShotDecision | null {
  const side = state.activeSide;
  const teamDiscs = state.discs.filter((d) => d.side === side);
  if (teamDiscs.length === 0) return null;

  // Target goal center (away shoots left at PITCH_LEFT; home shoots right at PITCH_RIGHT)
  const targetGoalX = side === 'away' ? PITCH_LEFT : PITCH_RIGHT;
  const targetGoalY = WORLD_HEIGHT / 2;

  const ball = state.ball;
  // Ideal contact point on the ball opposite to the target goal
  const toGoalX = targetGoalX - ball.x;
  const toGoalY = targetGoalY - ball.y;
  const toGoalLen = Math.hypot(toGoalX, toGoalY) || 1;
  const goalDirX = toGoalX / toGoalLen;
  const goalDirY = toGoalY / toGoalLen;

  const contactX = ball.x - goalDirX * (DISC_RADIUS + BALL_RADIUS - 2);
  const contactY = ball.y - goalDirY * (DISC_RADIUS + BALL_RADIUS - 2);

  let bestScore = -Infinity;
  let bestDisc = teamDiscs[0];
  let bestAimX = contactX - bestDisc.x;
  let bestAimY = contactY - bestDisc.y;

  for (const disc of teamDiscs) {
    const dx = contactX - disc.x;
    const dy = contactY - disc.y;
    const dist = Math.hypot(dx, dy) || 1;
    const shotDirX = dx / dist;
    const shotDirY = dy / dist;

    // Alignment between disc->ball and ball->goal
    const alignment = shotDirX * goalDirX + shotDirY * goalDirY;
    // Check if another disc blocks the path
    let blockedPenalty = 0;
    for (const other of state.discs) {
      if (other.id === disc.id) continue;
      const odx = other.x - disc.x;
      const ody = other.y - disc.y;
      const proj = odx * shotDirX + ody * shotDirY;
      if (proj > 0 && proj < dist) {
        const perp = Math.abs(odx * -shotDirY + ody * shotDirX);
        if (perp < DISC_RADIUS * 1.9) {
          blockedPenalty += 1.6;
        }
      }
    }

    // Favor discs positioned behind the ball relative to target goal
    const behindBallBonus =
      side === 'away' ? (disc.x > ball.x ? 0.55 : -0.4) : disc.x < ball.x ? 0.55 : -0.4;

    const score = alignment * 2.2 - dist / 460 + behindBallBonus - blockedPenalty;
    if (score > bestScore) {
      bestScore = score;
      bestDisc = disc;
      bestAimX = dx;
      bestAimY = dy;
    }
  }

  const aimDist = Math.hypot(bestAimX, bestAimY) || 1;
  let dirX = bestAimX / aimDist;
  let dirY = bestAimY / aimDist;

  // Apply difficulty jitter
  const jitterRad =
    difficulty === 'relajado' ? 0.22 : difficulty === 'normal' ? 0.08 : 0.015;
  const angleOffset = (rng() * 2 - 1) * jitterRad;
  const cos = Math.cos(angleOffset);
  const sin = Math.sin(angleOffset);
  const rx = dirX * cos - dirY * sin;
  const ry = dirX * sin + dirY * cos;
  dirX = rx;
  dirY = ry;

  const desiredPower =
    difficulty === 'relajado'
      ? 0.58 + rng() * 0.28
      : difficulty === 'normal'
        ? 0.72 + rng() * 0.24
        : 0.85 + rng() * 0.15;

  const pullDist = Math.max(MIN_PULL_DISTANCE + 8, desiredPower * MAX_PULL_DISTANCE);
  const useSuper =
    state.superCharge[side] >= 100 && bestScore > 0.7 && difficulty !== 'relajado';

  return {
    discId: bestDisc.id,
    pullX: -dirX * pullDist,
    pullY: -dirY * pullDist,
    useSuper,
  };
}
