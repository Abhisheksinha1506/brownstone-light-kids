const SG_RENDER = (() => {
  const D = (typeof window !== 'undefined' ? window : globalThis).SG_DATA;
  const T = D.TILE;

  const FLOOR = '#3a3f4a', WALL = '#22262e', OUT = '#2e4a2e', OUT2 = '#274024';
  const OBJ_COLOR = { T: '#8a6a3a', k: '#c9a86a', s: '#d0d0d0', C: '#6a4a2a', K: '#7a5a9a', S: '#e8c86a', V: '#4a90d9', c: '#5a4a3a' };

  function draw(s, cv) {
    const ctx = cv.getContext('2d');
    const W = cv.width, H = cv.height;
    if (s.scene === 'title') { drawTitle(ctx, W, H); return; }
    if (s.scene === 'caught') { drawWorld(s, ctx, W, H); drawBanner(ctx, W, H, 'SPOTTED!', '#ff5544', 'The Feds grabbed you. Press ENTER to try again.'); return; }
    if (s.scene === 'complete') { drawWorld(s, ctx, W, H); drawBanner(ctx, W, H, 'CLEAN GETAWAY', '#7CFC9A', 'Score: ' + (s.score || 0) + ' — ENTER for title'); return; }
    drawWorld(s, ctx, W, H);
  }

  function drawWorld(s, ctx, W, H) {
    const powerOff = s.flags && s.flags.powerOff;
    // tiles
    for (let y = 0; y < D.MAP.length; y++) {
      for (let x = 0; x < D.MAP[0].length; x++) {
        const ch = D.MAP[y][x];
        let c;
        if (ch === '#') c = WALL;
        else if (y >= 29 || x < 14 || x > 43 || (y < 2)) c = (x + y) % 2 ? OUT : OUT2;
        else c = powerOff ? '#232a38' : FLOOR;
        ctx.fillStyle = c;
        ctx.fillRect(x * T, y * T, T, T);
        if (OBJ_COLOR[ch]) {
          ctx.fillStyle = OBJ_COLOR[ch];
          ctx.fillRect(x * T + 3, y * T + 3, T - 6, T - 6);
        }
      }
    }
    // doors
    for (const key of s.doors) {
      const [x, y] = key.split(',').map(Number);
      ctx.fillStyle = '#6a4a2a'; ctx.fillRect(x * T + 2, y * T + 2, T - 4, T - 4);
    }
    // 'd' locked door visual
    ctx.fillStyle = '#8a6a3a';
    ctx.fillRect(18 * T + 4, 16 * T + 2, T - 8, T - 4);
    // 'B' basement door visual (closed until open)
    if (!s.doors.has('38,16')) { ctx.fillStyle = '#5a4a3a'; ctx.fillRect(38 * T + 3, 16 * T + 2, T - 6, T - 4); }
    // 'E' front door
    ctx.fillStyle = '#7a3a2a'; ctx.fillRect(30 * T + 3, 2 * T + 2, T - 6, T - 4);

    // vision cones
    for (const g of s.guards) {
      if (g.state === 'dead' || g.state === 'out') continue;
      const col = g.kind === 'janitor' ? 'rgba(220,180,80,' : g.kind === 'pruett' ? 'rgba(200,60,60,' : 'rgba(255,220,120,';
      ctx.fillStyle = col + (g.meter > 0.5 ? '0.22)' : '0.10)');
      ctx.beginPath();
      ctx.moveTo(g.x, g.y);
      ctx.arc(g.x, g.y, g.range, g.dir - g.fov / 2, g.dir + g.fov / 2);
      ctx.closePath(); ctx.fill();
      // alert marker
      if (g.meter > 0.3) {
        ctx.fillStyle = g.meter >= 1 ? '#ff3333' : '#ffcc44';
        ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('!', g.x, g.y - 14);
      }
      if (g.stunned > 0) {
        ctx.fillStyle = '#66ccff'; ctx.font = '10px sans-serif';
        ctx.fillText('Zzz', g.x, g.y - 22);
      }
    }

    // player
    const cd = D.CHARS[s.char];
    ctx.save();
    ctx.translate(s.px, s.py);
    ctx.fillStyle = cd.color;
    ctx.beginPath(); ctx.arc(0, 0, D.PLAYER.r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 9px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(cd.name[0], 0, 3);
    if (s.crouch) { ctx.strokeStyle = '#888'; ctx.beginPath(); ctx.arc(0, 0, D.PLAYER.r + 2, 0, Math.PI * 2); ctx.stroke(); }
    ctx.restore();

    // darkness when power off (player carries a small light)
    if (powerOff && s.scene === 'play') {
      ctx.fillStyle = 'rgba(4,6,12,0.72)'; ctx.fillRect(0, 0, W, H);
      const gr = ctx.createRadialGradient(s.px, s.py, 10, s.px, s.py, 130);
      gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.95)');
      ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    }

    drawHUD(s, ctx, W, H);
  }

  function drawHUD(s, ctx, W, H) {
    ctx.textAlign = 'left'; ctx.font = 'bold 13px monospace';
    // objective
    const idx = s.objectiveIdx != null ? s.objectiveIdx : 0;
    ctx.fillStyle = '#ffd76a';
    ctx.fillText('OBJ ' + (idx + 1) + '/10: ' + D.OBJECTIVES[Math.min(idx, 9)], 10, 20);
    // character
    const cd = D.CHARS[s.char];
    ctx.fillStyle = cd.color; ctx.fillRect(10, H - 46, 14, 14);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 12px monospace';
    ctx.fillText(cd.name + '  [1-4 switch]', 30, H - 35);
    ctx.fillStyle = '#889'; ctx.font = '10px monospace';
    ctx.fillText(cd.desc, 30, H - 22);
    // light-time meter (Dana)
    if (s.char === 'dana') {
      ctx.fillStyle = '#333'; ctx.fillRect(10, H - 16, 120, 8);
      ctx.fillStyle = s.lt.active ? '#66ccff' : '#4a90d9';
      ctx.fillRect(10, H - 16, 120 * s.lt.charge / 100, 8);
      ctx.fillStyle = '#889'; ctx.fillText('LIGHT-TIME [L]', 136, H - 9);
    }
    // prompt
    if (s.prompt && s.scene === 'play') {
      ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(W / 2 - 110, H - 60, 220, 24);
      ctx.strokeStyle = '#c9a86a'; ctx.strokeRect(W / 2 - 110, H - 60, 220, 24);
      ctx.fillStyle = '#ffe9a8'; ctx.font = '12px monospace'; ctx.textAlign = 'center';
      ctx.fillText('[E] ' + s.prompt, W / 2, H - 43);
    }
    // message
    if (s.msg && s.msgT > 0) {
      ctx.fillStyle = 'rgba(0,0,0,0.75)'; ctx.fillRect(W / 2 - 260, 30, 520, 40);
      ctx.fillStyle = '#e8dcc0'; ctx.font = '13px Georgia'; ctx.textAlign = 'center';
      wrap(ctx, s.msg, W / 2, 48, 500, 16);
    }
    // controls
    ctx.fillStyle = '#556'; ctx.font = '10px monospace'; ctx.textAlign = 'right';
    ctx.fillText('WASD move · Ctrl sneak · E use · J kick · L light-time · Space blast', W - 10, H - 8);
  }

  function wrap(ctx, text, cx, y, maxW, lh) {
    const words = text.split(' '); let line = '', yy = y;
    ctx.textAlign = 'center';
    for (const w of words) {
      const t = line ? line + ' ' + w : w;
      if (ctx.measureText(t).width > maxW && line) { ctx.fillText(line, cx, yy); line = w; yy += lh; }
      else line = t;
    }
    ctx.fillText(line, cx, yy);
  }

  function drawBanner(ctx, W, H, title, color, sub) {
    ctx.fillStyle = 'rgba(0,0,0,0.72)'; ctx.fillRect(0, H / 2 - 70, W, 140);
    ctx.fillStyle = color; ctx.font = 'bold 34px Georgia'; ctx.textAlign = 'center';
    ctx.fillText(title, W / 2, H / 2 - 10);
    ctx.fillStyle = '#ccc'; ctx.font = '14px monospace';
    ctx.fillText(sub, W / 2, H / 2 + 28);
  }

  function drawTitle(ctx, W, H) {
    ctx.fillStyle = '#141a26'; ctx.fillRect(0, 0, W, H);
    // skyline
    ctx.fillStyle = '#1e2a3a';
    for (let x = 0; x < W; x += 46) { const bh = 60 + (x * 37 % 140); ctx.fillRect(x, H - 160 - bh, 40, bh); }
    ctx.fillStyle = '#ffd76a'; ctx.font = 'bold 40px Georgia'; ctx.textAlign = 'center';
    ctx.fillText('BROWNSTONE LIGHT KIDS', W / 2, H / 2 - 70);
    ctx.fillStyle = '#7fb3d9'; ctx.font = '18px Georgia';
    ctx.fillText('four gifted kids, one raided house', W / 2, H / 2 - 40);
    ctx.fillStyle = '#aab8cc'; ctx.font = '13px monospace';
    ctx.fillText('Four kids. One way out.', W / 2, H / 2 - 8);
    ctx.fillStyle = '#8899aa'; ctx.font = '12px monospace';
    ctx.fillText('Sneak the Hale kids out of the raided house.', W / 2, H / 2 + 26);
    ctx.fillText('4 kids · 4 powers · 10 objectives · zero alarms', W / 2, H / 2 + 46);
    ctx.fillStyle = '#ffe9a8'; ctx.font = '15px monospace';
    ctx.fillText('PRESS ENTER', W / 2, H / 2 + 100);
    ctx.fillStyle = '#667'; ctx.font = '11px monospace';
    ctx.fillText('WASD move · Ctrl sneak · E use · 1-4 switch kid · J kick · L light-time · Space blast', W / 2, H - 26);
  }

  return { draw };
})();
if (typeof window !== 'undefined') window.SG_RENDER = SG_RENDER;
if (typeof module !== 'undefined') module.exports = SG_RENDER;
