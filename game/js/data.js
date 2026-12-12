// Brooklyn house infiltration, stealth vs agents, puzzles (keys, oil+sandpaper
// on rusty switch, cork in steam leak, valve trap), character switching,
// Dana's light-time slow-mo (10s/20s recharge, whirlwind kick), Nell's
// energy blast, Marco's armor strike, Arlo's telekinesis, points for
// stealth efficiency, game-over when caught.
const SG_DATA = {
  TILE: 16,
  // map: 52x32. '#'=wall '.'=floor/grass 'D'=door 'd'=locked door 'W'=window(small only)
  // 'B'=basement door 'E'=front exit 'T'=trash 'C'=cabinet 'K'=chair 's'=soda counter
  // 'S'=power switch 'V'=steam valve 'c'=couch
  MAP: [
    '....................................................',
    '....................................................',
    '..............################E#############........',
    '..............#........#...................#........',
    '..............#........#...................#........',
    '..............#.T......#...................#........',
    '..............#........D...................#........',
    '..............#......s.#...................#........',
    '..............#..k.....#...................#........',
    '..............#........#...................#........',
    '..............#........#...................#........',
    '..............#........#...................#........',
    '..............#........#...................#........',
    '..............#........#...................#........',
    '..............#........#...................#........',
    '..............#........#...................#........',
    '..............####d#########W#########B#####........',
    '..............#........#..........#........#........',
    '..............#.C......#..........#......S.#........',
    '..............#........#...K......#....c...#........',
    '..............#........#..........#........#........',
    '..............#........#..........#........#........',
    '..............#........#..........D........#........',
    '..............#........D..........#........#........',
    '..............#........#..........#........#........',
    '..............#........#..........#........#........',
    '..............#........#..........#.V......#........',
    '..............#........#..........#........#........',
    '..............#........#..........#........#........',
    '..............##############################........',
    '....................................................',
    '....................................................',
  ],
  CHARS: {
    arlo: { name: 'Arlo', color: '#4a90d9', small: false, desc: 'Telekinesis — interacts at double range' },
    dana:   { name: 'Dana',   color: '#e74c3c', small: true,  desc: 'Light-time slow-mo + whirlwind kick' },
    nell:  { name: 'Nell',  color: '#9b59b6', small: true,  desc: 'Energy blast — stuns agents' },
    marco:    { name: 'Marco',    color: '#27ae60', small: false, desc: 'Armor strike — damages any agent' },
  },
  CHAR_ORDER: ['arlo', 'dana', 'nell', 'marco'],
  // interactables: tx,ty tile coords (floor in front of object), prompt, use logic in sim
  OBJECTIVES: [
    'Search the trash heap for a bottle cork',
    'Find the workroom key',
    'Unlock the workroom and take oil + sandpaper',
    'Squeeze through the window — take the power key (Dana/Nell only)',
    'Spike the janitor\'s soda (approach unseen)',
    'Clean and oil the basement power switch, then cut power',
    'Plug the steam leak with the cork',
    'Open the basement door to lure Pruett',
    'Crank the steam valve — trap Pruett',
    'Escape through the front door',
  ],
  PLAYER: { speed: 95, crouchMul: 0.5, r: 7 },
  STEALTH: { agentRange: 115, agentFov: 1.25, detectRate: 0.55, janitorRange: 70, janitorFov: 1.0 },
};
if (typeof module !== 'undefined') module.exports = SG_DATA;
if (typeof window !== 'undefined') window.SG_DATA = SG_DATA;
