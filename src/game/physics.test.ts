import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyShot,
  computeCpuShot,
  createMatchState,
  GOAL_BOTTOM,
  GOAL_TOP,
  PITCH_LEFT,
  PITCH_RIGHT,
  predictAimTrajectory,
  stepMatchPhysics,
  WORLD_HEIGHT,
} from './physics';
import type { MatchConfig } from './types';

const DEFAULT_CONFIG: MatchConfig = {
  homeTeamId: 'america',
  awayTeamId: 'chivas',
  homeFormation: '1-2-2',
  awayFormation: '1-2-2',
  ruleMode: 'clasico',
  homeName: 'Águilas',
  awayName: 'Rival',
};

test('createMatchState spawns 5 home and 5 away discs with centered ball', () => {
  const state = createMatchState(DEFAULT_CONFIG);
  assert.equal(state.discs.length, 10);
  assert.equal(state.discs.filter((d) => d.side === 'home').length, 5);
  assert.equal(state.discs.filter((d) => d.side === 'away').length, 5);
  assert.equal(state.score.home, 0);
  assert.equal(state.score.away, 0);
  assert.equal(state.ball.x, 500);
  assert.equal(state.ball.y, 300);
  assert.equal(state.phase, 'aiming');
});

test('applyShot rejects invalid side and applies opposite velocity vector', () => {
  const state = createMatchState(DEFAULT_CONFIG, 'home');
  const awayDisc = state.discs.find((d) => d.side === 'away')!;
  assert.equal(applyShot(state, awayDisc.id, -80, 0, false), false);

  const homeDisc = state.discs.find((d) => d.side === 'home' && d.number === 10)!;
  const ok = applyShot(state, homeDisc.id, -100, 0, false);
  assert.equal(ok, true);
  assert.equal(state.phase, 'simulating');
  assert.ok(homeDisc.vx > 0, 'pulling left should shoot disc right');
  assert.equal(state.stats.homeShots, 1);
});

test('Super Shot consumes 100 charge and boosts shot speed', () => {
  const normalState = createMatchState(DEFAULT_CONFIG, 'home');
  const superState = createMatchState(DEFAULT_CONFIG, 'home');
  superState.superCharge.home = 100;

  const d1 = normalState.discs.find((d) => d.id === 'home_3')!;
  const d2 = superState.discs.find((d) => d.id === 'home_3')!;

  applyShot(normalState, d1.id, -135, 0, false);
  applyShot(superState, d2.id, -135, 0, true);

  assert.ok(d2.vx > d1.vx * 1.35, 'Super shot should be noticeably faster');
  assert.equal(superState.superCharge.home, 0);
  assert.equal(superState.stats.homeSuperShots, 1);
});

test('disc-ball collision transfers velocity and charges super meter', () => {
  const state = createMatchState(DEFAULT_CONFIG, 'home');
  const striker = state.discs.find((d) => d.id === 'home_3')!;
  // Place striker right behind centered ball and shoot straight right
  striker.x = state.ball.x - 50;
  striker.y = state.ball.y;

  applyShot(state, striker.id, -120, 0, false);

  let kicked = false;
  for (let i = 0; i < 15; i++) {
    const events = stepMatchPhysics(state, 1 / 60);
    if (events.some((e) => e.type === 'kick')) {
      kicked = true;
      break;
    }
  }

  assert.equal(kicked, true);
  assert.ok(state.ball.vx > 200, 'Ball should move fast to the right after impact');
  assert.ok(state.superCharge.home > 0, 'Home super charge should increase after hitting ball');
});

test('ball entering right goal awards goal to home and transitions to goal_pause', () => {
  const state = createMatchState(DEFAULT_CONFIG, 'home');
  state.phase = 'simulating';
  state.ball.x = PITCH_RIGHT - 4;
  state.ball.y = (GOAL_TOP + GOAL_BOTTOM) / 2;
  state.ball.vx = 550;
  state.ball.vy = 0;

  let goalEvent = false;
  for (let i = 0; i < 15; i++) {
    const events = stepMatchPhysics(state, 1 / 60);
    if (events.some((e) => e.type === 'goal')) {
      goalEvent = true;
      break;
    }
  }

  assert.equal(goalEvent, true);
  assert.equal(state.score.home, 1);
  assert.equal(state.lastGoalBy, 'home');
  assert.equal(state.phase, 'goal_pause');

  // Advance past goal pause and confirm kickoff switches to away (who conceded)
  for (let i = 0; i < 140; i++) {
    stepMatchPhysics(state, 1 / 60);
  }
  assert.equal(state.phase, 'aiming');
  assert.equal(state.activeSide, 'away');
  assert.equal(state.ball.x, 500);
});

test('ball hitting left goal outside mouth bounces back in play', () => {
  const state = createMatchState(DEFAULT_CONFIG, 'home');
  state.phase = 'simulating';
  state.ball.x = PITCH_LEFT + 20;
  state.ball.y = 100; // well above GOAL_TOP (212)
  state.ball.vx = -500;
  state.ball.vy = 0;

  for (let i = 0; i < 10; i++) {
    stepMatchPhysics(state, 1 / 60);
  }

  assert.equal(state.score.away, 0);
  assert.ok(state.ball.vx > 0, 'Ball should bounce back right');
  assert.ok(state.ball.x >= PITCH_LEFT + state.ball.radius - 0.1);
});

test('predictAimTrajectory detects ball contact and computes outgoing ball direction', () => {
  const state = createMatchState(DEFAULT_CONFIG, 'home');
  const striker = state.discs.find((d) => d.id === 'home_3')!;
  striker.x = state.ball.x - 80;
  striker.y = state.ball.y;

  const preview = predictAimTrajectory(state, striker.id, -100, 0, false);
  assert.ok(preview !== null);
  assert.ok(preview.ballHitPoint !== null);
  assert.ok(preview.ballDirX > 0.9);
  assert.ok(Math.abs(preview.ballDirY) < 0.1);
});

test('computeCpuShot generates valid deterministic shot for away team', () => {
  const state = createMatchState(DEFAULT_CONFIG, 'away');
  const decision = computeCpuShot(state, 'leyenda', () => 0.5);
  assert.ok(decision !== null);
  assert.ok(decision.discId.startsWith('away_'));
  assert.ok(Number.isFinite(decision.pullX) && Number.isFinite(decision.pullY));
  assert.ok(Math.hypot(decision.pullX, decision.pullY) >= 14);
  assert.equal(WORLD_HEIGHT, 600);
});
