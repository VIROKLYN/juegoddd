import React, { useEffect, useRef } from 'react';
import {
  CORNER_CUT,
  DISC_RADIUS,
  GOAL_BOTTOM,
  GOAL_DEPTH,
  GOAL_TOP,
  MAX_PULL_DISTANCE,
  MIN_PULL_DISTANCE,
  PITCH_BOTTOM,
  PITCH_LEFT,
  PITCH_RIGHT,
  PITCH_TOP,
  POST_RADIUS,
  predictAimTrajectory,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from '../game/physics';
import { TEAMS } from '../game/teams';
import type { AimState, MatchState, PhysicsEvent, Side } from '../game/types';

interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

const MAX_PARTICLES = 110;

interface PitchCanvasProps {
  matchStateRef: React.MutableRefObject<MatchState>;
  canControlSide: Side | 'both' | null;
  playerViewSide: Side;
  superArmed: boolean;
  remoteAimRef: React.MutableRefObject<{ side: Side; aim: AimState | null } | null>;
  pendingEventsRef: React.MutableRefObject<PhysicsEvent[]>;
  onAimChange?: (aim: AimState | null) => void;
  onShoot: (discId: string, pullX: number, pullY: number, useSuper: boolean) => void;
}

export const PitchCanvas: React.FC<PitchCanvasProps> = ({
  matchStateRef,
  canControlSide,
  playerViewSide,
  superArmed,
  remoteAimRef,
  pendingEventsRef,
  onAimChange,
  onShoot,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const localAimRef = useRef<AimState | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const layoutRef = useRef({
    width: 1000,
    height: 600,
    isPortrait: false,
    flipForAway: false,
    scale: 1,
    offsetX: 0,
    offsetY: 0,
  });

  const fxRef = useRef({
    shake: 0,
    hitFlash: 0,
    netWaveLeft: 0,
    netWaveRight: 0,
    particles: Array.from({ length: MAX_PARTICLES }, (): Particle => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      life: 0,
      maxLife: 1,
      size: 3,
      color: '#FACC15',
    })),
    particleCursor: 0,
  });

  const callbacksRef = useRef({ onAimChange, onShoot, canControlSide, superArmed, playerViewSide });
  callbacksRef.current = { onAimChange, onShoot, canControlSide, superArmed, playerViewSide };

  // Convert client pointer coordinates -> canonical world coordinates (1000 x 600)
  const clientToWorld = (clientX: number, clientY: number): { x: number; y: number } | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const lx = clientX - rect.left;
    const ly = clientY - rect.top;

    const { isPortrait, flipForAway, scale, offsetX, offsetY } = layoutRef.current;
    const sx = (lx - offsetX) / scale;
    const sy = (ly - offsetY) / scale;

    if (!isPortrait) {
      return { x: sx, y: sy };
    }
    // Portrait mapping:
    // If flipForAway is false (home at bottom, attacking up to x=1000):
    //   screenX = y, screenY = WORLD_WIDTH - x  =>  x = WORLD_WIDTH - sy, y = sx
    // If flipForAway is true (away at bottom, attacking up to x=0):
    //   screenX = WORLD_HEIGHT - y, screenY = x  =>  x = sy, y = WORLD_HEIGHT - sx
    if (!flipForAway) {
      return { x: WORLD_WIDTH - sy, y: sx };
    }
    return { x: sy, y: WORLD_HEIGHT - sx };
  };

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const updateSize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(280, Math.floor(rect.width));
      const h = Math.max(280, Math.floor(rect.height));

      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;

      const isPortrait = h > w * 1.04;
      const baseW = isPortrait ? WORLD_HEIGHT : WORLD_WIDTH;
      const baseH = isPortrait ? WORLD_WIDTH : WORLD_HEIGHT;
      const scale = Math.min(w / baseW, h / baseH);
      const offsetX = (w - baseW * scale) / 2;
      const offsetY = (h - baseH * scale) / 2;

      layoutRef.current = {
        width: w,
        height: h,
        isPortrait,
        flipForAway: isPortrait && callbacksRef.current.playerViewSide === 'away',
        scale,
        offsetX,
        offsetY,
      };
    };

    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(container);
    window.addEventListener('resize', updateSize);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', updateSize);
    };
  }, [playerViewSide]);

  useEffect(() => {
    const spawnBurst = (x: number, y: number, count: number, color: string, speedMax = 260) => {
      const fx = fxRef.current;
      for (let i = 0; i < count; i++) {
        const p = fx.particles[fx.particleCursor];
        fx.particleCursor = (fx.particleCursor + 1) % MAX_PARTICLES;
        const angle = Math.random() * Math.PI * 2;
        const speed = 40 + Math.random() * speedMax;
        p.active = true;
        p.x = x;
        p.y = y;
        p.vx = Math.cos(angle) * speed;
        p.vy = Math.sin(angle) * speed;
        p.maxLife = 0.35 + Math.random() * 0.45;
        p.life = p.maxLife;
        p.size = 2.5 + Math.random() * 4.5;
        p.color = color;
      }
    };

    let rafId = 0;
    let lastTime = performance.now();

    const draw = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (!canvas || !ctx) {
        rafId = requestAnimationFrame(draw);
        return;
      }

      const state = matchStateRef.current;
      const fx = fxRef.current;

      // Consume pending physics events into particles & shake
      if (pendingEventsRef.current.length > 0) {
        const events = pendingEventsRef.current.splice(0, pendingEventsRef.current.length);
        for (const ev of events) {
          if (ev.type === 'kick') {
            spawnBurst(ev.x, ev.y, 7, '#FFFFFF', 180);
            fx.shake = Math.max(fx.shake, ev.intensity * 3.5);
          } else if (ev.type === 'super_hit') {
            spawnBurst(ev.x, ev.y, 24, '#FACC15', 380);
            fx.shake = Math.max(fx.shake, 11);
            fx.hitFlash = 0.14;
          } else if (ev.type === 'disc_hit') {
            spawnBurst(ev.x, ev.y, 5, '#CBD5E1', 140);
            fx.shake = Math.max(fx.shake, ev.intensity * 2.5);
          } else if (ev.type === 'post_hit') {
            spawnBurst(ev.x, ev.y, 14, '#FDE047', 260);
            fx.shake = Math.max(fx.shake, 8);
          } else if (ev.type === 'goal') {
            const teamColor = ev.side === 'home'
              ? TEAMS[state.config.homeTeamId].primary
              : TEAMS[state.config.awayTeamId].primary;
            spawnBurst(ev.x, ev.y, 45, teamColor, 440);
            spawnBurst(ev.x, ev.y, 30, '#FFFFFF', 360);
            fx.shake = 16;
            if (ev.x < WORLD_WIDTH / 2) fx.netWaveLeft = 1;
            else fx.netWaveRight = 1;
          }
        }
      }

      // Decay FX
      fx.shake = Math.max(0, fx.shake - dt * 28);
      fx.hitFlash = Math.max(0, fx.hitFlash - dt);
      fx.netWaveLeft = Math.max(0, fx.netWaveLeft - dt * 1.4);
      fx.netWaveRight = Math.max(0, fx.netWaveRight - dt * 1.4);

      for (const p of fx.particles) {
        if (!p.active) continue;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.94;
        p.vy *= 0.94;
        p.life -= dt;
        if (p.life <= 0) p.active = false;
      }

      // Begin Canvas Render
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const { width, height, isPortrait, flipForAway, scale, offsetX, offsetY } = layoutRef.current;
      layoutRef.current.flipForAway = isPortrait && callbacksRef.current.playerViewSide === 'away';

      ctx.save();
      ctx.scale(dpr, dpr);

      // Stadium dark surround
      ctx.fillStyle = '#07111e';
      ctx.fillRect(0, 0, width, height);

      // Subtle stadium floodlight radial glow
      const bgGrad = ctx.createRadialGradient(width / 2, height / 2, 40, width / 2, height / 2, Math.max(width, height) * 0.72);
      bgGrad.addColorStop(0, 'rgba(20, 62, 46, 0.38)');
      bgGrad.addColorStop(1, 'rgba(6, 13, 24, 0.95)');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      const shakeX = fx.shake > 0 ? (Math.random() * 2 - 1) * fx.shake : 0;
      const shakeY = fx.shake > 0 ? (Math.random() * 2 - 1) * fx.shake : 0;

      ctx.translate(offsetX + shakeX, offsetY + shakeY);
      ctx.scale(scale, scale);

      if (isPortrait) {
        if (!layoutRef.current.flipForAway) {
          ctx.translate(0, WORLD_WIDTH);
          ctx.rotate(-Math.PI / 2);
        } else {
          ctx.translate(WORLD_HEIGHT, 0);
          ctx.rotate(Math.PI / 2);
        }
      }

      const isIce = state.config.ruleMode === 'hielo';
      const isTurbo = state.config.ruleMode === 'turbo';

      // Pitch Outer Apron
      ctx.fillStyle = isIce ? '#0f283b' : '#0b291c';
      ctx.beginPath();
      ctx.roundRect(12, 16, WORLD_WIDTH - 24, WORLD_HEIGHT - 32, 24);
      ctx.fill();

      // Playable Turf with mowed stripes
      const stripeCount = 10;
      const pitchW = PITCH_RIGHT - PITCH_LEFT;
      const pitchH = PITCH_BOTTOM - PITCH_TOP;
      const stripeW = pitchW / stripeCount;

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(PITCH_LEFT + CORNER_CUT, PITCH_TOP);
      ctx.lineTo(PITCH_RIGHT - CORNER_CUT, PITCH_TOP);
      ctx.lineTo(PITCH_RIGHT, PITCH_TOP + CORNER_CUT);
      ctx.lineTo(PITCH_RIGHT, PITCH_BOTTOM - CORNER_CUT);
      ctx.lineTo(PITCH_RIGHT - CORNER_CUT, PITCH_BOTTOM);
      ctx.lineTo(PITCH_LEFT + CORNER_CUT, PITCH_BOTTOM);
      ctx.lineTo(PITCH_LEFT, PITCH_BOTTOM - CORNER_CUT);
      ctx.lineTo(PITCH_LEFT, PITCH_TOP + CORNER_CUT);
      ctx.closePath();
      ctx.clip();

      for (let i = 0; i < stripeCount; i++) {
        if (isIce) {
          ctx.fillStyle = i % 2 === 0 ? '#184b6b' : '#1d5a80';
        } else if (isTurbo) {
          ctx.fillStyle = i % 2 === 0 ? '#124e33' : '#165e3d';
        } else {
          ctx.fillStyle = i % 2 === 0 ? '#135a38' : '#176942';
        }
        ctx.fillRect(PITCH_LEFT + i * stripeW, PITCH_TOP, stripeW + 1, pitchH);
      }

      // Subtle glossy sheen on ice mode
      if (isIce) {
        const iceGrad = ctx.createLinearGradient(PITCH_LEFT, PITCH_TOP, PITCH_RIGHT, PITCH_BOTTOM);
        iceGrad.addColorStop(0, 'rgba(186, 230, 253, 0.14)');
        iceGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.05)');
        iceGrad.addColorStop(1, 'rgba(56, 189, 248, 0.12)');
        ctx.fillStyle = iceGrad;
        ctx.fillRect(PITCH_LEFT, PITCH_TOP, pitchW, pitchH);
      }

      // Pitch markings
      ctx.strokeStyle = isIce ? 'rgba(224, 242, 254, 0.72)' : 'rgba(255, 255, 255, 0.65)';
      ctx.lineWidth = 3;

      // Center line & circle
      ctx.beginPath();
      ctx.moveTo(WORLD_WIDTH / 2, PITCH_TOP);
      ctx.lineTo(WORLD_WIDTH / 2, PITCH_BOTTOM);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(WORLD_WIDTH / 2, WORLD_HEIGHT / 2, 74, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.beginPath();
      ctx.arc(WORLD_WIDTH / 2, WORLD_HEIGHT / 2, 5, 0, Math.PI * 2);
      ctx.fill();

      // Penalty boxes
      const boxW = 128;
      const boxH = 264;
      ctx.strokeRect(PITCH_LEFT, WORLD_HEIGHT / 2 - boxH / 2, boxW, boxH);
      ctx.strokeRect(PITCH_RIGHT - boxW, WORLD_HEIGHT / 2 - boxH / 2, boxW, boxH);

      // Goal areas
      const smallBoxW = 54;
      const smallBoxH = 176;
      ctx.strokeRect(PITCH_LEFT, WORLD_HEIGHT / 2 - smallBoxH / 2, smallBoxW, smallBoxH);
      ctx.strokeRect(PITCH_RIGHT - smallBoxW, WORLD_HEIGHT / 2 - smallBoxH / 2, smallBoxW, smallBoxH);

      // Penalty arcs
      ctx.beginPath();
      ctx.arc(PITCH_LEFT + 94, WORLD_HEIGHT / 2, 62, -0.68, 0.68);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(PITCH_RIGHT - 94, WORLD_HEIGHT / 2, 62, Math.PI - 0.68, Math.PI + 0.68);
      ctx.stroke();

      ctx.restore();

      // Pitch outer perimeter rail + 45 deg corner cushions
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 4;
      ctx.beginPath();
      // Top wall
      ctx.moveTo(PITCH_LEFT + CORNER_CUT, PITCH_TOP);
      ctx.lineTo(PITCH_RIGHT - CORNER_CUT, PITCH_TOP);
      // Top-right corner
      ctx.lineTo(PITCH_RIGHT, PITCH_TOP + CORNER_CUT);
      // Right wall above goal
      ctx.lineTo(PITCH_RIGHT, GOAL_TOP);
      ctx.moveTo(PITCH_RIGHT, GOAL_BOTTOM);
      ctx.lineTo(PITCH_RIGHT, PITCH_BOTTOM - CORNER_CUT);
      // Bottom-right corner
      ctx.lineTo(PITCH_RIGHT - CORNER_CUT, PITCH_BOTTOM);
      // Bottom wall
      ctx.lineTo(PITCH_LEFT + CORNER_CUT, PITCH_BOTTOM);
      // Bottom-left corner
      ctx.lineTo(PITCH_LEFT, PITCH_BOTTOM - CORNER_CUT);
      // Left wall below goal
      ctx.lineTo(PITCH_LEFT, GOAL_BOTTOM);
      ctx.moveTo(PITCH_LEFT, GOAL_TOP);
      ctx.lineTo(PITCH_LEFT, PITCH_TOP + CORNER_CUT);
      ctx.closePath();
      ctx.stroke();

      // Corner Bumper Highlights
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 5;
      const drawBumper = (x1: number, y1: number, x2: number, y2: number) => {
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      };
      drawBumper(PITCH_LEFT, PITCH_TOP + CORNER_CUT, PITCH_LEFT + CORNER_CUT, PITCH_TOP);
      drawBumper(PITCH_RIGHT - CORNER_CUT, PITCH_TOP, PITCH_RIGHT, PITCH_TOP + CORNER_CUT);
      drawBumper(PITCH_LEFT, PITCH_BOTTOM - CORNER_CUT, PITCH_LEFT + CORNER_CUT, PITCH_BOTTOM);
      drawBumper(PITCH_RIGHT - CORNER_CUT, PITCH_BOTTOM, PITCH_RIGHT, PITCH_BOTTOM - CORNER_CUT);

      // Draw Goal Nets (Left & Right)
      const drawGoalNet = (isLeft: boolean, wave: number) => {
        const x0 = isLeft ? PITCH_LEFT : PITCH_RIGHT;
        const xBack = isLeft ? PITCH_LEFT - GOAL_DEPTH : PITCH_RIGHT + GOAL_DEPTH;
        const flex = Math.sin(now * 0.025) * wave * 8 * (isLeft ? -1 : 1);

        ctx.save();
        ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
        ctx.beginPath();
        ctx.moveTo(x0, GOAL_TOP);
        ctx.lineTo(xBack + flex, GOAL_TOP + 6);
        ctx.lineTo(xBack + flex, GOAL_BOTTOM - 6);
        ctx.lineTo(x0, GOAL_BOTTOM);
        ctx.closePath();
        ctx.fill();

        // Net mesh lines
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.28)';
        ctx.lineWidth = 1.2;
        for (let gy = GOAL_TOP + 14; gy < GOAL_BOTTOM; gy += 16) {
          ctx.beginPath();
          ctx.moveTo(x0, gy);
          ctx.lineTo(xBack + flex, gy);
          ctx.stroke();
        }
        for (let step = 1; step <= 3; step++) {
          const t = step / 4;
          const gx = x0 + (xBack + flex - x0) * t;
          ctx.beginPath();
          ctx.moveTo(gx, GOAL_TOP + 2);
          ctx.lineTo(gx, GOAL_BOTTOM - 2);
          ctx.stroke();
        }

        // Goal Frame
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(x0, GOAL_TOP);
        ctx.lineTo(xBack + flex, GOAL_TOP + 6);
        ctx.lineTo(xBack + flex, GOAL_BOTTOM - 6);
        ctx.lineTo(x0, GOAL_BOTTOM);
        ctx.stroke();

        // Posts
        const drawPost = (py: number) => {
          ctx.fillStyle = '#F8FAFC';
          ctx.beginPath();
          ctx.arc(x0, py, POST_RADIUS, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#0F172A';
          ctx.lineWidth = 2;
          ctx.stroke();
        };
        drawPost(GOAL_TOP);
        drawPost(GOAL_BOTTOM);
        ctx.restore();
      };

      drawGoalNet(true, fx.netWaveLeft);
      drawGoalNet(false, fx.netWaveRight);

      // Ball Speed Trail
      if (state.ballTrail.length > 1) {
        for (let i = 0; i < state.ballTrail.length; i++) {
          const pt = state.ballTrail[i];
          const alpha = ((i + 1) / state.ballTrail.length) * 0.34;
          const r = state.ball.radius * (0.4 + 0.55 * ((i + 1) / state.ballTrail.length));
          ctx.fillStyle = state.lastShotWasSuper
            ? `rgba(250, 204, 21, ${alpha})`
            : `rgba(255, 255, 255, ${alpha * 0.7})`;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Draw Active Aim Trajectory (Local or Remote)
      const activeAim = localAimRef.current || remoteAimRef.current?.aim || null;
      const isRemote = !localAimRef.current && !!remoteAimRef.current?.aim;
      if (activeAim && state.phase === 'aiming') {
        const disc = state.discs.find((d) => d.id === activeAim.discId);
        if (disc) {
          const pullDist = Math.hypot(activeAim.pullX, activeAim.pullY);
          const preview = predictAimTrajectory(
            state,
            activeAim.discId,
            activeAim.pullX,
            activeAim.pullY,
            activeAim.isSuper
          );

          ctx.save();
          // Pull-back elastic tether
          ctx.strokeStyle =
            pullDist < MIN_PULL_DISTANCE
              ? 'rgba(248, 113, 113, 0.75)'
              : activeAim.isSuper
                ? '#FACC15'
                : 'rgba(255, 255, 255, 0.85)';
          ctx.lineWidth = 3;
          ctx.setLineDash([6, 5]);
          ctx.beginPath();
          ctx.moveTo(disc.x, disc.y);
          ctx.lineTo(disc.x + activeAim.pullX, disc.y + activeAim.pullY);
          ctx.stroke();
          ctx.setLineDash([]);

          // Tension ring around disc
          const power = Math.min(1, pullDist / MAX_PULL_DISTANCE);
          ctx.beginPath();
          ctx.arc(disc.x, disc.y, disc.radius + 10 + power * 8, 0, Math.PI * 2);
          ctx.strokeStyle =
            pullDist < MIN_PULL_DISTANCE
              ? 'rgba(248, 113, 113, 0.6)'
              : activeAim.isSuper
                ? 'rgba(250, 204, 21, 0.85)'
                : isRemote
                  ? 'rgba(56, 189, 248, 0.65)'
                  : 'rgba(74, 222, 128, 0.8)';
          ctx.lineWidth = 3;
          ctx.stroke();

          if (preview) {
            // Launch arrow
            const grad = ctx.createLinearGradient(disc.x, disc.y, preview.discEndX, preview.discEndY);
            const arrowColor = activeAim.isSuper ? '250, 204, 21' : isRemote ? '56, 189, 248' : '255, 255, 255';
            grad.addColorStop(0, `rgba(${arrowColor}, 0.92)`);
            grad.addColorStop(1, `rgba(${arrowColor}, 0.25)`);

            ctx.strokeStyle = grad;
            ctx.lineWidth = activeAim.isSuper ? 7 : 5;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(disc.x, disc.y);
            ctx.lineTo(preview.discEndX, preview.discEndY);
            ctx.stroke();

            // Ghost disc contact position
            ctx.beginPath();
            ctx.arc(preview.discEndX, preview.discEndY, disc.radius, 0, Math.PI * 2);
            ctx.strokeStyle = `rgba(${arrowColor}, 0.45)`;
            ctx.lineWidth = 2;
            ctx.setLineDash([4, 4]);
            ctx.stroke();
            ctx.setLineDash([]);

            // Predicted ball deflection line!
            if (preview.ballHitPoint) {
              const bx = preview.ballHitPoint.x;
              const by = preview.ballHitPoint.y;
              const blen = 105 + preview.power * 115;
              const ex = bx + preview.ballDirX * blen;
              const ey = by + preview.ballDirY * blen;

              ctx.strokeStyle = activeAim.isSuper ? '#FACC15' : '#4ADE80';
              ctx.lineWidth = 3.5;
              ctx.setLineDash([8, 6]);
              ctx.beginPath();
              ctx.moveTo(bx, by);
              ctx.lineTo(ex, ey);
              ctx.stroke();
              ctx.setLineDash([]);

              // Arrowhead on ball trajectory
              const ang = Math.atan2(preview.ballDirY, preview.ballDirX);
              ctx.fillStyle = activeAim.isSuper ? '#FACC15' : '#4ADE80';
              ctx.beginPath();
              ctx.moveTo(ex, ey);
              ctx.lineTo(ex - 11 * Math.cos(ang - 0.45), ey - 11 * Math.sin(ang - 0.45));
              ctx.lineTo(ex - 11 * Math.cos(ang + 0.45), ey - 11 * Math.sin(ang + 0.45));
              ctx.closePath();
              ctx.fill();
            }
          }
          ctx.restore();
        }
      }

      // Draw Player Discs
      const pulse = 0.5 + 0.5 * Math.sin(now * 0.007);
      const controllable = callbacksRef.current.canControlSide;

      for (const disc of state.discs) {
        const team = disc.side === 'home' ? TEAMS[state.config.homeTeamId] : TEAMS[state.config.awayTeamId];
        const isActiveTurn = state.phase === 'aiming' && state.activeSide === disc.side;
        const isPlayableByMe =
          isActiveTurn && (controllable === 'both' || controllable === disc.side);

        ctx.save();
        // Ground shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
        ctx.beginPath();
        ctx.arc(disc.x + 2, disc.y + 4, disc.radius, 0, Math.PI * 2);
        ctx.fill();

        // Active turn halo
        if (isActiveTurn) {
          const isSuperReady =
            callbacksRef.current.superArmed &&
            isPlayableByMe &&
            state.superCharge[disc.side] >= 100;
          ctx.beginPath();
          ctx.arc(disc.x, disc.y, disc.radius + 5 + pulse * 3, 0, Math.PI * 2);
          ctx.strokeStyle = isSuperReady
            ? `rgba(250, 204, 21, ${0.55 + pulse * 0.45})`
            : isPlayableByMe
              ? `rgba(255, 255, 255, ${0.35 + pulse * 0.35})`
              : 'rgba(148, 163, 184, 0.35)';
          ctx.lineWidth = isSuperReady ? 3.5 : 2.2;
          ctx.stroke();
        }

        // Outer metallic rim
        ctx.beginPath();
        ctx.arc(disc.x, disc.y, disc.radius, 0, Math.PI * 2);
        ctx.fillStyle = '#0F172A';
        ctx.fill();

        // Primary team disc body
        ctx.beginPath();
        ctx.arc(disc.x, disc.y, disc.radius - 3, 0, Math.PI * 2);
        ctx.fillStyle = team.primary;
        ctx.fill();

        // Team crest motif & number (kept upright in portrait mode)
        ctx.save();
        ctx.translate(disc.x, disc.y);
        if (isPortrait) {
          ctx.rotate(!layoutRef.current.flipForAway ? Math.PI / 2 : -Math.PI / 2);
        }

        ctx.save();
        ctx.beginPath();
        ctx.arc(0, 0, disc.radius - 3, 0, Math.PI * 2);
        ctx.clip();

        if (team.crestPattern === 'eagle_v') {
          ctx.fillStyle = team.secondary;
          ctx.beginPath();
          ctx.moveTo(-18, -6);
          ctx.lineTo(0, 11);
          ctx.lineTo(18, -6);
          ctx.lineTo(13, -11);
          ctx.lineTo(0, 2);
          ctx.lineTo(-13, -11);
          ctx.closePath();
          ctx.fill();
        } else if (team.crestPattern === 'stripes' || team.crestPattern === 'rays') {
          ctx.fillStyle = team.secondary;
          ctx.fillRect(-14, -25, 6, 50);
          ctx.fillRect(-3, -25, 6, 50);
          ctx.fillRect(8, -25, 6, 50);
        } else {
          ctx.strokeStyle = team.secondary;
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(0, 0, disc.radius - 8, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();

        ctx.fillStyle = team.secondary;
        ctx.beginPath();
        ctx.arc(0, 0, 10.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = team.primary;
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.fillStyle = team.primary === team.secondary ? '#FFFFFF' : team.primary;
        if (team.id === 'chivas' || team.id === 'cruz_azul' || team.id === 'monterrey' || team.id === 'toluca') {
          ctx.fillStyle = '#0F172A';
        }
        ctx.font = '700 11px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(disc.number), 0, 0.5);
        ctx.restore();

        // Glossy rim highlight
        ctx.beginPath();
        ctx.arc(disc.x, disc.y, disc.radius - 2, -Math.PI * 0.85, -Math.PI * 0.15);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.38)';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.restore();
      }

      // Draw Soccer Ball
      const ball = state.ball;
      ctx.save();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
      ctx.beginPath();
      ctx.arc(ball.x + 2, ball.y + 4, ball.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.translate(ball.x, ball.y);
      ctx.rotate(ball.angle);

      const ballGrad = ctx.createRadialGradient(-4, -4, 2, 0, 0, ball.radius);
      ballGrad.addColorStop(0, '#FFFFFF');
      ballGrad.addColorStop(0.75, '#E2E8F0');
      ballGrad.addColorStop(1, '#94A3B8');
      ctx.fillStyle = ballGrad;
      ctx.beginPath();
      ctx.arc(0, 0, ball.radius, 0, Math.PI * 2);
      ctx.fill();

      // Classic soccer pentagons
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
        const px = Math.cos(a) * 5.2;
        const py = Math.sin(a) * 5.2;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();

      for (let i = 0; i < 5; i++) {
        const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
        const px = Math.cos(a) * (ball.radius - 1);
        const py = Math.sin(a) * (ball.radius - 1);
        ctx.beginPath();
        ctx.arc(px, py, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, ball.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Draw Pooled Particles
      for (const p of fx.particles) {
        if (!p.active) continue;
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Subtle Super Impact Flash
      if (fx.hitFlash > 0) {
        ctx.fillStyle = `rgba(250, 204, 21, ${fx.hitFlash * 1.1})`;
        ctx.fillRect(PITCH_LEFT, PITCH_TOP, pitchW, pitchH);
      }

      ctx.restore();
      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [matchStateRef, pendingEventsRef, remoteAimRef]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const state = matchStateRef.current;
    const { canControlSide: controllable, superArmed: isSuper, onAimChange: emitAim } = callbacksRef.current;
    if (state.phase !== 'aiming' || !controllable) return;
    if (controllable !== 'both' && state.activeSide !== controllable) return;

    const world = clientToWorld(e.clientX, e.clientY);
    if (!world) return;

    // Find closest disc of activeSide within generous touch radius
    let closestId: string | null = null;
    let closestDist = DISC_RADIUS * 1.85;
    for (const disc of state.discs) {
      if (disc.side !== state.activeSide) continue;
      const d = Math.hypot(world.x - disc.x, world.y - disc.y);
      if (d <= closestDist) {
        closestDist = d;
        closestId = disc.id;
      }
    }

    if (!closestId) return;

    e.currentTarget.setPointerCapture(e.pointerId);
    activePointerIdRef.current = e.pointerId;

    const disc = state.discs.find((d) => d.id === closestId)!;
    const dx = world.x - disc.x;
    const dy = world.y - disc.y;
    const aim: AimState = {
      discId: closestId,
      side: state.activeSide,
      pullX: dx,
      pullY: dy,
      power: Math.min(1, Math.hypot(dx, dy) / MAX_PULL_DISTANCE),
      isSuper: isSuper && state.superCharge[state.activeSide] >= 100,
    };
    localAimRef.current = aim;
    emitAim?.(aim);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (activePointerIdRef.current !== e.pointerId || !localAimRef.current) return;
    const world = clientToWorld(e.clientX, e.clientY);
    if (!world) return;

    const state = matchStateRef.current;
    const disc = state.discs.find((d) => d.id === localAimRef.current!.discId);
    if (!disc) return;

    let dx = world.x - disc.x;
    let dy = world.y - disc.y;
    const dist = Math.hypot(dx, dy);
    if (dist > MAX_PULL_DISTANCE) {
      dx = (dx / dist) * MAX_PULL_DISTANCE;
      dy = (dy / dist) * MAX_PULL_DISTANCE;
    }

    const updated: AimState = {
      ...localAimRef.current,
      pullX: dx,
      pullY: dy,
      power: Math.min(1, Math.hypot(dx, dy) / MAX_PULL_DISTANCE),
      isSuper: callbacksRef.current.superArmed && state.superCharge[state.activeSide] >= 100,
    };
    localAimRef.current = updated;
    callbacksRef.current.onAimChange?.(updated);
  };

  const finishAim = (e: React.PointerEvent<HTMLCanvasElement>, cancel = false) => {
    if (activePointerIdRef.current !== e.pointerId || !localAimRef.current) return;
    const aim = localAimRef.current;
    localAimRef.current = null;
    activePointerIdRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore if already released
    }
    callbacksRef.current.onAimChange?.(null);

    if (!cancel && Math.hypot(aim.pullX, aim.pullY) >= MIN_PULL_DISTANCE) {
      callbacksRef.current.onShoot(aim.discId, aim.pullX, aim.pullY, aim.isSuper);
    }
  };

  return (
    <div
      ref={containerRef}
      data-testid="pitch-stage"
      className="relative h-full w-full select-none overflow-hidden"
    >
      <canvas
        ref={canvasRef}
        data-testid="pitch-canvas"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={(e) => finishAim(e, false)}
        onPointerCancel={(e) => finishAim(e, true)}
        onContextMenu={(e) => e.preventDefault()}
        className="block h-full w-full touch-none cursor-grab active:cursor-grabbing"
      />
    </div>
  );
};
