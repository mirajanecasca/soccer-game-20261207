# Sundown Strikers

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/mirajanecasca/soccer-game-20261207/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/mirajanecasca/soccer-game-20261207/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

A complete, original 5v5 arcade soccer game, built for the make.fun
best-soccer-game bounty. No build step, no network requests: `game/` is
plain static files and `game/index.html` opens in desktop Chrome and plays.

## The game

A 90-second sunset derby on a striped pitch: Merapi FC (sunset orange)
against Samudra FC (ocean blue). You control the gold-ringed player — the
nearest Merapi outfielder to the ball — while your teammates and the
opposition play their own game around you.

- **Real soccer rules, arcade pace** — dribbling with momentum, passing,
  shooting, tackling, goalkeeper dives, goal celebrations, kickoffs after
  every goal, and a full-time whistle with a win / draw / defeat screen.
- **Played with keyboard and mouse** — WASD or arrow keys to move, SPACE to
  shoot at goal, click anywhere on the pitch to pass or shoot there, TAB or
  Q to switch player, P to pause, R to restart, M to mute.
- **A living match** — teammates spread into formation and support the ball
  carrier, defenders track back goal-side, goalkeepers hold their line and
  rush out when the ball comes close, and the scoreboard clock counts the
  90 seconds down to full time.
- **Its own art and sound** — every sprite is drawn in code on a canvas
  (no image files, nothing copied from any other game) and every sound —
  kick thump, post clang, whistle, goal cheer — is synthesized with WebAudio.
- **Deterministic** — the same seed always gives the same match, so the
  screenshots are repeatable: `?seed=N`, and `?shot=start|play|goal|end`
  stages each screenshot scene.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080. Or serve `game/` with any static server.
`?shot=start|play|goal|end&seed=1` stages one of the four screenshot
scenes deterministically.

## License

0BSD — see `LICENSE`.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
