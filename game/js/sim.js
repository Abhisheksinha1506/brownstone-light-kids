const SG_SIM = (() => {
  const D = (typeof window !== 'undefined' ? window : globalThis).SG_DATA;
  const T = D.TILE, W = 52, H = 32;

  const tileAt = (tx, ty) => (tx < 0 || ty < 0 || tx >= W || ty >= H) ? '#' : D.MAP[ty][tx];
  const solidFor = (ch, small) => {
    if (ch === '#') return true;
    if (ch === 'W') return !small;         // window: only small kids squeeze through
    if (ch === 'd' || ch === 'B') return true; // locked doors handled via open set
    return false;                           // 'E' front door always passable
  };

  function newGame() {
    return {
      scene: 'title', char: 'arlo',
      px: 6 * T + 8, py: 30 * T + 8,        // outside, bottom-left yard
      inv: {}, flags: {}, doors: new Set(),
      lt: { charge: 100, active: false },
      guards: [], time: 0, spotted: 0, objectiveIdx: 0,
      prompt: null, msg: null, msgT: 0,
    };
  }

  function spawnGuards(s) {
    const mk = (kind, x, y, wps, speed, range, fov) => ({
      kind, x, y, wps, wi: 0, speed, range, fov, dir: 0,
      state: 'patrol', t: 0, meter: 0, stunned: 0,
    });
    s.guards = [
      mk('agent', 26 * T, 5 * T, [[26, 5], [40, 5], [40, 13], [26, 13]], 34, D.STEALTH.agentRange, D.STEALTH.agentFov),
      mk('agent', 26 * T, 14 * T, [[26, 14], [40, 14], [40, 14.6], [26, 14.6]], 30, D.STEALTH.agentRange, D.STEALTH.agentFov),
      mk('janitor', 18 * T, 6 * T, [[18, 6], [20, 6], [20, 11], [18, 11]], 20, D.STEALTH.janitorRange, D.STEALTH.janitorFov),
      mk('pruett', 38 * T, 19 * T, [[38, 18.5], [36, 21]], 16, D.STEALTH.agentRange * 0.9, D.STEALTH.agentFov),
    ];
  }

  function startLevel(s) {
    s.scene = 'play'; s.time = 0; s.spotted = 0;
    s.px = 6 * T + 8; s.py = 30 * T + 8;
    s.inv = {}; s.flags = {}; s.doors = new Set();
    s.lt = { charge: 100, active: false };
    spawnGuards(s);
    s.msg = 'The Feds are everywhere. Find a way in.'; s.msgT = 4;
    return s;
  }

  const charDef = s => D.CHARS[s.char];
  const charSmall = s => charDef(s).small;

  function isOpen(s, tx, ty) { return s.doors.has(tx + ',' + ty); }
  function passable(s, tx, ty) {
    const ch = tileAt(tx, ty);
    if (ch === 'd' || ch === 'B') return isOpen(s, tx, ty);
    return !solidFor(ch, charSmall(s));
  }

  function collide(s, nx, ny) {
    const r = D.PLAYER.r;
    for (const [ox, oy] of [[-r, 0], [r, 0], [0, -r], [0, r]]) {
      const tx = Math.floor((nx + ox) / T), ty = Math.floor((ny + oy) / T);
      if (!passable(s, tx, ty)) return false;
    }
    return true;
  }

  // tile coords helpers
  const inTile = (px, py) => [Math.floor(px / T), Math.floor(py / T)];

  // --- interactables ---
  const IT = [
    { id: 'trash', tx: 16, ty: 5 },
    { id: 'wk', tx: 17, ty: 8 },
    { id: 'soda', tx: 21, ty: 7 },
    { id: 'cab', tx: 16, ty: 18 },
    { id: 'chair', tx: 27, ty: 19 },
    { id: 'switch', tx: 41, ty: 18 },
    { id: 'valve', tx: 36, ty: 26 },
    { id: 'exit', tx: 30, ty: 3 },
    { id: 'bdoor', tx: 38, ty: 16 },
    { id: 'wdoor', tx: 18, ty: 16 },
  ];

  function say(s, m, t) { s.msg = m; s.msgT = t || 3.5; }

  function nearestInteract(s) {
    const reach = (charDef(s).name === 'Arlo' ? 2.2 : 1) * 42;
    let best = null, bd = reach;
    for (const it of IT) {
      const cx = it.tx * T + 8, cy = it.ty * T + 8;
      const d = Math.hypot(s.px - cx, s.py - cy);
      if (d < bd) { bd = d; best = it; }
    }
    // door 'd' tile itself
    const [ptx, pty] = inTile(s.px, s.py);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ch = tileAt(ptx + dx, pty + dy);
      if (ch === 'd') {
        const cx = (ptx + dx) * T + 8, cy = (pty + dy) * T + 8;
        if (Math.hypot(s.px - cx, s.py - cy) < bd + 8) best = { id: 'wdoor2', tx: ptx + dx, ty: pty + dy };
      }
    }
    return best;
  }

  function janitorCanSee(s) {
    const j = s.guards.find(g => g.kind === 'janitor');
    if (!j || j.state !== 'patrol') return false;
    return canSee(s, j, s.px, s.py);
  }

  function useItem(s, it) {
    const f = s.flags, inv = s.inv;
    switch (it.id) {
      case 'trash':
        if (!inv.cork) { inv.cork = true; say(s, 'A champagne bottle cork — it smells expensive.'); }
        else say(s, 'Just more trash.'); break;
      case 'wk':
        if (!inv.workroom_key) { inv.workroom_key = true; say(s, 'Workroom key — heavy, old-fashioned.'); }
        break;
      case 'soda': {
        if (janitorCanSee(s)) { const j = s.guards.find(g => g.kind === 'janitor'); j.meter = Math.min(1, j.meter + 0.55); say(s, 'The janitor clocks you reaching for the soda!', 2); }
        else if (!f.janitorSpiked) { f.janitorSpiked = true; const j = s.guards.find(g => g.kind === 'janitor'); j.state = 'out'; say(s, 'Sleeping pills slide into his soda. Success will come quietly.'); }
        else say(s, 'Already spiked.');
        break;
      }
      case 'cab':
        if (!inv.oil) { inv.oil = true; inv.sandpaper = true; say(s, 'A can of oil and a sheet of sandpaper.'); }
        else say(s, 'Nothing left but rust.'); break;
      case 'chair':
        if (!inv.power_key) { inv.power_key = true; say(s, 'Power control room key — cold to the touch.'); }
        break;
      case 'switch':
        if (!f.oiled) {
          if (inv.oil && inv.sandpaper) { f.oiled = true; say(s, 'The switch is cleaned and oiled. It moves like new.'); }
          else say(s, 'Rusted solid. It needs oil and something abrasive.');
        } else if (!f.powerOff) { f.powerOff = true; say(s, 'CLUNK — the generator dies. The house goes dark.', 4); }
        else say(s, 'Already off.'); break;
      case 'valve':
        if (inv.cork && !f.leakPlugged) { inv.cork = false; f.leakPlugged = true; say(s, 'The cork seals the steam leak perfectly.'); }
        else if (f.leakPlugged && (pruett(s).state === 'lured' || pruett(s).state === 'wait') && !f.trapped) {
          f.trapped = true; pruett(s).state = 'dead';
          say(s, 'MAX STEAM — Pruett never knew what hit him.', 4);
        } else if (!f.leakPlugged) say(s, 'Steam screams from a hole in the pipe. It needs plugging first.');
        else say(s, 'The valve groans. Now — get him away from that door first.'); break;
      case 'bdoor':
        if (!f.powerOff) say(s, 'The generator\'s still live. Popping this door will bring every agent running.');
        else if (!f.basementOpen) {
          f.basementOpen = true; s.doors.add('38,16');
          const st = pruett(s); if (st.state === 'patrol') st.state = 'lured'; st.t = 0;
          say(s, 'The basement door swings open — Pruett leaves his post!', 4);
        } else say(s, 'Already open.'); break;
      case 'wdoor': case 'wdoor2': {
        const key = it.id === 'wdoor2' ? it.tx + ',' + it.ty : '18,16';
        if (inv.workroom_key) { s.doors.add(key); say(s, 'The workroom door unlocks with a satisfying click.'); }
        else say(s, 'Padlocked. There must be a key somewhere in this dump.');
        break;
      }
      case 'exit': {
        if (objectiveIdx(s) >= 9) {
          f.escaped = true; s.scene = 'complete';
          const bonus = s.spotted === 0 ? 500 : 0;
          s.score = 1000 + bonus + Math.max(0, Math.floor((240 - s.time) * 2));
          say(s, 'You slipped out into the night. The Hale kids live to fight another day.', 5);
        } else say(s, 'Not yet — ' + D.OBJECTIVES[objectiveIdx(s)].toLowerCase() + '.');
        break;
      }
    }
  }

  const pruett = s => s.guards.find(g => g.kind === 'pruett');

  function objectiveIdx(s) {
    const f = s.flags, inv = s.inv;
    const done = [
      inv.cork || f.leakPlugged,
      inv.workroom_key,
      inv.oil && inv.sandpaper,
      inv.power_key,
      f.janitorSpiked,
      f.powerOff,
      f.leakPlugged,
      f.basementOpen,
      f.trapped,
      !!f.escaped,
    ];
    for (let i = 0; i < done.length; i++) if (!done[i]) return i;
    return done.length;
  }

  // --- vision ---
  function losClear(s, x0, y0, x1, y1) {
    const d = Math.hypot(x1 - x0, y1 - y0), steps = Math.ceil(d / 6);
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const tx = Math.floor((x0 + (x1 - x0) * t) / T), ty = Math.floor((y0 + (y1 - y0) * t) / T);
      const ch = tileAt(tx, ty);
      if (ch === '#') return false;
      if ((ch === 'd' || ch === 'B') && !isOpen(s, tx, ty)) return false;
      if (ch === 'W') return false; // windows block sight
    }
    return true;
  }

  function canSee(s, g, tx, ty) {
    if (g.state !== 'patrol' && g.state !== 'lured') return false;
    const dx = tx - g.x, dy = ty - g.y, d = Math.hypot(dx, dy);
    if (d > g.range) return false;
    let diff = Math.atan2(dy, dx) - g.dir;
    while (diff > Math.PI) diff -= 2 * Math.PI;
    while (diff < -Math.PI) diff += 2 * Math.PI;
    if (Math.abs(diff) > g.fov / 2) return false;
    return losClear(s, g.x, g.y, tx, ty);
  }

  function updateGuard(s, g, dt, worldScale) {
    if (g.state === 'dead' || g.state === 'out') return;
    g.t += dt;
    if (g.stunned > 0) { g.stunned -= dt; g.meter = Math.max(0, g.meter - dt * 0.5); return; }
    if (g.state === 'lured') {
      // Pruett walks to the basement door then waits, still watching
      const tx = 38 * T + 8, ty = 17 * T + 8;
      moveToward(s, g, tx, ty, dt);
      if (Math.hypot(g.x - tx, g.y - ty) < 14) g.state = 'wait';
    } else if (g.state === 'patrol') {
      const [wx, wy] = g.wps[g.wi];
      const tx = wx * T + 8, ty = wy * T + 8;
      if (Math.hypot(g.x - tx, g.y - ty) < 6) { g.wi = (g.wi + 1) % g.wps.length; }
      else moveToward(s, g, tx, ty, dt);
    }
    if (g.state === 'patrol' || g.state === 'wait' || g.state === 'lured') {
      // detection
      const crouch = s.crouch ? 0.35 : 1;
      const seen = canSee(s, g, s.px, s.py);
      if (seen) {
        const d = Math.hypot(s.px - g.x, s.py - g.y);
        g.meter = Math.min(1, g.meter + dt * worldScale * D.STEALTH.detectRate * crouch * (d < 55 ? 1.7 : 1));
        if (g.meter >= 1) { s.scene = 'caught'; s.caughtBy = g.kind; }
      } else {
        g.meter = Math.max(0, g.meter - dt * worldScale * 0.7);
      }
      if (g.meter > 0.5) s.spotted++;
    }
  }

  function moveToward(s, g, tx, ty, dt) {
    const dx = tx - g.x, dy = ty - g.y, d = Math.hypot(dx, dy);
    if (d < 1) return;
    const sp = g.speed * dt;
    g.x += dx / d * Math.min(sp, d);
    g.y += dy / d * Math.min(sp, d);
    g.dir = Math.atan2(dy, dx);
  }

  function update(s, dt, input) {
    if (s.scene !== 'play') { if (s.msgT > 0) s.msgT -= dt; return; }
    s.time += dt;
    if (s.msgT > 0) s.msgT -= dt;
    s.objectiveIdx = objectiveIdx(s);
    s.crouch = !!(input.crouch);

    // light-time (Dana)
    const lt = s.lt;
    if (s.char === 'dana' && input.lt && lt.charge > 0) lt.active = true;
    else lt.active = false;
    if (lt.active) lt.charge = Math.max(0, lt.charge - 10 * dt);
    else lt.charge = Math.min(100, lt.charge + 5 * dt);
    const worldScale = lt.active ? 0.35 : 1;

    // movement
    const spd = D.PLAYER.speed * (s.crouch ? D.PLAYER.crouchMul : 1);
    let mx = 0, my = 0;
    if (input.up) my -= 1; if (input.down) my += 1;
    if (input.left) mx -= 1; if (input.right) mx += 1;
    if (mx || my) {
      const l = Math.hypot(mx, my);
      const nx = s.px + mx / l * spd * dt, ny = s.py + my / l * spd * dt;
      // axis-separated collision for wall sliding
      if (collide(s, nx, s.py)) s.px = nx;
      if (collide(s, s.px, ny)) s.py = ny;
    }

    // guards
    for (const g of s.guards) updateGuard(s, g, dt, worldScale);

    // Dana whirlwind kick
    if (input.kick && s.char === 'dana' && lt.charge >= 34 && !s.kickCd) {
      s.kickCd = 0.8;
      for (const g of s.guards) {
        if ((g.state === 'patrol' || g.state === 'lured' || g.state === 'wait') && Math.hypot(g.x - s.px, g.y - s.py) < 100) {
          g.stunned = 4; g.meter = 0;
        }
      }
      lt.charge -= 34; say(s, 'Whirlwind kick — everyone goes down!', 2);
    }
    if (s.kickCd) s.kickCd -= dt;

    // Nell energy blast
    if (input.blast && s.char === 'nell' && (s.blastCd || 0) <= 0) {
      s.blastCd = 1.2;
      let hit = null, bd = 150;
      for (const g of s.guards) {
        if (g.state === 'dead' || g.state === 'out') continue;
        const d = Math.hypot(g.x - s.px, g.y - s.py);
        if (d < bd) { bd = d; hit = g; }
      }
      if (hit) { hit.stunned = 3.5; hit.meter = 0; say(s, 'Energy blast — ' + hit.kind + ' is stunned!', 1.5); }
      else say(s, 'The bolt crackles into empty air.', 1.2);
    }
    if (s.blastCd) s.blastCd -= dt;

    // melee 'j' fallback
    if (input.kick && (s.char === 'arlo' || s.char === 'marco' || s.char === 'nell') && (s.kickCd || 0) <= 0) {
      s.kickCd = 0.7;
      let hit = null, bd = s.char === 'marco' ? 70 : 60;
      for (const g of s.guards) {
        if (g.state === 'dead' || g.state === 'out' || g.stunned > 0) continue;
        const d = Math.hypot(g.x - s.px, g.y - s.py);
        if (d < bd) { bd = d; hit = g; }
      }
      if (hit) {
        hit.stunned = s.char === 'marco' ? 2.5 : 1.5; hit.meter = 0;
        say(s, (s.char === 'marco' ? 'Armor strike cracks through!' : 'A well-placed hit!') + ' ' + hit.kind + ' stunned.', 1.5);
      }
    }

    // interact prompt
    const it = nearestInteract(s);
    s.prompt = it ? promptFor(s, it) : null;
  }

  function promptFor(s, it) {
    const f = s.flags, inv = s.inv;
    switch (it.id) {
      case 'trash': return 'Search trash';
      case 'wk': return 'Take key';
      case 'soda': return 'Spike the soda';
      case 'cab': return 'Search cabinet';
      case 'chair': return 'Take key';
      case 'switch': return !f.oiled ? 'Clean & oil switch' : !f.powerOff ? 'Cut the power' : 'Power is off';
      case 'valve': return inv.cork && !f.leakPlugged ? 'Plug leak with cork' : f.leakPlugged && (pruett(s).state === 'lured' || pruett(s).state === 'wait') ? 'CRANK VALVE — TRAP!' : 'Turn valve';
      case 'bdoor': return !f.powerOff ? 'Basement door (needs power off)' : 'Open basement door';
      case 'wdoor': case 'wdoor2': return inv.workroom_key ? 'Unlock workroom' : 'Locked workroom';
      case 'exit': return objectiveIdx(s) >= 9 ? 'ESCAPE!' : 'Front door';
      default: return 'Use';
    }
  }

  function interact(s) {
    if (s.scene !== 'play') return null;
    const it = nearestInteract(s);
    if (!it) return null;
    // 'D' doors adjacent auto? handle via movement; 'd' locked via useItem
    if (it.id === 'wdoor2') { useItem(s, it); return it.id; }
    // auto-open plain 'D' doors on interact too
    useItem(s, it);
    return it.id;
  }

  function tryChar(s, id) {
    if (D.CHARS[id]) { s.char = id; s.lt.active = false; return true; }
    return false;
  }

  function cycleChar(s) {
    const i = D.CHAR_ORDER.indexOf(s.char);
    s.char = D.CHAR_ORDER[(i + 1) % D.CHAR_ORDER.length];
    return s.char;
  }

  return { D, newGame, startLevel, update, interact, tryChar, cycleChar, objectiveIdx, canSee, tileAt, passable, promptFor, IT };
})();
if (typeof module !== 'undefined') module.exports = SG_SIM;
if (typeof window !== 'undefined') window.SG_SIM = SG_SIM;
