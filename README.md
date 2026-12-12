# Brownstone Light Kids

![Concept art: Four kids with glowing powers creep through a raided Brooklyn brownstone as agents sweep in with torches.](docs/concept-art.svg)

Top-down stealth: sneak four gifted kids out of a raided brownstone with keys, oil and a steam trap.

> Inspired by an older game. It is not affiliated with or endorsed by that game's creators or rights holders.

**Play it:** https://brownstone-light-kids.vercel.app

## Features

  - **Brownstone Light Kids** — telepathy/telekinesis: interacts at 2.2× normal range, telekinetic shove.
  - **Dana Hale** — super speed: hold **L** for light-time slow-mo (10-second burst, 20-second recharge); whirlwind kick stuns everything nearby and costs a third of the charge.
  - **Nell Hale** — energy blasts, extreme jumping, martial arts: **Space** fires a stunning blast; **J** kick.
  - **Marco Reyes** — armor-cutting and tinkering/lockpicking: **J** armor strike, heavier stun that works on Agent Pruett.
- **Stealth detection** — every guard has a vision cone and a detection meter. Getting spotted means the Feds grab you: game over, retry.
- **Environmental storytelling** — the house goes dark when you cut the power; guards still see you in the dark, so you move carefully with only a small personal light.

## How to Play / Controls

| Input | Action |
|---|---|
| WASD / Arrows | Move |
| Ctrl or C | Sneak (reduces detection) |
| E | Interact / use |
| 1–4 or Q | Switch character |
| J | Character kick (varies by kid) |
| L | Dana's light-time slow-mo |
| Space | Sicily's energy blast |

Yellow vision cones mark guard sightlines — crouch behind cover and walls block sight. Only Dana and Sicily fit through the narrow window into the junk room. Arlo interacts at double range via telekinesis. The power switch needs oil and sandpaper first; the house goes dark afterwards. For the trap: cork the leak, cut the power, open the basement door to lure Pruett, wait for him to reach the door, then crank the valve — do not linger in his sight.

## Getting Started / Run

No build step. Serve the `game/` folder:

```bash
cd game && python3 -m http.server 8000
# then visit http://localhost:8000
```

Or simply open `game/index.html` directly in any modern browser — the game uses only vanilla HTML5 canvas and JavaScript with no external dependencies.

## Verification

```bash
node game/tests/smoke.js
```

The smoke test runs a full scripted playthrough — map connectivity, stealth detection through walls and around corners, all four character powers, the complete 10-objective puzzle chain including the Pruett steam trap, both endings, and score award. 45 checks, all passing.

## Game Content

### Characters
Each is required by a different part of the puzzle chain; switching is instant via number keys.

### Guards
Two hall agents, a janitor (vulnerable only when his back is turned — spike his soda), and Agent Pruett (powerful, vision-blocked while lured, killed only by the steam trap). Each has patrol routes, vision cones, and detection meters.

## Project Structure

```
brownstone-light-kids/
├── game/                  # The playable game — open index.html
│   ├── index.html
│   ├── js/
│   │   ├── data.js        # Map, characters, powers, objectives
│   │   ├── sim.js         # Pure-JS simulation (stealth, AI, puzzles)
│   │   ├── render.js      # Canvas renderer
│   │   └── game.js        # Input shell
│   └── tests/smoke.js     # Node smoke test (45 checks)
├── wiki/                  # Wiki pages about the source project
├── docs/                  # Build plan, known issues, playtest notes
├── README.md
├── DESCRIPTION.txt
├── TOPICS.txt
├── TITLE.txt
├── LICENSE
└── BUILD_COMMANDS.txt
```

## Roadmap / Known Issues

- Acts 2–4 (alien mothership, Moretti, Void realm), character-switching story beats, and the points shop are not implemented.

## Credits

- Code, art and text in this repository: the project author, with AI assistance.

## License

MIT, see [LICENSE](LICENSE). It covers this project's own code, art and text.
