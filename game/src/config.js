// Sundown Strikers — every tuning number and colour in one place.
// The pitch is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720 };

/** The pitch rectangle and the two goal mouths (goals sit on the left/right edges). */
export const PITCH = { x: 70, y: 70, width: 1140, height: 580 };
export const GOAL = { halfHeight: 62, depth: 30 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A match lasts 90 seconds of play. */
export const MATCH_SECONDS = 90;

/** Seconds the goal celebration holds play after a goal, and the kickoff pause. */
export const GOAL_CELEBRATION = 2.2;
export const KICKOFF_PAUSE = 0.9;

export const PLAYER = {
  radius: 15,
  speed: 265,
  accel: 1500,
  gkSpeed: 265,
};

export const BALL = {
  radius: 9,
  friction: 0.35, // per-second exponential damping of ball velocity
  maxSpeed: 980,
  dribbleSpeed: 330, // a dribbled ball never outruns its carrier by more than this
  shootSpeed: 760,
  passSpeed: 520,
  minKickSpeed: 180,
};

export const AI = {
  chaseRadius: 420, // an outfield player only chases the ball inside this range
  supportSpread: 90, // how far teammates spread from their formation spot
  shootRange: 320, // shoot when this close to the opponent goal
  tackleRange: 34, // close enough to steal the ball
};

export const TEAMS = {
  home: {
    key: 'home',
    name: 'Merapi FC',
    short: 'MER',
    shirt: '#e8590c',
    trim: '#fff3e0',
    shorts: '#7f1d1d',
  },
  away: {
    key: 'away',
    name: 'Samudra FC',
    short: 'SAM',
    shirt: '#1971c2',
    trim: '#e7f5ff',
    shorts: '#0b2a4a',
  },
};

/** Home formation (attacking right): GK, two defenders, one midfielder, one striker. */
export const FORMATION_HOME = [
  { role: 'GK', x: 0.06, y: 0.5, num: 1 },
  { role: 'DF', x: 0.22, y: 0.28, num: 2 },
  { role: 'DF', x: 0.22, y: 0.72, num: 3 },
  { role: 'MF', x: 0.42, y: 0.5, num: 8 },
  { role: 'FW', x: 0.58, y: 0.5, num: 9 },
];

export const PALETTE = {
  page: '#0b1f14',
  grassA: '#2f9e44',
  grassB: '#2b8a3e',
  line: 'rgba(255,255,255,0.92)',
  lineSoft: 'rgba(255,255,255,0.35)',
  net: 'rgba(255,255,255,0.55)',
  post: '#f8f9fa',
  ball: '#f8f9fa',
  ballMark: '#212529',
  panel: 'rgba(6, 24, 14, 0.82)',
  panelEdge: 'rgba(255,255,255,0.18)',
  text: '#f1f3f5',
  muted: '#b2f2bb',
  gold: '#ffd43b',
  banner: '#ffd43b',
  bannerText: '#212529',
  shadow: 'rgba(0,0,0,0.28)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result (best goal difference, then goals) is kept between visits (this browser only). */
export const BEST_KEY = 'sundown-strikers.best';
