// The renderer: a top-down pitch with striped grass, marked lines, two goals
// with nets, two teams in their own shirts, a ball, and a scoreboard with a
// clock. Everything is drawn in code on one canvas; there are no image files.
import { FIELD, GOAL, PITCH, PALETTE, FONT, TEAMS } from './config.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_OVER = 3;

const CX = PITCH.x + PITCH.width / 2;
const CY = PITCH.y + PITCH.height / 2;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function fmtClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const W = FIELD.width; const H = FIELD.height;
  canvas.width = W; canvas.height = H;

  function fit() {
    const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
    canvas.style.width = `${Math.floor(W * scale)}px`;
    canvas.style.height = `${Math.floor(H * scale)}px`;
  }
  window.addEventListener('resize', fit);
  fit();

  function drawPitch() {
    // Grass stripes.
    const stripes = 10;
    for (let i = 0; i < stripes; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
      ctx.fillRect(PITCH.x + (i * PITCH.width) / stripes, PITCH.y, PITCH.width / stripes + 1, PITCH.height);
    }
    ctx.strokeStyle = PALETTE.line;
    ctx.lineWidth = 3;
    ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
    // Halfway line and centre circle + spot.
    ctx.beginPath();
    ctx.moveTo(CX, PITCH.y);
    ctx.lineTo(CX, PITCH.y + PITCH.height);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(CX, CY, 78, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.line;
    ctx.beginPath();
    ctx.arc(CX, CY, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes and six-yard boxes, both ends.
    for (const side of [0, 1]) {
      const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.width;
      const dir = side === 0 ? 1 : -1;
      ctx.strokeRect(Math.min(x0, x0 + dir * 150), CY - 170, 150, 340);
      ctx.strokeRect(Math.min(x0, x0 + dir * 62), CY - 105, 62, 210);
      // Penalty spot and arc.
      ctx.beginPath();
      ctx.arc(x0 + dir * 108, CY, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x0 + dir * 108, CY, 78, side === 0 ? -Math.PI / 3 : Math.PI * 2 / 3, side === 0 ? Math.PI / 3 : Math.PI * 4 / 3);
      ctx.stroke();
      // Corner arcs.
      for (const cy of [PITCH.y, PITCH.y + PITCH.height]) {
        ctx.beginPath();
        ctx.arc(x0, cy, 14, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    // Goals: a frame, a net, and posts.
    for (const side of [0, 1]) {
      const outer = side === 0 ? PITCH.x - GOAL.depth : PITCH.x + PITCH.width;
      const gx = side === 0 ? PITCH.x - GOAL.depth : PITCH.x + PITCH.width;
      ctx.fillStyle = 'rgba(255,255,255,0.10)';
      ctx.fillRect(gx, CY - GOAL.halfHeight, GOAL.depth, GOAL.halfHeight * 2);
      ctx.strokeStyle = PALETTE.net;
      ctx.lineWidth = 1;
      for (let y = CY - GOAL.halfHeight; y <= CY + GOAL.halfHeight; y += 12) {
        ctx.beginPath(); ctx.moveTo(gx, y); ctx.lineTo(gx + GOAL.depth, y); ctx.stroke();
      }
      for (let x = gx; x <= gx + GOAL.depth; x += 12) {
        ctx.beginPath(); ctx.moveTo(x, CY - GOAL.halfHeight); ctx.lineTo(x, CY + GOAL.halfHeight); ctx.stroke();
      }
      ctx.fillStyle = PALETTE.post;
      ctx.fillRect(PITCH.x + (side === 0 ? -4 : 0), CY - GOAL.halfHeight - 4, 4, 8);
      ctx.fillRect(PITCH.x + (side === 0 ? -4 : 0), CY + GOAL.halfHeight - 4, 4, 8);
      void outer;
    }
  }

  function drawBall(ball) {
    ctx.save();
    ctx.shadowColor = PALETTE.shadow;
    ctx.shadowBlur = 6;
    ctx.shadowOffsetY = 3;
    ctx.fillStyle = PALETTE.ball;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = PALETTE.ballMark;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.ballMark;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, 6, 0.4, 1.4);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, 6, Math.PI + 0.4, Math.PI + 1.4);
    ctx.stroke();
  }

  function drawPlayer(p) {
    const team = TEAMS[p.team];
    // Shadow.
    ctx.fillStyle = PALETTE.shadow;
    ctx.beginPath();
    ctx.ellipse(p.x + 2, p.y + 5, 15, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    // Controlled-player ring.
    if (p.controlled) {
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 21, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = PALETTE.gold;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 30);
      ctx.lineTo(p.x - 6, p.y - 20);
      ctx.lineTo(p.x + 6, p.y - 20);
      ctx.closePath();
      ctx.fill();
    }
    // Shirt.
    ctx.fillStyle = team.shirt;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // Number.
    ctx.fillStyle = team.trim;
    ctx.font = 'bold 13px ' + FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.num), p.x, p.y + 0.5);
    // Role tag for the goalkeeper.
    if (p.role === 'GK') {
      ctx.fillStyle = '#ffd43b';
      ctx.font = 'bold 9px ' + FONT;
      ctx.fillText('GK', p.x, p.y - 22);
    }
  }

  function drawHud(state, screen) {
    // Top scoreboard bar.
    const bw = 460; const bh = 52;
    const bx = (W - bw) / 2; const by = 10;
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, bx, by, bw, bh, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 24px ' + FONT;
    ctx.textAlign = 'center';
    const score = `${TEAMS.home.short}  ${state.scoreHome}  –  ${state.scoreAway}  ${TEAMS.away.short}`;
    ctx.fillText(score, W / 2, by + 20);
    ctx.font = 'bold 15px ' + FONT;
    ctx.fillStyle = PALETTE.gold;
    ctx.fillText(`⏱ ${fmtClock(state.clock)}`, W / 2, by + 42);
    // Corner labels: team names and controls hint.
    ctx.textAlign = 'left';
    ctx.font = 'bold 14px ' + FONT;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('SUNDOWN STRIKERS', 14, 26);
    ctx.textAlign = 'right';
    ctx.font = '13px ' + FONT;
    ctx.fillText(screen === SCREEN_PLAY ? 'WASD / arrows move · SPACE shoot · click pass · P pause · M mute' : '', W - 14, 26);
  }

  function drawGoalBanner(state) {
    if (state.phase !== 'goal' || !state.lastGoal) return;
    const text = state.lastGoal.text;
    ctx.font = 'bold 54px ' + FONT;
    const w = ctx.measureText(text).width + 64;
    const x = (W - w) / 2; const y = H / 2 - 52;
    ctx.fillStyle = PALETTE.banner;
    roundRect(ctx, x, y, w, 84, 14);
    ctx.fill();
    ctx.fillStyle = PALETTE.bannerText;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, W / 2, y + 44);
    // The scoreline under the banner sits on open pitch: give it its own dark pill.
    ctx.font = 'bold 22px ' + FONT;
    const sub = `${TEAMS.home.short} ${state.scoreHome} – ${state.scoreAway} ${TEAMS.away.short}`;
    const sw = ctx.measureText(sub).width + 36;
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, (W - sw) / 2, y + 96, sw, 40, 10);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(sub, W / 2, y + 117);
  }

  function overlayPanel(title, lines, accent) {
    ctx.fillStyle = 'rgba(4, 18, 10, 0.72)';
    ctx.fillRect(0, 0, W, H);
    const w = 640; const h = 330;
    const x = (W - w) / 2; const y = (H - h) / 2;
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, x, y, w, h, 16);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = accent || PALETTE.gold;
    ctx.font = 'bold 52px ' + FONT;
    ctx.fillText(title, W / 2, y + 62);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '19px ' + FONT;
    lines.forEach((line, i) => ctx.fillText(line, W / 2, y + 128 + i * 32));
  }

  function draw(state, screen, best) {
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = PALETTE.page;
    ctx.fillRect(0, 0, W, H);
    drawPitch();
    // Ball under players, then players sorted so the controlled one draws last.
    const ordered = [...state.players].sort((a, b) => (a.controlled ? 1 : 0) - (b.controlled ? 1 : 0));
    drawBall(state.ball);
    for (const p of ordered) drawPlayer(p);
    drawHud(state, screen);
    drawGoalBanner(state);

    if (screen === SCREEN_TITLE) {
      overlayPanel('SUNDOWN STRIKERS', [
        `${TEAMS.home.name}  vs  ${TEAMS.away.name}  —  a 90-second sunset derby`,
        'You are the gold-ringed player. Chase the ball, dribble, pass and shoot.',
        'Move: WASD or arrow keys   ·   Shoot: SPACE   ·   Pass / shoot: click the pitch',
        'Switch player: TAB or Q   ·   Pause: P   ·   Restart: R   ·   Mute: M',
        'Press SPACE or click to kick off',
      ]);
      if (best) {
        ctx.fillStyle = PALETTE.muted;
        ctx.font = '15px ' + FONT;
        ctx.fillText(`Best result so far: ${best}`, W / 2, H / 2 + 132);
      }
    } else if (screen === SCREEN_PAUSED) {
      overlayPanel('PAUSED', [
        'Take a breath. The sunset can wait.',
        'Press P or click to resume  ·  R restarts the match',
      ]);
    } else if (screen === SCREEN_OVER) {
      const won = state.scoreHome > state.scoreAway;
      const drawn = state.scoreHome === state.scoreAway;
      const title = won ? 'YOU WIN!' : drawn ? 'DRAW' : 'FULL TIME — DEFEAT';
      const accent = won ? PALETTE.gold : drawn ? PALETTE.text : '#ffa8a8';
      overlayPanel(title, [
        `Final score:  ${TEAMS.home.name} ${state.scoreHome} – ${state.scoreAway} ${TEAMS.away.name}`,
        `Shots: ${state.shotsHome} – ${state.shotsAway}`,
        best ? `Best result so far: ${best}` : 'Your first derby is in the books.',
        'Press R or click to play again',
      ], accent);
    }
  }

  return { draw, SCREEN_TITLE, SCREEN_PLAY, SCREEN_PAUSED, SCREEN_OVER };
}
