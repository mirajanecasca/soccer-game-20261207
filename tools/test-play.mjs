// Headless playthrough test for Sundown Strikers (runs inside the page via drive.mjs).
// Start with Space, steer with held arrow keys, force a goal through the debug
// handle, watch the clock run down by fast-forwarding the match clock, then
// restart with R and confirm a fresh match.
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const key = (code, type = 'keydown') => window.dispatchEvent(new KeyboardEvent(type, { code, bubbles: true, cancelable: true }));
  const log = [];
  const snap = (label) => {
    const s = __game.score();
    log.push({ step: label, screen: __game.screen, score: `${s.home}-${s.away}`, clock: +s.clock.toFixed(1), phase: s.phase, ball: [+__game.state.ball.x.toFixed(0), +__game.state.ball.y.toFixed(0)], ctrl: __game.state.controlled ? `#${__game.state.controlled.num}@${__game.state.controlled.x.toFixed(0)},${__game.state.controlled.y.toFixed(0)}` : null });
  };
  snap('title');
  key('Space'); await sleep(300); key('Space', 'keyup'); await sleep(900); snap('after-kickoff');
  // Hold ArrowRight + ArrowUp for 1.5s: the controlled player must move.
  key('ArrowRight'); key('ArrowUp'); await sleep(1500);
  snap('moving');
  key('ArrowRight', 'keyup'); key('ArrowUp', 'keyup');
  // Click the pitch: a kick toward the click point.
  const c = document.getElementById('game');
  const r = c.getBoundingClientRect();
  c.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: r.left + r.width * 0.8, clientY: r.top + r.height * 0.5, pointerId: 1, isPrimary: true }));
  await sleep(600); snap('after-click-kick');
  // A goal through the real physics: put the ball on the goal line rolling in.
  __game.forceGoal('home'); await sleep(1200); snap('goal');
  await sleep(2500); snap('after-celebration');
  // Fast-forward: shrink the clock to 1s and let it run out.
  __game.state.clock = 1.0;
  await sleep(1800); snap('full-time');
  // Restart with R and confirm a fresh match.
  key('KeyR'); await sleep(900); snap('restarted');
  // Pause with P, resume with P.
  key('KeyP'); await sleep(400); snap('paused');
  key('KeyP'); await sleep(400); snap('resumed');
  return log;
})()
