// Sundown Strikers — the match simulation, with no drawing and no browser in
// it: two teams of five, a ball with real momentum, goals, a 90-second clock,
// kickoffs and celebrations. step() advances one fixed step and returns what
// happened as bit flags, so the caller can react without the world knowing
// about screens or sound. Nothing here allocates after createWorld returns.
import { AI, BALL, FIELD, FORMATION_HOME, GOAL, MATCH_SECONDS, GOAL_CELEBRATION, KICKOFF_PAUSE, PITCH, PLAYER, STEP, TEAMS } from './config.js';

export const EVENT_GOAL = 1;
export const EVENT_OVER = 2;
export const EVENT_KICK = 4;
export const EVENT_POST = 8;

const CX = PITCH.x + PITCH.width / 2;
const CY = PITCH.y + PITCH.height / 2;

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function createWorld(random) {
  const players = [];
  for (const teamKey of ['home', 'away']) {
    const team = TEAMS[teamKey];
    for (const slot of FORMATION_HOME) {
      players.push({
        team: teamKey,
        role: slot.role,
        num: slot.num,
        fx: slot.x, // formation spot, 0..1 across the pitch (home attacks right)
        fy: slot.y,
        x: 0, y: 0, vx: 0, vy: 0,
        speed: slot.role === 'GK' ? PLAYER.gkSpeed : PLAYER.speed,
        controlled: false,
        targetX: 0, targetY: 0,
        kickCd: 0, // seconds until this player may kick again
      });
    }
  }

  const ball = { x: CX, y: CY, vx: 0, vy: 0, lastTouch: null };
  const state = {
    players, ball,
    scoreHome: 0, scoreAway: 0,
    clock: MATCH_SECONDS,
    phase: 'kickoff', // 'kickoff' | 'play' | 'goal' | 'over'
    phaseTimer: KICKOFF_PAUSE,
    kickoffTeam: 'home',
    lastGoal: null, // { team, num, text }
    elapsed: 0,
    shotsHome: 0, shotsAway: 0,
    controlled: null,
  };

  function formationSpot(p, attackRight) {
    const fx = attackRight ? p.fx : 1 - p.fx;
    const baseX = PITCH.x + fx * PITCH.width;
    const baseY = PITCH.y + p.fy * PITCH.height;
    // The whole shape leans toward the ball: attack pushes up, defence drops back.
    const lean = (ball.x - CX) / PITCH.width;
    const leanX = p.role === 'GK' ? lean * 20 : lean * 150;
    const leanY = (ball.y - CY) / PITCH.height * (p.role === 'GK' ? 10 : 60);
    return { x: clamp(baseX + leanX, PITCH.x + 20, PITCH.x + PITCH.width - 20), y: clamp(baseY + leanY, PITCH.y + 24, PITCH.y + PITCH.height - 24) };
  }

  function placeKickoff() {
    for (const p of players) {
      const spot = formationSpot(p, p.team === 'home');
      p.x = spot.x; p.y = spot.y; p.vx = 0; p.vy = 0;
    }
    // The kickoff striker stands just behind the ball.
    const fw = players.find((p) => p.team === state.kickoffTeam && p.role === 'FW');
    fw.x = CX + (state.kickoffTeam === 'home' ? -26 : 26);
    fw.y = CY;
    ball.x = CX; ball.y = CY; ball.vx = 0; ball.vy = 0; ball.lastTouch = state.kickoffTeam;
    state.phase = 'kickoff';
    state.phaseTimer = KICKOFF_PAUSE;
    pickControlled(true);
  }

  function reset() {
    state.scoreHome = 0;
    state.scoreAway = 0;
    state.clock = MATCH_SECONDS;
    state.elapsed = 0;
    state.shotsHome = 0;
    state.shotsAway = 0;
    state.lastGoal = null;
    state.kickoffTeam = 'home';
    placeKickoff();
  }

  function homePlayers() { return players.filter((p) => p.team === 'home'); }
  function outfield(p) { return p.role !== 'GK'; }

  function nearestToBall(list) {
    let best = null; let bestD = Infinity;
    for (const p of list) {
      const d = dist(p.x, p.y, ball.x, ball.y);
      if (d < bestD) { bestD = d; best = p; }
    }
    return { player: best, d: bestD };
  }

  /** The controlled player is the home outfield player nearest the ball. */
  function pickControlled(force = false) {
    const home = homePlayers().filter(outfield);
    const { player, d } = nearestToBall(home);
    if (!player) return;
    if (force || !state.controlled || state.controlled === player) {
      setControlled(player);
      return;
    }
    // Hysteresis: only switch when the other player is clearly closer.
    const curD = dist(state.controlled.x, state.controlled.y, ball.x, ball.y);
    if (d < curD - 30) setControlled(player);
  }

  function setControlled(p) {
    for (const q of players) q.controlled = false;
    p.controlled = true;
    state.controlled = p;
  }

  function cycleControlled() {
    const home = homePlayers().filter(outfield).sort((a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y));
    const idx = home.indexOf(state.controlled);
    setControlled(home[(idx + 1) % home.length]);
  }

  /** Kick the ball from `player` toward (tx, ty) at `speed`. Returns true if it connected. */
  function kick(player, tx, ty, speed) {
    if (player.kickCd > 0) return false;
    if (dist(player.x, player.y, ball.x, ball.y) > PLAYER.radius + BALL.radius + 26) return false;
    const dx = tx - ball.x; const dy = ty - ball.y;
    const len = Math.hypot(dx, dy) || 1;
    ball.vx = (dx / len) * speed;
    ball.vy = (dy / len) * speed;
    ball.lastTouch = player.team;
    player.kickCd = 0.4;
    // Only a full-power kick at goal counts as a shot.
    if (speed >= BALL.shootSpeed * 0.95) {
      if (player.team === 'home') state.shotsHome += 1; else state.shotsAway += 1;
    }
    return true;
  }

  function goalFor(team, scorerNum) {
    if (team === 'home') state.scoreHome += 1; else state.scoreAway += 1;
    const teamName = TEAMS[team].name;
    state.lastGoal = {
      team,
      num: scorerNum,
      text: `GOAL! ${teamName} #${scorerNum}`,
    };
    state.phase = 'goal';
    state.phaseTimer = GOAL_CELEBRATION;
    state.kickoffTeam = team === 'home' ? 'away' : 'home';
    ball.vx = 0; ball.vy = 0;
  }

  function movePlayer(p, dt, tx, ty, speedScale = 1) {
    const dx = tx - p.x; const dy = ty - p.y;
    const d = Math.hypot(dx, dy);
    const want = d > 4 ? speedScale * p.speed : 0;
    const wvx = d > 4 ? (dx / d) * want : 0;
    const wvy = d > 4 ? (dy / d) * want : 0;
    // Ease toward the wanted velocity: a fixed fraction per step, so players
    // accelerate and turn instead of teleporting.
    p.vx += (wvx - p.vx) * Math.min(1, (PLAYER.accel * dt) / 260);
    p.vy += (wvy - p.vy) * Math.min(1, (PLAYER.accel * dt) / 260);
    p.x = clamp(p.x + p.vx * dt, PITCH.x - 10, PITCH.x + PITCH.width + 10);
    p.y = clamp(p.y + p.vy * dt, PITCH.y - 10, PITCH.y + PITCH.height + 10);
    // Keep players out of the goal mouths themselves.
    if (p.x < PITCH.x && Math.abs(p.y - CY) < GOAL.halfHeight) p.x = PITCH.x;
    if (p.x > PITCH.x + PITCH.width && Math.abs(p.y - CY) < GOAL.halfHeight) p.x = PITCH.x + PITCH.width;
  }

  function aiTarget(p, myNearest, oppNearest) {
    const attackRight = p.team === 'home';
    const goalX = attackRight ? PITCH.x + PITCH.width : PITCH.x;
    const ballD = dist(p.x, p.y, ball.x, ball.y);
    if (p.role === 'GK') {
      const gx = attackRight ? PITCH.x + 26 : PITCH.x + PITCH.width - 26;
      // Track the ball across the mouth, and cut the angle: step out when the
      // ball is close and central, and jump to the ball's line when a shot is
      // already flying toward goal.
      let gy = clamp(ball.y, CY - GOAL.halfHeight + 6, CY + GOAL.halfHeight - 6);
      const incoming = (attackRight && ball.vx < -300) || (!attackRight && ball.vx > 300);
      if (incoming && ballD < 340) {
        const t = (gx - ball.x) / (ball.vx || 1);
        if (t > 0 && t < 0.6) gy = clamp(ball.y + ball.vy * t, CY - GOAL.halfHeight, CY + GOAL.halfHeight);
      }
      const rush = ballD < 150 && Math.abs(ball.y - CY) < 120 ? 34 : 0;
      return { x: gx + (attackRight ? rush : -rush), y: gy };
    }
    const amChaser = myNearest.player === p;
    const ballLoose = ball.lastTouch !== p.team || myNearest.d < 60;
    if (amChaser && (ballLoose || ballD < AI.chaseRadius)) {
      // Chase, aiming slightly ahead of the ball.
      return { x: ball.x + ball.vx * 0.12, y: ball.y + ball.vy * 0.12, chase: true };
    }
    // Support: formation spot, pushed toward the ball, and goal-side when defending.
    const spot = formationSpot(p, attackRight);
    if (ball.lastTouch !== p.team && oppNearest.player) {
      spot.x += (goalX - spot.x) * 0.08;
    }
    return spot;
  }

  function aiAct(p, dt) {
    if (p.role === 'GK') return;
    const goalX = p.team === 'home' ? PITCH.x + PITCH.width : PITCH.x;
    const ballD = dist(p.x, p.y, ball.x, ball.y);
    const towardGoal = p.team === 'home' ? ball.x > PITCH.x + PITCH.width * 0.55 : ball.x < PITCH.x + PITCH.width * 0.45;
    if (ballD < PLAYER.radius + BALL.radius + 14) {
      if (towardGoal && ballD < AI.shootRange && random() < 0.7) {
        // Shoot: aim at a corner of the opponent goal, with a little error.
        const aimY = CY + (random() - 0.5) * (GOAL.halfHeight * 1.6);
        kick(p, goalX, aimY, BALL.shootSpeed * (0.9 + random() * 0.2));
      } else {
        // Pass upfield to a teammate ahead of the ball.
        const mates = players.filter((q) => q.team === p.team && q !== p && q.role !== 'GK');
        const ahead = mates.filter((q) => (p.team === 'home' ? q.x > p.x + 30 : q.x < p.x - 30));
        const target = (ahead.length ? ahead : mates)[Math.floor(random() * (ahead.length ? ahead : mates).length)];
        if (target) kick(p, target.x, target.y, BALL.passSpeed);
      }
    }
  }

  function stepBall(dt) {
    let events = 0;
    const damp = Math.exp(-BALL.friction * dt);
    ball.vx *= damp;
    ball.vy *= damp;
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed > BALL.maxSpeed) {
      ball.vx = (ball.vx / speed) * BALL.maxSpeed;
      ball.vy = (ball.vy / speed) * BALL.maxSpeed;
    }
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;

    // Top and bottom walls.
    if (ball.y < PITCH.y + BALL.radius) {
      ball.y = PITCH.y + BALL.radius;
      ball.vy = Math.abs(ball.vy) * 0.55;
      events |= EVENT_POST;
    } else if (ball.y > PITCH.y + PITCH.height - BALL.radius) {
      ball.y = PITCH.y + PITCH.height - BALL.radius;
      ball.vy = -Math.abs(ball.vy) * 0.55;
      events |= EVENT_POST;
    }

    // Left and right: a goal when the ball crosses inside the mouth, a wall otherwise.
    if (ball.x < PITCH.x - GOAL.depth) {
      if (Math.abs(ball.y - CY) < GOAL.halfHeight - 4 && state.phase === 'play') {
        goalFor('away', nearestToBall(players.filter((p) => p.team === 'away')).player?.num ?? 9);
        return events | EVENT_GOAL;
      }
      ball.x = PITCH.x - GOAL.depth;
      ball.vx = Math.abs(ball.vx) * 0.4;
    } else if (ball.x < PITCH.x + BALL.radius) {
      if (Math.abs(ball.y - CY) < GOAL.halfHeight) {
        // Inside the mouth: let it travel into the net.
        if (ball.x < PITCH.x - 4 && state.phase === 'play') {
          goalFor('away', nearestToBall(players.filter((p) => p.team === 'away')).player?.num ?? 9);
          return events | EVENT_GOAL;
        }
      } else {
        ball.x = PITCH.x + BALL.radius;
        ball.vx = Math.abs(ball.vx) * 0.55;
        events |= EVENT_POST;
      }
    }
    if (ball.x > PITCH.x + PITCH.width + GOAL.depth) {
      if (Math.abs(ball.y - CY) < GOAL.halfHeight - 4 && state.phase === 'play') {
        goalFor('home', nearestToBall(players.filter((p) => p.team === 'home')).player?.num ?? 9);
        return events | EVENT_GOAL;
      }
      ball.x = PITCH.x + PITCH.width + GOAL.depth;
      ball.vx = -Math.abs(ball.vx) * 0.4;
    } else if (ball.x > PITCH.x + PITCH.width - BALL.radius) {
      if (Math.abs(ball.y - CY) < GOAL.halfHeight) {
        if (ball.x > PITCH.x + PITCH.width + 4 && state.phase === 'play') {
          goalFor('home', nearestToBall(players.filter((p) => p.team === 'home')).player?.num ?? 9);
          return events | EVENT_GOAL;
        }
      } else {
        ball.x = PITCH.x + PITCH.width - BALL.radius;
        ball.vx = -Math.abs(ball.vx) * 0.55;
        events |= EVENT_POST;
      }
    }

    // Players push the ball: dribbling, tackling and loose-ball scrambles.
    // A fast ball hitting a player bounces off (a save or a block); a slow
    // ball is nudged along, which is how dribbling works.
    for (const p of players) {
      const dx = ball.x - p.x; const dy = ball.y - p.y;
      const d = Math.hypot(dx, dy);
      const min = PLAYER.radius + BALL.radius;
      if (d < min && d > 0.01) {
        const nx = dx / d; const ny = dy / d;
        ball.x = p.x + nx * min;
        ball.y = p.y + ny * min;
        const rvx = ball.vx - p.vx; const rvy = ball.vy - p.vy;
        const vn = rvx * nx + rvy * ny; // negative when the ball runs into the player
        if (vn < -260) {
          // Reflect the incoming velocity, damped: the ball bounces away.
          const e = 0.55;
          ball.vx = ball.vx - (1 + e) * vn * nx;
          ball.vy = ball.vy - (1 + e) * vn * ny;
          ball.lastTouch = p.team;
          continue;
        }
        const push = Math.max(0, p.vx * nx + p.vy * ny);
        const bs = Math.hypot(ball.vx, ball.vy);
        const blend = 0.55;
        ball.vx = ball.vx * (1 - blend) + (p.vx * 1.05 + nx * push * 0.6) * blend;
        ball.vy = ball.vy * (1 - blend) + (p.vy * 1.05 + ny * push * 0.6) * blend;
        if (bs < BALL.minKickSpeed && push < 20) {
          ball.vx = nx * BALL.minKickSpeed * 0.4;
          ball.vy = ny * BALL.minKickSpeed * 0.4;
        }
        ball.lastTouch = p.team;
      }
    }
    return events;
  }

  /**
   * One fixed step. `ctrl` is the human input for this step:
   * { mx, my } movement (-1..1), `shoot` (Space: shoot at the opponent goal),
   * `aim` ({x, y} | null: mouse click — kick toward that point),
   * `switchPlayer` (cycle the controlled player).
   */
  function step(dt, ctrl) {
    let events = 0;
    state.elapsed += dt;

    if (state.phase === 'goal') {
      state.phaseTimer -= dt;
      if (state.phaseTimer <= 0) placeKickoff();
      return events;
    }
    if (state.phase === 'kickoff') {
      state.phaseTimer -= dt;
      if (state.phaseTimer <= 0) state.phase = 'play';
      return events;
    }
    if (state.phase === 'over') return events;

    // Play: the clock runs.
    state.clock -= dt;
    if (state.clock <= 0) {
      state.clock = 0;
      state.phase = 'over';
      return events | EVENT_OVER;
    }

    for (const p of players) if (p.kickCd > 0) p.kickCd = Math.max(0, p.kickCd - dt);

    if (ctrl?.switchPlayer) cycleControlled();

    const homeNearest = nearestToBall(homePlayers().filter((p) => !p.controlled));
    const awayNearest = nearestToBall(players.filter((p) => p.team === 'away'));

    // Controlled player: human input.
    const c = state.controlled;
    if (c) {
      const mx = ctrl?.mx ?? 0; const my = ctrl?.my ?? 0;
      const len = Math.hypot(mx, my) || 1;
      const nx = len > 1 ? mx / len : mx;
      const ny = len > 1 ? my / len : my;
      c.vx += (nx * c.speed - c.vx) * Math.min(1, (PLAYER.accel * dt) / 260);
      c.vy += (ny * c.speed - c.vy) * Math.min(1, (PLAYER.accel * dt) / 260);
      c.x = clamp(c.x + c.vx * dt, PITCH.x - 10, PITCH.x + PITCH.width + 10);
      c.y = clamp(c.y + c.vy * dt, PITCH.y - 10, PITCH.y + PITCH.height + 10);
      if (ctrl?.shoot) {
        const goalX = PITCH.x + PITCH.width;
        const aimY = CY + (random() - 0.5) * (GOAL.halfHeight * 1.2);
        if (kick(c, goalX, aimY, BALL.shootSpeed)) events |= EVENT_KICK;
      } else if (ctrl?.aim) {
        const d = dist(ball.x, ball.y, ctrl.aim.x, ctrl.aim.y);
        const speed = d > 320 ? BALL.shootSpeed : BALL.passSpeed;
        if (kick(c, ctrl.aim.x, ctrl.aim.y, speed)) events |= EVENT_KICK;
      }
    }

    // Everyone else: AI.
    for (const p of players) {
      if (p.controlled) continue;
      const myNearest = p.team === 'home' ? homeNearest : awayNearest;
      const oppNearest = p.team === 'home' ? awayNearest : homeNearest;
      const t = aiTarget(p, myNearest, oppNearest);
      movePlayer(p, dt, t.x, t.y, t.chase ? 1.04 : 0.92);
      aiAct(p, dt);
    }

    events |= stepBall(dt);
    if (state.phase === 'play') pickControlled();
    return events;
  }

  /** Test/debug helper: put the ball on the edge of a goal, rolling in. */
  function forceGoal(team) {
    const gx = team === 'home' ? PITCH.x + PITCH.width - 30 : PITCH.x + 30;
    ball.x = gx; ball.y = CY;
    ball.vx = team === 'home' ? 420 : -420; ball.vy = 0;
    ball.lastTouch = team;
    if (state.phase !== 'play') { state.phase = 'play'; state.clock = Math.max(state.clock, 30); }
  }

  reset();
  return { state, reset, step, kick, cycleControlled, pickControlled, forceGoal };
}
