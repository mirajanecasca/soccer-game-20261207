// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered
// by a simple autopilot (chase the ball, shoot when close and upfield, pass
// when deep), so the frame is what a short match really looks like and the
// same seed always gives the same frame.
import { FIELD, PITCH, STEP } from './config.js';
import { createWorld } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 22;
const END_LIMIT_SECONDS = 400;
/** The autopilot only decides a kick (shoot or pass) this often: a human
 * cannot mash a meaningful kick every frame, and neither should it. */
const KICK_INTERVAL = 1.5;
let kickTimer = 0;

function autopilot(world) {
  const s = world.state;
  const c = s.controlled;
  const ball = s.ball;
  kickTimer = Math.max(0, kickTimer - STEP);
  if (!c) return { mx: 0, my: 0 };
  const dx = ball.x - c.x; const dy = ball.y - c.y;
  const d = Math.hypot(dx, dy) || 1;
  const ctrl = { mx: dx / d, my: dy / d };
  if (d < 46 && kickTimer <= 0) {
    // Only shoot from close range; deeper, pass to the furthest-upfield
    // teammate instead. This keeps the staged match's shot count
    // human-plausible and its passing real.
    const goalX = PITCH.x + PITCH.width;
    const goalDist = Math.hypot(goalX - ball.x, PITCH.y + PITCH.height / 2 - ball.y);
    if (goalDist < 260) ctrl.shoot = true;
    else {
      const mates = s.players.filter((p) => p.team === 'home' && p !== c && p.role !== 'GK');
      const upfield = mates.reduce((a, b) => (b.x > a.x ? b : a), mates[0]);
      ctrl.aim = { x: upfield.x, y: upfield.y };
    }
    kickTimer = KICK_INTERVAL;
  }
  return ctrl;
}

function simulate(world, seconds) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const events = world.step(STEP, autopilot(world));
    if (world.state.phase === 'over') break;
    void events;
  }
}

/**
 * Set `world` to the named scene (start, play, goal or end; any other name is
 * start) and return the screen to draw over it and the best result to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'goal' && name !== 'end') {
    simulate(world, START_SECONDS);
    if (world.state.phase === 'goal') world.state.phase = 'play';
    world.state.clock = 90;
    return { screen: SCREEN_TITLE, best: '' };
  }
  if (name === 'play') {
    simulate(world, PLAY_SECONDS);
    if (world.state.phase === 'goal') world.state.phase = 'play';
    return { screen: SCREEN_PLAY, best: '' };
  }
  if (name === 'goal') {
    simulate(world, 6);
    world.forceGoal('home');
    for (let i = 0; i < 120; i += 1) {
      world.step(STEP, autopilot(world));
      if (world.state.phase === 'goal') break;
    }
    return { screen: SCREEN_PLAY, best: '' };
  }
  // end: play the whole match out.
  simulate(world, END_LIMIT_SECONDS);
  return { screen: SCREEN_OVER, best: '' };
}

export { FIELD };
