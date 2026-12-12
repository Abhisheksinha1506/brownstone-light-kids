const fs = require('fs'), path = require('path'), vm = require('vm');
const ctx = { console, Math, window: {} };
vm.createContext(ctx);
for (const f of ['data.js', 'sim.js']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8'), ctx);
}
const SIM = ctx.window.SG_SIM, D = SIM.D;
let pass = 0, fail = 0;
const ok = (c, n) => { if (c) { pass++; console.log('  ok', n); } else { fail++; console.log('  FAIL', n); } };
const step = (s, sec, input) => { for (let t = 0; t < sec; t += 1 / 60) SIM.update(s, 1 / 60, input || {}); };
const tp = (s, tx, ty) => { s.px = tx * 16 + 8; s.py = ty * 16 + 8; };
const use = (s, id) => { // teleport in front of interactable then interact
  const it = SIM.IT.find(i => i.id === id);
  if (it) tp(s, it.tx, it.ty + 1);
  return SIM.interact(s);
};

// --- data ---
ok(D.MAP.length === 32 && D.MAP.every(r => r.length === 52), 'map is 52x32');
ok(Object.keys(D.CHARS).length === 4, '4 playable characters');
ok(D.OBJECTIVES.length === 10, '10 objectives');
ok(D.CHARS.dana.small && D.CHARS.nell.small && !D.CHARS.arlo.small, 'window chars: Dana+Nell only');

// --- fresh game ---
const s = SIM.newGame();
ok(s.scene === 'title', 'title scene');
SIM.startLevel(s);
ok(s.scene === 'play' && s.guards.length === 4, 'level starts, 4 guards');
ok(SIM.objectiveIdx(s) === 0, 'objective 0: find cork');

// movement + collision
const x0 = s.px;
step(s, 1, { right: true });
ok(s.px > x0, 'player moves');
tp(s, 23, 6); // at kitchen-hall door 'D'
step(s, 0.3, { right: true });
ok(Math.floor(s.px / 16) >= 24, 'auto-opens D door and passes');

// locked workroom door blocks
tp(s, 18, 15);
step(s, 0.3, { down: true });
ok(Math.floor(s.py / 16) === 15, 'locked workroom door blocks');

// trash -> cork
use(s, 'trash');
ok(s.inv.cork === true, 'found cork');
use(s, 'wk');
ok(s.inv.workroom_key === true, 'found workroom key');
ok(SIM.objectiveIdx(s) === 2, 'objective advances to supplies');

// unlock workroom (stand kitchen-side of locked door)
tp(s, 18, 15); SIM.interact(s);
ok(s.doors.has('18,16'), 'workroom unlocked');
// cabinet
use(s, 'cab');
ok(s.inv.oil && s.inv.sandpaper, 'got oil + sandpaper');
ok(SIM.objectiveIdx(s) === 3, 'objective -> power key');

// window: arlo (big) blocked, dana passes
tp(s, 28, 15); // hall side of window
step(s, 0.2, { down: true });
ok(Math.floor(s.py / 16) === 15, 'Arlo cannot fit window');
SIM.tryChar(s, 'dana');
step(s, 0.4, { down: true });
ok(Math.floor(s.py / 16) >= 17, 'Dana squeezes through window');
use(s, 'chair');
ok(s.inv.power_key === true, 'got power key');
ok(SIM.objectiveIdx(s) === 4, 'objective -> janitor');

// janitor spike: approach when not seen
const j = s.guards.find(g => g.kind === 'janitor');
j.state = 'out'; // ensure unseen path
use(s, 'soda');
ok(s.flags.janitorSpiked === true, 'janitor spiked');

// janitor spotting blocks spike
const s2 = SIM.newGame(); SIM.startLevel(s2);
const j2 = s2.guards.find(g => g.kind === 'janitor');
// park janitor so his patrol heading points at the player
tp(s2, 17, 6); j2.x = 20 * 16; j2.y = 7 * 16; j2.wps = [[18, 6]]; j2.wi = 0;
const m0 = j2.meter;
step(s2, 0.5, {});
ok(j2.meter > m0, 'janitor vision fills meter when seen');

// detection -> caught
const s3 = SIM.newGame(); SIM.startLevel(s3);
const a = s3.guards[0];
a.x = s3.px - 40; a.y = s3.py; a.meter = 0.99;
a.wps = [[Math.floor(s3.px / 16), Math.floor(s3.py / 16)]]; a.wi = 0; a.range = 200;
step(s3, 0.2, {});
ok(s3.scene === 'caught', 'full detection -> caught');

// vision blocked by walls
const s4 = SIM.newGame(); SIM.startLevel(s4);
const g4 = s4.guards[0];
g4.x = 20 * 16; g4.y = 10 * 16; g4.dir = 0; // facing +x toward wall x23
tp(s4, 30, 10); // hall side, wall between
ok(!SIM.canSee(s4, g4, s4.px, s4.py), 'wall blocks vision');

// powers switch -> power off
use(s, 'switch');
ok(s.flags.oiled === true, 'switch oiled');
use(s, 'switch');
ok(s.flags.powerOff === true, 'power off');
ok(SIM.objectiveIdx(s) === 6, 'objective -> plug leak');

// plug leak with cork
use(s, 'valve');
ok(s.flags.leakPlugged === true && !s.inv.cork, 'cork plugs leak');

// basement door needs power off (already off) -> opens, pruett lured
use(s, 'bdoor');
ok(s.flags.basementOpen === true, 'basement door opened');
const st = s.guards.find(g => g.kind === 'pruett');
ok(st.state === 'lured' || st.state === 'wait', 'Pruett leaves post');
// slip away while he walks to the door — his back is turned at 'wait'
tp(s, 24, 20); step(s, 3, {});
ok(st.state === 'wait' || Math.hypot(st.x - 38 * 16, st.y - 17 * 16) < 40, 'Pruett reaches door');

// trap
use(s, 'valve');
ok(s.flags.trapped === true && st.state === 'dead', 'steam trap kills Pruett');
ok(SIM.objectiveIdx(s) === 9, 'objective -> escape');

// escape
use(s, 'exit');
ok(s.scene === 'complete', 'escape -> complete');
ok(s.score >= 1000, 'score awarded: ' + s.score);

// Dana light-time
const s5 = SIM.newGame(); SIM.startLevel(s5); SIM.tryChar(s5, 'dana');
const c0 = s5.lt.charge;
step(s5, 1, { lt: true });
ok(s5.lt.active === false || s5.lt.charge < c0, 'light-time drains');
step(s5, 12, {});
ok(s5.lt.charge > 0, 'light-time recharges');
// whirlwind needs charge — set it
s5.lt.charge = 50;
const g5 = s5.guards[0]; g5.x = s5.px + 50; g5.y = s5.py; g5.state = 'patrol';
step(s5, 0.1, { kick: true });
ok(g5.stunned > 0 && s5.lt.charge < 20 && s5.lt.charge > 10, 'whirlwind kick stuns + costs 34');

// Nell blast
const s6 = SIM.newGame(); SIM.startLevel(s6); SIM.tryChar(s6, 'nell');
const g6 = s6.guards[0]; g6.x = s6.px + 80; g6.y = s6.py; g6.state = 'patrol';
step(s6, 0.1, { blast: true });
ok(g6.stunned > 0, 'energy blast stuns');

// Marco strike on pruett (armored)
const s7 = SIM.newGame(); SIM.startLevel(s7); SIM.tryChar(s7, 'marco');
const st7 = s7.guards.find(g => g.kind === 'pruett');
st7.x = s7.px + 50; st7.y = s7.py; st7.state = 'patrol';
step(s7, 0.1, { kick: true });
ok(st7.stunned > 0, 'Marco armor strike stuns Pruett');

// Arlo double interact range
const s8 = SIM.newGame(); SIM.startLevel(s8); // arlo default
s8.px = 17 * 16 + 8; s8.py = 5 * 16 + 8; // 2 tiles from trash(16,5)->(17,5)? trash at ty5; player ty5 adjacent-ish
// place 60px away — beyond normal 42 reach, within arlo 92
s8.px = 13 * 16; s8.py = 5 * 16;
SIM.interact(s8);
ok(s8.inv.cork === true, 'Arlo telekinesis reaches farther');

// char switch
ok(SIM.tryChar(s8, 'marco') && s8.char === 'marco', 'switch to Marco');
ok(SIM.cycleChar(s8) === 'arlo', 'cycle wraps to arlo');

// caught retry
ok(s3.scene === 'caught', 'still caught');
SIM.startLevel(s3);
ok(s3.scene === 'play' && s3.guards.every(g => g.meter === 0), 'retry resets');

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
