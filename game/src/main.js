// Sundown Strikers — boot and the one loop: input is read every frame, the
// world advances in fixed 1/60 s steps (several in a slow frame, none in a
// fast one), and the renderer paints what is there. The match moves between
// four screens: title, play, paused and full time.
//
// ?seed=N fixes the match. ?shot=start|play|goal|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, MATCH_SECONDS, STEP } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import { createWorld, EVENT_GOAL, EVENT_KICK, EVENT_OVER, EVENT_POST } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, ACTION_START, ACTION_SWITCH, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    const raw = window.localStorage.getItem(BEST_KEY);
    if (!raw) return '';
    const b = JSON.parse(raw);
    return `Won ${b.gf}–${b.ga} (goal difference +${b.gd})`;
  } catch {
    return '';
  }
}

function saveBestIfBetter() {
  const gd = world.state.scoreHome - world.state.scoreAway;
  const gf = world.state.scoreHome;
  try {
    const raw = window.localStorage.getItem(BEST_KEY);
    const prev = raw ? JSON.parse(raw) : null;
    if (!prev || gd > prev.gd || (gd === prev.gd && gf > prev.gf)) {
      window.localStorage.setItem(BEST_KEY, JSON.stringify({ gd, gf, ga: world.state.scoreAway }));
    }
  } catch {
    // Storage can be off (private windows): the best result then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let shootLatch = false;

  // Screen readers (and anyone watching the page's text) hear the screen changes and each goal.
  function announce(message) {
    status.textContent = message;
  }

  function startMatch() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    shootLatch = true; // a held Space that started the match must not become a kickoff shot
    audio.unlock();
    audio.whistle();
    announce(`Kick off. Merapi versus Samudra, ${MATCH_SECONDS} seconds.`);
  }

  function endMatch() {
    screen = SCREEN_OVER;
    saveBestIfBetter();
    best = readBest();
    audio.whistle(true);
    const s = world.state;
    announce(`Full time. Merapi ${s.scoreHome}, Samudra ${s.scoreAway}.`);
  }

  function handleActions(actions) {
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Muted.' : 'Sound on.');
    }
    // Space is the shoot key, and on the title / full-time screens one fresh
    // press of it is also the way to kick off — the screens say so. It must
    // be the one-shot press (ACTION_START), not the held state: holding Space
    // when the whistle blows must not restart the match by itself.
    if ((screen === SCREEN_TITLE || screen === SCREEN_OVER) && (actions & (ACTION_START | ACTION_CONFIRM))) {
      startMatch();
      return;
    }
    if (actions & ACTION_RESTART && (screen === SCREEN_PLAY || screen === SCREEN_PAUSED || screen === SCREEN_OVER)) {
      startMatch();
      return;
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startMatch();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      input.takeAim(); // the resume click must not become a kick
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function step(actions, firstStep) {
    if (screen === SCREEN_TITLE) return;
    const dir = input.direction();
    const aim = input.takeAim();
    const ctrl = {
      mx: dir.mx, my: dir.my,
      shoot: input.isShooting() && !shootLatch,
      aim: aim ?? null,
      switchPlayer: Boolean(actions & ACTION_SWITCH) && firstStep,
    };
    if (ctrl.shoot) shootLatch = true;
    if (!input.isShooting()) shootLatch = false;
    const events = world.step(STEP, ctrl);
    if (events & EVENT_KICK) audio.kick();
    if (events & EVENT_POST) audio.bounce();
    if (events & EVENT_GOAL) {
      audio.goal();
      audio.whistle();
      announce(`${world.state.lastGoal.text}. ${world.state.scoreHome}–${world.state.scoreAway}.`);
    }
    if (events & EVENT_OVER) endMatch();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = input.takeActions();
    handleActions(actions);
    if (screen === SCREEN_PLAY) {
      let firstStep = true;
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step(actions, firstStep);
        firstStep = false;
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best);
  }

  // Leaving the tab pauses a running match rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  // Test/debug handle (also how the screenshots are staged): the live state,
  // the screens, and a few deterministic helpers for a headless playthrough.
  window.__game = {
    get screen() { return screen; },
    get state() { return world.state; },
    world,
    start: startMatch,
    restart: startMatch,
    forceGoal: (team) => world.forceGoal(team ?? 'home'),
    score: () => ({ home: world.state.scoreHome, away: world.state.scoreAway, clock: world.state.clock, phase: world.state.phase }),
  };

  announce('Sundown Strikers. Press Space or click to kick off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
