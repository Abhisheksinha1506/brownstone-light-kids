// Brownstone Light Kids — canvas renderer.
// The raided house is seen from above as a floor plan: a front yard and
// street outside, brick walls, wooden floors upstairs and tiled rooms
// below, with furniture drawn where the puzzles are (trash heap, key table,
// soda counter, cabinet, chair, power switch, steam valve, couch). Agents,
// the janitor and Pruett are top-down figures with soft vision cones and
// alert meters; the four kids each have their own colours and powers
// (light-time leaves blue afterimages). When the power is cut the house
// goes dark around a torch light. The HUD has the objective card, the kid
// roster, the satchel, the light-time meter and prompts. The map fills the
// window at its true shape. Reads the state and draws it; it never changes
// the rules.
const SG_RENDER = (() => {
  const G = typeof window !== 'undefined' ? window : globalThis;
  const D = G.SG_DATA;
  const T = D.TILE, MW = D.MAP[0].length * T, MH = D.MAP.length * T;
  const FONT = "'Trebuchet MS','Segoe UI',system-ui,sans-serif";
  const INK = '#0a0d14';
  const MAX_RATIO = 2;
  const ART = 2;                                // cached floor plan is drawn at twice the world size
  const ITEM_NAMES = { cork: 'Cork', workroom_key: 'Workroom key', oil: 'Oil', sandpaper: 'Sandpaper', power_key: 'Power key' };
  const KIND = { agent: ['#263238', '#eceff1', 'Agent'], janitor: ['#5d4037', '#90a4ae', 'Janitor'], pruett: ['#7f1d1d', '#212121', 'Pruett'] };
  const calmQuery = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  const look = { last: 0, plan: {}, trail: [] };
  let ctx = null;

  function begin(cv) {
    const ratio = Math.min(MAX_RATIO, G.devicePixelRatio || 1);
    const cw = cv.clientWidth || cv.width, ch = cv.clientHeight || cv.height;
    const pw = Math.max(1, Math.round(cw * ratio)), ph = Math.max(1, Math.round(ch * ratio));
    if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; }
    ctx = cv.getContext('2d');
    const v = FX.view, now = performance.now() / 1000;
    v.dt = Math.min(0.05, look.last ? now - look.last : 0); look.last = now; v.t += v.dt; v.calm = calmQuery.matches;
    v.k = ratio; v.x = 0; v.y = 0; v.w = cw; v.h = ch;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0); ctx.globalAlpha = 1; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    return { W: cw, H: ch, t: v.t, dt: v.dt };
  }
  const fill = (c, lw) => FX.ink(ctx, c, lw == null ? 2 : lw, INK);
  const pulse = t => FX.view.calm ? 1 : 0.65 + Math.sin(t * 3) * 0.35;
  const outside = (x, y) => y >= 29 || x < 14 || x > 43 || y < 2;

  // ---------- floor plan (cached) ----------
  function planImage(dark) {
    const key = dark ? 'dark' : 'lit';
    if (look.plan[key]) return look.plan[key];
    const c = document.createElement('canvas'); c.width = MW * ART; c.height = MH * ART;
    const g = c.getContext('2d'); g.scale(ART, ART); g.lineJoin = 'round'; g.lineCap = 'round';
    const prev = ctx; ctx = g;
    for (let y = 0; y < D.MAP.length; y++) for (let x = 0; x < D.MAP[0].length; x++) {
      const ch = D.MAP[y][x], px = x * T, py = y * T;
      if (outside(x, y) && ch !== '#') {
        g.fillStyle = (x * 7 + y * 3) % 5 ? '#3f6b35' : '#46763b'; g.fillRect(px, py, T, T);
        if (FX.rnd(x * 31 + y) > 0.7) { g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(px + 4, py + 5, 2, 4); }
        continue;
      }
      if (ch === '#') continue;
      const upstairs = y < 16, room = x < 24 ? 0 : x < 35 ? 1 : 2;
      if (upstairs) { g.fillStyle = (y % 2) ? '#8d6a4a' : '#86634a'; g.fillRect(px, py, T, T); g.fillStyle = 'rgba(0,0,0,.15)'; g.fillRect(px + ((y * 5) % 16), py, 1, T); }
      else { g.fillStyle = (x + y) % 2 ? ['#5b6270', '#6b5d52', '#4f5a52'][room] : ['#666e7c', '#776a5e', '#5a665d'][room]; g.fillRect(px, py, T, T); }
    }
    // street and sidewalk along the bottom
    g.fillStyle = '#9e9e9e'; g.fillRect(0, 30 * T, MW, T * 0.6);
    g.fillStyle = '#2b2f36'; g.fillRect(0, 30.6 * T, MW, MH - 30.6 * T);
    g.fillStyle = '#e0c060'; for (let x = 8; x < MW; x += 40) g.fillRect(x, 31.4 * T, 20, 2);
    // hedges and trees in the yard
    for (const [x, y, r] of [[4, 4, 18], [9, 9, 14], [5, 17, 20], [10, 24, 15], [48, 6, 18], [47, 15, 14], [49, 24, 20]]) {
      g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.arc(x * T + 4, y * T + 5, r, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#2e5d2a'; g.beginPath(); g.arc(x * T, y * T, r, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#4c8c3e'; g.beginPath(); g.arc(x * T - r * 0.25, y * T - r * 0.25, r * 0.6, 0, Math.PI * 2); g.fill();
      g.strokeStyle = INK; g.lineWidth = 1.5; g.beginPath(); g.arc(x * T, y * T, r, 0, Math.PI * 2); g.stroke();
    }
    // walls
    for (let y = 0; y < D.MAP.length; y++) for (let x = 0; x < D.MAP[0].length; x++) {
      if (D.MAP[y][x] !== '#') continue;
      const px = x * T, py = y * T;
      g.fillStyle = '#6d3b2a'; g.fillRect(px, py, T, T);
      g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(px, py + T / 2, T, 1); g.fillRect(px + (y % 2 ? 4 : 10), py, 1, T / 2); g.fillRect(px + (y % 2 ? 10 : 4), py + T / 2, 1, T / 2);
      const below = y + 1 < D.MAP.length && D.MAP[y + 1][x] !== '#';
      if (below) { g.fillStyle = '#4a2418'; g.fillRect(px, py + T - 4, T, 4); }
      g.fillStyle = 'rgba(255,200,160,.12)'; g.fillRect(px, py, T, 2);
    }
    // furniture and fixtures
    const at = (x, y) => [x * T + T / 2, y * T + T / 2];
    for (let y = 0; y < D.MAP.length; y++) for (let x = 0; x < D.MAP[0].length; x++) {
      const ch = D.MAP[y][x], [cx, cy] = at(x, y);
      if (ch === 'T') { for (let i = 0; i < 6; i++) { FX.disc(g, cx - 8 + FX.rnd(i) * 16, cy - 6 + FX.rnd(i * 3) * 12, 5); g.fillStyle = ['#4e5b31', '#6d5a3a', '#3e4a5a'][i % 3]; g.fill(); } FX.box(g, cx - 3, cy - 10, 6, 12, 2); FX.ink(g, '#2e7d32', 1.2, INK); }
      if (ch === 'k') { FX.box(g, cx - 10, cy - 7, 20, 14, 3); FX.ink(g, '#a1887f', 1.5, INK); }
      if (ch === 's') { FX.box(g, cx - 14, cy - 6, 28, 12, 3); FX.ink(g, '#cfd8dc', 1.5, INK); FX.box(g, cx - 4, cy - 10, 8, 10, 2); FX.ink(g, '#c62828', 1.2, INK); }
      if (ch === 'C') { FX.box(g, cx - 12, cy - 10, 24, 20, 2); FX.ink(g, '#5d4037', 1.5, INK); g.strokeStyle = INK; g.lineWidth = 1; g.beginPath(); g.moveTo(cx, cy - 10); g.lineTo(cx, cy + 10); g.stroke(); }
      if (ch === 'K') { FX.box(g, cx - 7, cy - 7, 14, 14, 3); FX.ink(g, '#7e57c2', 1.5, INK); FX.box(g, cx - 7, cy - 10, 14, 4, 2); FX.ink(g, '#5e35b1', 1.2, INK); }
      if (ch === 'S') { FX.box(g, cx - 8, cy - 10, 16, 20, 2); FX.ink(g, '#78909c', 1.5, INK); FX.box(g, cx - 2, cy - 6, 4, 10, 1); FX.ink(g, '#ffca28', 1, INK); }
      if (ch === 'V') { g.strokeStyle = INK; g.lineWidth = 6; g.beginPath(); g.moveTo(cx - 16, cy); g.lineTo(cx + 16, cy); g.stroke(); g.strokeStyle = '#90a4ae'; g.lineWidth = 3.5; g.stroke(); FX.disc(g, cx, cy, 7); FX.ink(g, '#1e88e5', 1.5, INK); }
      if (ch === 'c') { FX.box(g, cx - 18, cy - 8, 36, 16, 5); FX.ink(g, '#6d4c41', 1.5, INK); FX.box(g, cx - 18, cy - 8, 36, 5, 3); FX.ink(g, '#5d4037', 1.2, INK); }
      if (ch === 'W') { g.fillStyle = '#90caf9'; g.fillRect(x * T + 2, y * T + 5, T - 4, 6); g.strokeStyle = INK; g.lineWidth = 1; g.strokeRect(x * T + 2, y * T + 5, T - 4, 6); }
      if (ch === 'D') { g.fillStyle = upstairsShade(y); g.fillRect(x * T, y * T, T, T); g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = 1; g.strokeRect(x * T + 1, y * T + 1, T - 2, T - 2); }
      if (ch === 'E') { g.fillStyle = '#8a8a8a'; g.fillRect(x * T - 8, y * T - 12, T + 16, 12); g.strokeStyle = INK; g.strokeRect(x * T - 8, y * T - 12, T + 16, 12); }   // front stoop
    }
    // big room labels
    g.font = `700 14px ${FONT}`; g.textAlign = 'center'; g.fillStyle = 'rgba(255,255,255,.12)';
    g.fillText('KITCHEN', 19 * T, 13 * T); g.fillText('PARLOR', 34 * T, 10 * T); g.fillText('WORKROOM', 19 * T, 27 * T); g.fillText('HALL', 29.5 * T, 27 * T); g.fillText('BASEMENT', 39.5 * T, 27 * T);
    if (dark) { g.fillStyle = 'rgba(8,12,28,.45)'; g.fillRect(14 * T, 2 * T, 30 * T, 28 * T); }
    ctx = prev;
    return (look.plan[key] = c);
  }
  function upstairsShade(y) { return y < 16 ? '#7a5a3e' : '#5a5f66'; }

  function door(x, y, open, color) {
    const px = x * T, py = y * T;
    if (open) { ctx.strokeStyle = color; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(px + 1, py + 1); ctx.lineTo(px + 1, py - T + 4); ctx.stroke(); ctx.setLineDash([2, 3]); ctx.strokeStyle = 'rgba(255,255,255,.3)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(px + 1, py + 1, T - 3, -Math.PI / 2, 0); ctx.stroke(); ctx.setLineDash([]); return; }
    FX.box(ctx, px + 1, py + 3, T - 2, T - 6, 2); fill(color, 1.5);
    FX.disc(ctx, px + T - 5, py + T / 2, 1.5); ctx.fillStyle = '#ffd54f'; ctx.fill();
  }

  // ---------- people ----------
  function person(x, y, dir, body, head, scale, extra) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(dir); ctx.scale(scale, scale);
    FX.disc(ctx, 1, 2, 9, 8); ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fill();
    FX.disc(ctx, 0, 0, 7, 9); fill(body, 1.5);                              // shoulders
    for (const s of [-1, 1]) { FX.disc(ctx, 3, s * 8, 2.6); fill(body, 1.2); }
    FX.disc(ctx, 1, 0, 4.6); fill(head, 1.5);                               // head from above
    if (extra) extra();
    ctx.restore();
  }
  function guard(g, t) {
    const [body, head, label] = KIND[g.kind] || KIND.agent;
    const down = g.state === 'dead' || g.state === 'out';
    if (!down && g.state !== 'dead') {
      const hot = g.meter, col = g.kind === 'pruett' ? [220, 70, 70] : g.kind === 'janitor' ? [230, 190, 90] : [255, 225, 130];
      const grd = ctx.createRadialGradient(g.x, g.y, 4, g.x, g.y, g.range);
      grd.addColorStop(0, `rgba(${col},${0.28 + hot * 0.25})`); grd.addColorStop(1, `rgba(${col},0)`);
      ctx.fillStyle = grd; ctx.beginPath(); ctx.moveTo(g.x, g.y); ctx.arc(g.x, g.y, g.range, g.dir - g.fov / 2, g.dir + g.fov / 2); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = `rgba(${col},${0.25 + hot * 0.5})`; ctx.lineWidth = 1; ctx.stroke();
    }
    if (down) {
      ctx.save(); ctx.translate(g.x, g.y); ctx.rotate(Math.PI / 2);
      FX.box(ctx, -10, -5, 20, 10, 5); fill(body, 1.5); FX.disc(ctx, 12, 0, 4.5); fill('#f1c9a5', 1.5); ctx.restore();
      FX.text(ctx, g.state === 'out' ? 'Zzz' : '✕', g.x, g.y - 12, { size: 9, weight: 900, font: FONT, color: g.state === 'out' ? '#90caf9' : '#ef5350', line: INK, width: 2 });
      return;
    }
    const big = g.kind === 'pruett' ? 1.35 : 1;
    person(g.x, g.y, g.dir, body, '#f1c9a5', big, () => {
      if (g.kind === 'agent') { ctx.fillStyle = INK; ctx.fillRect(3, -3, 2, 6); }                       // sunglasses
      if (g.kind === 'janitor') { ctx.strokeStyle = '#8d6e63'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(4, 8); ctx.lineTo(14, 12); ctx.stroke(); }
      if (g.kind === 'pruett') { FX.disc(ctx, 1, 0, 4.8); fill(head, 1.2); }                              // hat
    });
    if (g.stunned > 0) for (let i = 0; i < 3; i++) { const a = (FX.view.calm ? 0 : t * 5) + i * 2.1; FX.text(ctx, '★', g.x + Math.cos(a) * 9, g.y - 12 + Math.sin(a) * 3, { size: 7, weight: 900, font: FONT, color: '#ffeb3b' }); }
    if (g.meter > 0.05) {
      FX.box(ctx, g.x - 9, g.y - 19, 18, 4, 2); ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fill();
      FX.box(ctx, g.x - 9, g.y - 19, 18 * Math.min(1, g.meter), 4, 2); ctx.fillStyle = g.meter >= 1 ? '#ff1744' : g.meter > 0.5 ? '#ff9100' : '#ffd54f'; ctx.fill();
      if (g.meter > 0.3) FX.text(ctx, g.meter >= 1 ? '!' : '?', g.x, g.y - 22, { size: 12, weight: 900, font: FONT, color: g.meter >= 1 ? '#ff1744' : '#ffd54f', line: INK, width: 3 });
    }
    void label;
  }
  function kid(s, t) {
    const cd = D.CHARS[s.char], sc = cd.small ? 0.8 : 1;
    if (s.lt.active) for (const p of look.trail) { ctx.globalAlpha = p.a * 0.4; FX.disc(ctx, p.x, p.y, 7 * sc); ctx.fillStyle = '#4fc3f7'; ctx.fill(); }
    ctx.globalAlpha = 1;
    if (s.crouch) { ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.setLineDash([2, 2]); ctx.lineWidth = 1; FX.disc(ctx, s.px, s.py, 11); ctx.stroke(); ctx.setLineDash([]); }
    FX.glow(ctx, s.px, s.py, 18, cd.color, 0.35);
    person(s.px, s.py, look.face || 0, cd.color, '#5d4037', (s.crouch ? 0.8 : 1) * sc, null);
    FX.text(ctx, cd.name[0], s.px, s.py + 3, { size: 7, weight: 900, font: FONT, color: '#fff' });
  }

  // ---------- HUD ----------
  function hud(s, W, H, t) {
    const idx = Math.min(s.objectiveIdx != null ? s.objectiveIdx : 0, 9);
    const ow = Math.min(W - 24, 520);
    FX.box(ctx, 12, 12, ow, 44, 10); fill('rgba(10,13,20,.86)', 2);
    FX.text(ctx, `${idx + 1}/10`, 40, 41, { size: 16, weight: 900, font: FONT, color: '#ffd76a' });
    FX.text(ctx, D.OBJECTIVES[idx], 70, 39, { size: 14, weight: 700, font: FONT, color: '#f3e9d2', align: 'left', fit: ow - 70 });
    FX.box(ctx, 12, 58, ow, 4, 2); ctx.fillStyle = 'rgba(255,255,255,.1)'; ctx.fill();
    FX.box(ctx, 12, 58, ow * idx / 10, 4, 2); ctx.fillStyle = '#ffd76a'; ctx.fill();
    // kid roster
    const by = H - 74;
    D.CHAR_ORDER.forEach((id, i) => {
      const cd = D.CHARS[id], on = s.char === id, x = 14 + i * 54;
      FX.box(ctx, x, by, 48, 58, 8); fill(on ? 'rgba(255,215,106,.2)' : 'rgba(10,13,20,.86)', on ? 2.5 : 1.5);
      if (on) { ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 2; ctx.stroke(); }
      FX.disc(ctx, x + 24, by + 22, 12); fill(cd.color, 1.5);
      FX.text(ctx, cd.name[0], x + 24, by + 27, { size: 13, weight: 900, font: FONT, color: '#fff' });
      FX.text(ctx, `${i + 1} ${cd.name}`, x + 24, by + 50, { size: 10, weight: 700, font: FONT, color: on ? '#ffd76a' : '#b0bec5' });
    });
    const cd = D.CHARS[s.char];
    FX.text(ctx, cd.desc, 236, by + 18, { size: 12, weight: 700, font: FONT, color: '#e3e8ef', align: 'left', fit: Math.max(80, W * 0.45 - 236) });
    if (s.char === 'dana') {
      FX.text(ctx, 'LIGHT-TIME [L]', 236, by + 38, { size: 10, weight: 800, font: FONT, color: '#81d4fa', align: 'left' });
      FX.bar(ctx, 330, by + 29, 120, 10, s.lt.charge / 100, s.lt.active ? ['#e1f5fe', '#4fc3f7'] : ['#4fc3f7', '#1976d2']);
    }
    // satchel
    const items = Object.keys(s.inv || {}).filter(k => s.inv[k]);
    if (items.length) {
      const sw = 20 + items.length * 92, sx = W - sw - 12;
      FX.box(ctx, sx, 12, sw, 30, 10); fill('rgba(10,13,20,.86)', 2);
      items.forEach((k, i) => FX.text(ctx, '• ' + (ITEM_NAMES[k] || k), sx + 14 + i * 92, 32, { size: 12, weight: 700, font: FONT, color: '#ffe0b2', align: 'left', fit: 86 }));
    }
    if (s.prompt && s.scene === 'play') {
      const pw = Math.min(W - 24, 360);
      FX.box(ctx, W / 2 - pw / 2, H - 120, pw, 30, 15); fill('rgba(10,13,20,.9)', 2); ctx.strokeStyle = '#c9a86a'; ctx.lineWidth = 1.5; ctx.stroke();
      FX.text(ctx, `[E] ${s.prompt}`, W / 2, H - 100, { size: 13, weight: 800, font: FONT, color: '#ffe9a8', fit: pw - 20 });
    }
    if (s.msg && s.msgT > 0) {
      ctx.globalAlpha = Math.min(1, s.msgT * 2);
      const mw = Math.min(W - 24, 560);
      FX.box(ctx, W / 2 - mw / 2, 72, mw, 34, 17); fill('rgba(10,13,20,.88)', 2);
      FX.text(ctx, s.msg, W / 2, 94, { size: 14, weight: 700, font: FONT, color: '#e8dcc0', fit: mw - 24 });
      ctx.globalAlpha = 1;
    }
    if (W > 760) FX.text(ctx, 'WASD move · Ctrl sneak · E use · J kick · L light-time · Space blast · 1-4 switch', W - 12, H - 10, { size: 11, weight: 400, font: FONT, color: '#7f8ba0', align: 'right' });
  }

  // ---------- world ----------
  function world(s, W, H, t, dt) {
    const powerOff = s.flags && s.flags.powerOff;
    const top = 70, bottom = 84, sc = Math.min(W / MW, (H - top - bottom) / MH, 3), ox = (W - MW * sc) / 2, oy = top + (H - top - bottom - MH * sc) / 2;
    ctx.fillStyle = '#1c2a1c'; ctx.fillRect(0, 0, W, H);
    // trail for light-time afterimages
    if (s.scene === 'play' && s.lt && s.lt.active && !FX.view.calm) look.trail.push({ x: s.px, y: s.py, a: 1 });
    for (const p of look.trail) p.a -= dt * 2.5;
    look.trail = look.trail.filter(p => p.a > 0).slice(-20);
    if (look.px != null && (Math.abs(s.px - look.px) + Math.abs(s.py - look.py)) > 0.3) look.face = Math.atan2(s.py - look.py, s.px - look.px);
    look.px = s.px; look.py = s.py;
    ctx.save(); ctx.translate(ox, oy); ctx.scale(sc, sc);
    ctx.drawImage(planImage(powerOff), 0, 0, MW, MH);
    door(18, 16, s.doors.has('18,16'), '#8a6a3a');
    door(38, 16, s.doors.has('38,16'), '#5a4a3a');
    door(30, 2, s.scene === 'complete', '#7a3a2a');
    for (const key of s.doors) { if (key === '18,16' || key === '38,16') continue; const [x, y] = key.split(',').map(Number); door(x, y, true, '#6a4a2a'); }
    if (s.flags && !s.flags.leakPlugged && !FX.view.calm) for (let i = 0; i < 5; i++) { const a = ((t * 1.5 + i / 5) % 1); ctx.globalAlpha = (1 - a) * 0.5; FX.disc(ctx, 37.5 * T + Math.sin(i * 2 + t) * 4, 26.5 * T - a * 26, 3 + a * 8); ctx.fillStyle = '#eceff1'; ctx.fill(); }
    ctx.globalAlpha = 1;
    for (const g of s.guards || []) guard(g, t);
    if (s.scene !== 'title') kid(s, t);
    if (s.lt && s.lt.active) { ctx.fillStyle = 'rgba(60,140,255,.12)'; ctx.fillRect(0, 0, MW, MH); }
    if (powerOff && s.scene === 'play') {
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, MW, MH); ctx.arc(s.px, s.py, 130, 0, Math.PI * 2, true);
      const gr = ctx.createRadialGradient(s.px, s.py, 20, s.px, s.py, 130); gr.addColorStop(0, 'rgba(2,4,10,0)'); gr.addColorStop(1, 'rgba(2,4,10,.92)');
      ctx.fillStyle = 'rgba(2,4,10,.92)'; ctx.fill('evenodd');
      ctx.fillStyle = gr; FX.disc(ctx, s.px, s.py, 130); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
    FX.vignette(ctx, 0.35);
  }
  function banner(W, H, title, color, sub, t) {
    const w = Math.min(520, W - 24), x = W / 2 - w / 2, y = H / 2 - 80;
    FX.box(ctx, x, y, w, 160, 16); fill('rgba(10,13,20,.94)', 3);
    FX.text(ctx, title, W / 2, y + 64, { size: Math.min(40, w / 10), weight: 900, font: FONT, color, line: INK, width: 6 });
    ctx.globalAlpha = pulse(t); FX.text(ctx, sub, W / 2, y + 116, { size: 15, weight: 700, font: FONT, color: '#e3e8ef', fit: w - 30 }); ctx.globalAlpha = 1;
  }
  function title(W, H, t) {
    ctx.fillStyle = FX.fade(ctx, 0, 0, 0, H, ['#0d1424', '#1b2238', '#141a26']); ctx.fillRect(0, 0, W, H);
    for (let x = 0, i = 0; x < W; i++) { const bw = 40 + FX.rnd(i) * 40, bh = 80 + FX.rnd(i * 3) * 160; ctx.fillStyle = '#1a2335'; ctx.fillRect(x, H * 0.75 - bh, bw, bh); x += bw + 6; }
    // the brownstone
    const bw = Math.min(360, W * 0.5), bx = W / 2 - bw / 2, by = H * 0.3, bh = H * 0.45;
    FX.box(ctx, bx, by, bw, bh, 4); fill(FX.fade(ctx, bx, 0, bx + bw, 0, ['#5d3426', '#7a4532', '#5d3426']), 2.5);
    FX.box(ctx, bx - 10, by - 14, bw + 20, 16, 3); fill('#3e2419', 2);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
      const wx = bx + bw * (0.12 + c * 0.3), wy = by + 20 + r * bh * 0.27, ww = bw * 0.18, wh = bh * 0.17;
      if (r === 2 && c === 1) continue;
      const lit = FX.rnd(r * 3 + c) > 0.4;
      FX.box(ctx, wx, wy, ww, wh, 2); fill(lit ? '#ffd77a' : '#1e2a3e', 2);
      if (lit) FX.glow(ctx, wx + ww / 2, wy + wh / 2, ww, '#ffd77a', 0.2);
      ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(wx + ww / 2, wy); ctx.lineTo(wx + ww / 2, wy + wh); ctx.stroke();
    }
    FX.box(ctx, W / 2 - bw * 0.09, by + bh - bh * 0.27, bw * 0.18, bh * 0.27, 3); fill('#2e1a12', 2);
    for (let i = 0; i < 4; i++) { FX.box(ctx, W / 2 - bw * 0.16 - i * 6, by + bh + i * 8, bw * 0.32 + i * 12, 8, 1); fill('#8a8a8a', 1.5); }
    ctx.fillStyle = '#20252e'; ctx.fillRect(0, by + bh + 32, W, H);
    const flash = FX.view.calm ? 0 : Math.sin(t * 8) > 0;
    for (const [x, c] of [[W * 0.18, flash ? '#ff1744' : '#2979ff'], [W * 0.82, flash ? '#2979ff' : '#ff1744']]) { FX.glow(ctx, x, by + bh + 20, 90, c, 0.35); FX.box(ctx, x - 40, by + bh + 22, 80, 30, 6); fill('#1c1f26', 2); FX.box(ctx, x - 12, by + bh + 16, 24, 8, 3); fill(c, 1.5); }
    D.CHAR_ORDER.forEach((id, i) => { const cd = D.CHARS[id], x = W / 2 + (i - 1.5) * 46, y = by + bh + 70; person(x, y, -Math.PI / 2, cd.color, '#5d4037', 2, null); FX.text(ctx, cd.name, x, y + 30, { size: 12, weight: 800, font: FONT, color: cd.color, line: INK, width: 3 }); });
    const ty = Math.max(70, by - 110);
    FX.text(ctx, 'BROWNSTONE LIGHT KIDS', W / 2, ty, { size: Math.min(46, W / 15), weight: 900, font: FONT, color: '#ffd76a', line: INK, width: 7 });
    FX.text(ctx, 'four gifted kids, one raided house', W / 2, ty + 34, { size: 18, weight: 700, font: FONT, color: '#90caf9' });
    FX.text(ctx, 'Sneak the Hale kids out · 4 powers · 10 objectives · zero alarms', W / 2, ty + 60, { size: 13, weight: 400, font: FONT, color: '#b0bec5', fit: W - 30 });
    ctx.globalAlpha = pulse(t); FX.text(ctx, 'PRESS ENTER', W / 2, H - 60, { size: 18, weight: 900, font: FONT, color: '#ffe9a8', line: INK, width: 4 }); ctx.globalAlpha = 1;
    FX.text(ctx, 'WASD move · Ctrl sneak · E use · 1-4 switch kid · J kick · L light-time · Space blast', W / 2, H - 24, { size: 11, weight: 400, font: FONT, color: '#7f8ba0', fit: W - 20 });
  }

  function draw(s, cv) {
    const { W, H, t, dt } = begin(cv);
    if (s.scene === 'title') { title(W, H, t); return; }
    world(s, W, H, t, dt);
    if (s.scene === 'caught') { banner(W, H, 'SPOTTED!', '#ff5544', 'The Feds grabbed you. Press ENTER to try again.', t); return; }
    if (s.scene === 'complete') { banner(W, H, 'CLEAN GETAWAY', '#7CFC9A', `Score: ${s.score || 0} — ENTER for title`, t); return; }
    hud(s, W, H, t);
  }

  return { draw };
})();
if (typeof window !== 'undefined') window.SG_RENDER = SG_RENDER;
if (typeof module !== 'undefined') module.exports = SG_RENDER;
