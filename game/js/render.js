'use strict';
// Brownstone Light Kids — canvas renderer.
// Night infiltration: brownstone facade, lamp-lit rooms, dark basement,
// guard vision cones, stealth HUD. World 832x512 letterboxed to fit.
const SG_RENDER = (() => {
  const D = (typeof window !== 'undefined' ? window : globalThis).SG_DATA;
  const T = D.TILE;
  const WW = 52 * T, WH = 32 * T; // 832 x 512
  const FX = (typeof window !== 'undefined' ? window.FX : require('./fx.js'));
  function shade(hex, f) {
    const n = parseInt(hex.slice(1), 16);
    const r = Math.max(0, Math.min(255, ((n >> 16) & 255) * (1 + f)));
    const g = Math.max(0, Math.min(255, ((n >> 8) & 255) * (1 + f)));
    const b = Math.max(0, Math.min(255, (n & 255) * (1 + f)));
    return 'rgb(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ')';
  }

  // ---------- decor particles ----------
  let decor = [];
  let Tm = 0;
  function stepDecor(s, dt, sc) {
    Tm += dt;
    // dust motes drifting in lamplight
    if (FX.motion() && Math.random() < 0.25) {
      decor.push({ x: Math.random() * WW, y: Math.random() * WH, vx: (Math.random() - 0.5) * 8, vy: -4 - Math.random() * 8,
        life: 4, ttl: 4, r: 0.8 + Math.random() * 1.4, color: '#ffe9b0', kind: 'glow', drag: 1, grav: -2 });
    }
    // steam puffs from valve until plugged
    if (s.flags && !s.flags.leakPlugged && Math.random() < 0.3) {
      decor.push({ x: 30 * T + 8, y: 25 * T, vx: (Math.random() - 0.5) * 12, vy: -30 - Math.random() * 20,
        life: 1.2, ttl: 1.2, r: 5 + Math.random() * 4, color: '#dfe8ee', kind: 'smoke', drag: 0.98, grav: -15 });
    }
    FX.stepParts(decor, dt);
    decor = decor.filter(d => d.life > 0);
  }

  // ---------- world ----------
  function drawWorld(s, ctx, vw, vh, sc, ox, oy) {
    const powerOff = s.flags && s.flags.powerOff;
    const X = wx => ox + wx * sc, Y = wy => oy + wy * sc;

    // exterior grass strip behind map
    ctx.fillStyle = '#0e1a12'; ctx.fillRect(ox, oy, WW * sc, WH * sc);

    // tiles
    for (let y = 0; y < D.MAP.length; y++) {
      for (let x = 0; x < D.MAP[0].length; x++) {
        const ch = D.MAP[y][x];
        const px = X(x * T), py = Y(y * T), s2 = T * sc;
        let c;
        const outside = y >= 29 || x < 14 || x > 43 || y < 2;
        if (ch === '#') c = outside ? '#1a2030' : (powerOff ? '#181410' : '#241d18');
        else if (outside) c = (x + y) % 2 ? '#14261a' : '#0f1f14';
        else c = powerOff ? '#171310' : '#2a221a';
        ctx.fillStyle = c;
        ctx.fillRect(px, py, s2 + 0.5, s2 + 0.5);
        // floor texture: planks / grass tufts
        if (ch !== '#') {
          if (outside) {
            ctx.fillStyle = 'rgba(90,160,90,0.10)';
            ctx.fillRect(px + ((x * 7) % 12), py + ((y * 5) % 12), 2 * sc, 4 * sc);
          } else {
            ctx.strokeStyle = 'rgba(0,0,0,0.12)'; ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(px, py + s2 / 2); ctx.lineTo(px + s2, py + s2 / 2); ctx.stroke();
          }
        }
        // objects
        if (OBJ_STYLE[ch]) drawObject(ctx, ch, px, py, s2, sc, s);
        // doorways & exits
        if (ch === 'd' || ch === 'B') {
          if (s.doors.has(x + ',' + y)) drawOpenDoor(ctx, px, py, s2);
          else drawDoor(ctx, px, py, s2, false, ch === 'B' ? '#3a3028' : '#5a4630');
        } else if (ch === 'W') {
          drawWindow(ctx, px, py, s2);
        } else if (ch === 'E') {
          drawExit(ctx, px, py, s2, Tm);
        } else if (ch === 'D') {
          ctx.fillStyle = 'rgba(0,0,0,0.25)';
          ctx.fillRect(px + s2 * 0.15, py + s2 * 0.1, s2 * 0.18, s2 * 0.85);
          ctx.fillRect(px + s2 * 0.67, py + s2 * 0.1, s2 * 0.18, s2 * 0.85);
        }
      }
    }

    // wall trim: warm top edge where wall meets floor
    ctx.fillStyle = 'rgba(255,220,150,0.10)';
    for (let y = 0; y < D.MAP.length; y++) for (let x = 0; x < D.MAP[0].length; x++) {
      if (D.MAP[y][x] === '#' && y + 1 < D.MAP.length && D.MAP[y + 1][x] !== '#') {
        ctx.fillRect(X(x * T), Y((y + 1) * T) - 2 * sc, T * sc, 2 * sc);
      }
    }

    // opened doors (visual swing)
    for (const key of s.doors) {
      const [x, y] = key.split(',').map(Number);
      drawOpenDoor(ctx, X(x * T), Y(y * T), T * sc);
    }

    // lamp glows (rooms)
    const lampPos = [[26 * T, 8 * T], [34 * T, 12 * T], [22 * T, 22 * T], [36 * T, 25 * T]];
    for (const [lx, ly] of lampPos) {
      if (powerOff) continue;
      FX.glow(ctx, X(lx), Y(ly), 90 * sc, '#ffca6a', 0.30);
      ctx.fillStyle = '#ffd98a';
      ctx.beginPath(); ctx.arc(X(lx), Y(ly), 3 * sc, 0, 7); ctx.fill();
    }

    // vision cones (under guards' bodies but over floor)
    for (const g of s.guards) {
      if (g.state === 'dead' || g.state === 'out') continue;
      const col = g.kind === 'janitor' ? '220,180,80' : g.kind === 'pruett' ? '200,70,70' : '255,225,140';
      const alpha = g.meter > 0.5 ? 0.20 : 0.09;
      ctx.fillStyle = `rgba(${col},${alpha})`;
      ctx.beginPath();
      ctx.moveTo(X(g.x), Y(g.y));
      ctx.arc(X(g.x), Y(g.y), g.range * sc, g.dir - g.fov / 2, g.dir + g.fov / 2);
      ctx.closePath(); ctx.fill();
    }

    // guards
    for (const g of s.guards) drawGuard(ctx, g, X(g.x), Y(g.y), sc, s);

    // player
    drawPlayerKid(ctx, s, X(s.px), Y(s.py), sc);

    // world-space decor
    ctx.save(); ctx.translate(ox, oy); ctx.scale(sc, sc);
    FX.drawParts(ctx, decor); ctx.restore();

    // power-off darkness + flashlight
    if (powerOff && s.scene === 'play') {
      ctx.fillStyle = 'rgba(3,5,10,0.70)'; ctx.fillRect(ox, oy, WW * sc, WH * sc);
      const lx = X(s.px), ly = Y(s.py);
      const gr = ctx.createRadialGradient(lx, ly, 8 * sc, lx, ly, 150 * sc);
      gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(3,5,10,0.95)');
      ctx.fillStyle = gr; ctx.fillRect(ox, oy, WW * sc, WH * sc);
      FX.glow(ctx, lx, ly, 26 * sc, '#bfe0ff', 0.5);
    }
  }

  const OBJ_STYLE = { T: 1, k: 1, s: 1, C: 1, K: 1, S: 1, V: 1, c: 1 };
  function drawObject(ctx, ch, px, py, s2, sc, s) {
    const cx = px + s2 / 2, cy = py + s2 / 2;
    ctx.save(); ctx.translate(cx, cy);
    const u = s2 / T;
    if (ch === 'T') { // trash heap
      ctx.fillStyle = '#3a3428';
      ctx.beginPath(); ctx.ellipse(0, 3 * u, 7 * u, 4 * u, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#55504a'; ctx.fillRect(-4 * u, -4 * u, 3 * u, 3 * u); ctx.fillRect(2 * u, -6 * u, 3 * u, 3 * u);
      ctx.fillStyle = '#6a5a48'; ctx.fillRect(-2 * u, -7 * u, 2.4 * u, 2.4 * u);
    } else if (ch === 'k') { // soda machine
      ctx.fillStyle = '#8a2020'; ctx.fillRect(-5 * u, -8 * u, 10 * u, 14 * u);
      ctx.fillStyle = '#d84040'; ctx.fillRect(-5 * u, -8 * u, 10 * u, 3 * u);
      ctx.fillStyle = '#cfe8ff'; ctx.fillRect(-3 * u, -4 * u, 6 * u, 5 * u);
      ctx.fillStyle = s.flags && s.flags.janitorSpiked ? '#7fe89a' : '#335';
      ctx.fillRect(-3 * u, 2 * u, 6 * u, 2 * u);
    } else if (ch === 's') { // kitchen counter
      ctx.fillStyle = '#6a4a30'; ctx.fillRect(-8 * u, -4 * u, 16 * u, 8 * u);
      ctx.fillStyle = '#8a6a48'; ctx.fillRect(-8 * u, -6 * u, 16 * u, 3 * u);
    } else if (ch === 'C') { // cabinet
      ctx.fillStyle = '#5a4630'; ctx.fillRect(-6 * u, -8 * u, 12 * u, 15 * u);
      ctx.strokeStyle = '#3a2c1c'; ctx.lineWidth = u; ctx.strokeRect(-6 * u, -8 * u, 12 * u, 15 * u);
      ctx.beginPath(); ctx.moveTo(0, -8 * u); ctx.lineTo(0, 7 * u); ctx.stroke();
      ctx.fillStyle = '#c8a860'; ctx.fillRect(-1 * u, -2 * u, 2 * u, 2 * u); ctx.fillRect(-1 * u, 3 * u, 2 * u, 2 * u);
    } else if (ch === 'K') { // chair
      ctx.fillStyle = '#7a5a3a'; ctx.fillRect(-4 * u, -6 * u, 8 * u, 3 * u); ctx.fillRect(-4 * u, -2 * u, 8 * u, 5 * u);
      ctx.fillStyle = '#4a3420'; ctx.fillRect(-4 * u, 3 * u, 2 * u, 3 * u); ctx.fillRect(2 * u, 3 * u, 2 * u, 3 * u);
    } else if (ch === 'S') { // power switch
      ctx.fillStyle = '#2a2f3a'; ctx.fillRect(-5 * u, -7 * u, 10 * u, 13 * u);
      ctx.fillStyle = s.flags && s.flags.oiled ? '#39d0a0' : '#c8a030';
      ctx.beginPath(); ctx.arc(0, 0, 3 * u, 0, 7); ctx.fill();
      ctx.strokeStyle = '#111'; ctx.lineWidth = u; ctx.beginPath(); ctx.moveTo(0, -3 * u); ctx.lineTo(0, -6 * u); ctx.stroke();
    } else if (ch === 'V') { // steam valve
      ctx.fillStyle = '#7a8898'; ctx.beginPath(); ctx.arc(0, 0, 6 * u, 0, 7); ctx.fill();
      ctx.strokeStyle = '#4a5560'; ctx.lineWidth = u * 1.5;
      for (let i = 0; i < 4; i++) { const a = i * Math.PI / 4 + 0.4; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * 6 * u, Math.sin(a) * 6 * u); ctx.stroke(); }
      ctx.fillStyle = s.flags && s.flags.leakPlugged ? '#55bb66' : '#d08030';
      ctx.beginPath(); ctx.arc(0, 0, 2.4 * u, 0, 7); ctx.fill();
    } else if (ch === 'c') { // couch
      ctx.fillStyle = '#5a4a6a'; ctx.fillRect(-9 * u, -5 * u, 18 * u, 11 * u);
      ctx.fillStyle = '#6a5a7a'; ctx.fillRect(-9 * u, -7 * u, 18 * u, 4 * u);
      ctx.fillStyle = '#4a3a5a'; ctx.fillRect(-9 * u, 2 * u, 4 * u, 4 * u); ctx.fillRect(5 * u, 2 * u, 4 * u, 4 * u);
    }
    ctx.restore();
  }

  function drawOpenDoor(ctx, x, y, s2) {
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(x + s2 * 0.2, y + s2 * 0.08, s2 * 0.6, s2 * 0.9);
    ctx.strokeStyle = '#c8a860'; ctx.lineWidth = 1.5 * (s2 / 16);
    ctx.strokeRect(x + s2 * 0.2, y + s2 * 0.08, s2 * 0.6, s2 * 0.9);
    ctx.fillStyle = '#8a6a48';
    ctx.fillRect(x + s2 * 0.14, y + s2 * 0.04, s2 * 0.08, s2 * 0.96);
  }
  function drawWindow(ctx, x, y, s2) {
    ctx.fillStyle = '#0e1626'; ctx.fillRect(x + s2 * 0.18, y + s2 * 0.12, s2 * 0.64, s2 * 0.6);
    ctx.strokeStyle = '#6a5638'; ctx.lineWidth = 2 * (s2 / 16);
    ctx.strokeRect(x + s2 * 0.18, y + s2 * 0.12, s2 * 0.64, s2 * 0.6);
    ctx.beginPath(); ctx.moveTo(x + s2 * 0.5, y + s2 * 0.12); ctx.lineTo(x + s2 * 0.5, y + s2 * 0.72); ctx.stroke();
  }
  function drawExit(ctx, x, y, s2, t) {
    const a = 0.35 + 0.25 * Math.sin(t * 3);
    FX.glow(ctx, x + s2 / 2, y + s2 / 2, s2 * 1.4, '#7CFC9A', a * 0.4);
    ctx.fillStyle = '#123a24'; ctx.fillRect(x + s2 * 0.1, y + s2 * 0.05, s2 * 0.8, s2 * 0.9);
    ctx.strokeStyle = '#7CFC9A'; ctx.lineWidth = 1.5 * (s2 / 16); ctx.setLineDash([3, 3]);
    ctx.strokeRect(x + s2 * 0.16, y + s2 * 0.12, s2 * 0.68, s2 * 0.76); ctx.setLineDash([]);
    FX.text(ctx, 'EXIT', x + s2 / 2, y + s2 * 0.55, s2 * 0.28, '#7CFC9A', { bold: true });
  }

  function drawDoor(ctx, x, y, s2, open, col) {
    if (open) return;
    ctx.fillStyle = col || '#5a4630';
    ctx.fillRect(x + s2 * 0.2, y + s2 * 0.08, s2 * 0.6, s2 * 0.9);
    ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 1.5;
    ctx.strokeRect(x + s2 * 0.2, y + s2 * 0.08, s2 * 0.6, s2 * 0.9);
    ctx.fillStyle = '#c8a860'; ctx.beginPath(); ctx.arc(x + s2 * 0.68, y + s2 * 0.52, s2 * 0.07, 0, 7); ctx.fill();
  }

  function drawGuard(ctx, g, gx, gy, sc, s) {
    const r = 8 * sc;
    // body
    const col = g.kind === 'janitor' ? '#c87830' : g.kind === 'pruett' ? '#6a4a8a' : '#2a3242';
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath(); ctx.ellipse(gx, gy + r * 0.7, r * 0.9, r * 0.35, 0, 0, 7); ctx.fill();
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(gx, gy, r, 0, 7); ctx.fill();
    ctx.strokeStyle = shade(col, -0.4); ctx.lineWidth = 1.6 * sc; ctx.stroke();
    // head + cap
    ctx.fillStyle = '#e8b88a';
    ctx.beginPath(); ctx.arc(gx, gy - r * 0.5, r * 0.55, 0, 7); ctx.fill();
    ctx.fillStyle = g.kind === 'janitor' ? '#d8a020' : '#1a2030';
    ctx.beginPath(); ctx.arc(gx, gy - r * 0.72, r * 0.5, Math.PI, 0); ctx.fill();
    // facing indicator
    ctx.strokeStyle = '#ffd977'; ctx.lineWidth = 2 * sc; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(gx, gy - r * 0.2); ctx.lineTo(gx + Math.cos(g.dir) * r * 1.1, gy - r * 0.2 + Math.sin(g.dir) * r * 1.1); ctx.stroke();
    // status icons
    if (g.stunned > 0) {
      FX.text(ctx, 'z z', gx + r, gy - r * 1.6, 10 * sc, '#88ddff', { bold: true });
    } else if (g.meter >= 1) {
      FX.text(ctx, '!', gx, gy - r * 1.7, 16 * sc, '#ff4433', { bold: true });
    } else if (g.meter > 0.3) {
      FX.text(ctx, '?', gx, gy - r * 1.6, 12 * sc, '#ffcc44', { bold: true });
    } else if (g.state === 'lured') {
      FX.text(ctx, '…', gx, gy - r * 1.5, 12 * sc, '#ffcc44');
    }
    // detection meter
    if (g.meter > 0.02 && g.meter < 1) {
      const w = 22 * sc;
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(gx - w / 2, gy - r * 1.3, w, 3.5 * sc);
      ctx.fillStyle = g.meter > 0.6 ? '#ff5544' : '#ffcc44';
      ctx.fillRect(gx - w / 2, gy - r * 1.3, w * g.meter, 3.5 * sc);
    }
    // kind tag for pruett/janitor
    if (g.kind !== 'agent') {
      FX.text(ctx, g.kind === 'janitor' ? 'JANITOR' : 'DETECTIVE', gx, gy + r * 1.9, 8 * sc, 'rgba(255,255,255,0.6)');
    }
  }

  function drawPlayerKid(ctx, s, px, py, sc) {
    const cd = D.CHARS[s.char];
    const r = D.PLAYER.r * sc * 1.15;
    ctx.save(); ctx.translate(px, py);
    if (s.crouch) ctx.scale(1, 0.72);
    // shadow
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath(); ctx.ellipse(0, r * 0.8, r * 0.85, r * 0.3, 0, 0, 7); ctx.fill();
    // body
    ctx.fillStyle = cd.color;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill();
    ctx.strokeStyle = shade(cd.color, -0.4); ctx.lineWidth = 1.8 * sc; ctx.stroke();
    // head
    ctx.fillStyle = '#f0c8a0';
    ctx.beginPath(); ctx.arc(0, -r * 0.55, r * 0.5, 0, 7); ctx.fill();
    // cap/hair by char
    ctx.fillStyle = shade(cd.color, -0.25);
    ctx.beginPath(); ctx.arc(0, -r * 0.75, r * 0.48, Math.PI, 0); ctx.fill();
    // eyes
    ctx.fillStyle = '#1a2430';
    ctx.beginPath(); ctx.arc(-r * 0.18, -r * 0.5, r * 0.09, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(r * 0.18, -r * 0.5, r * 0.09, 0, 7); ctx.fill();
    // initial letter
    FX.text(ctx, cd.name[0], 0, r * 0.35, r * 0.8, 'rgba(255,255,255,0.9)', { bold: true });
    // crouch marker
    if (s.crouch) {
      ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.5 * sc; ctx.setLineDash([3 * sc, 3 * sc]);
      ctx.beginPath(); ctx.arc(0, 0, r * 1.25, 0, 7); ctx.stroke(); ctx.setLineDash([]);
    }
    ctx.restore();
  }

  // ---------- HUD ----------
  function drawHUD(s, ctx, W, H) {
    const idx = s.objectiveIdx != null ? s.objectiveIdx : 0;
    // objective panel top-left
    FX.panel(ctx, 10, 10, Math.min(430, W * 0.55), 52, { radius: 10, fill: 'rgba(8,12,20,0.85)' });
    FX.text(ctx, `OBJ ${idx + 1}/10`, 22, 24, 12, '#ffd76a', { align: 'left', bold: true });
    FX.text(ctx, D.OBJECTIVES[Math.min(idx, 9)], 22, 42, 12, '#e8e0c8', { align: 'left' });
    // character row bottom-left
    const cd = D.CHARS[s.char];
    const cw = 4 * 108, cx0 = 10, cy0 = H - 66;
    D.CHAR_ORDER.forEach((k, i) => {
      const c = D.CHARS[k], x = cx0 + i * 108;
      const sel = k === s.char;
      FX.panel(ctx, x, cy0, 100, 56, { radius: 9, fill: sel ? 'rgba(70,90,130,0.85)' : 'rgba(10,14,22,0.7)', border: sel ? c.color : 'rgba(255,255,255,0.14)' });
      ctx.fillStyle = c.color; ctx.beginPath(); ctx.arc(x + 18, cy0 + 18, 10, 0, 7); ctx.fill();
      ctx.fillStyle = '#1a2430'; ctx.beginPath(); ctx.arc(x + 15, cy0 + 15, 1.8, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(x + 21, cy0 + 15, 1.8, 0, 7); ctx.fill();
      FX.text(ctx, c.name, x + 34, cy0 + 15, 12, sel ? '#fff' : '#9aa8c0', { align: 'left', bold: sel });
      FX.text(ctx, c.desc.split('—')[0].trim(), x + 8, cy0 + 38, 9, '#7a8aa8', { align: 'left' });
      FX.text(ctx, `[${i + 1}]`, x + 90, cy0 + 12, 10, '#5a6a80', { align: 'right' });
    });
    // light-time meter for Dana
    if (s.char === 'dana') {
      FX.bar(ctx, cx0 + cw + 12, cy0 + 8, 110, 12, s.lt.charge / 100, { fg: s.lt.active ? '#66ccff' : '#4a90d9' });
      FX.text(ctx, s.lt.active ? 'LIGHT-TIME' : 'LIGHT-TIME [L]', cx0 + cw + 12, cy0 + 34, 10, s.lt.active ? '#88ddff' : '#5a7a9a', { align: 'left' });
    }
    // inventory icons
    let ix = W - 20;
    const invNames = [['cork', 'CORK'], ['workroom_key', 'KEY'], ['oil', 'OIL'], ['sandpaper', 'SAND'], ['power_key', 'PWR KEY']];
    for (const [k, label] of invNames) {
      if (!s.inv[k]) continue;
      ix -= 46;
      FX.panel(ctx, ix, 10, 42, 30, { radius: 7, fill: 'rgba(20,26,40,0.85)', border: 'rgba(255,217,119,0.5)' });
      FX.text(ctx, label, ix + 21, 25, 9, '#ffd977', { bold: true });
    }
    // score/time top-right
    FX.text(ctx, `SCORE ${s.score || 0}`, W - 14, 20, 13, '#ffd76a', { align: 'right', bold: true });
    FX.text(ctx, `${Math.floor(s.time || 0)}s`, W - 14, 38, 12, '#9aa8c0', { align: 'right' });
    // msg toast
    if (s.msgT > 0 && s.msg) {
      FX.text(ctx, s.msg, W / 2, 78, 15, '#ffd977', { bold: true, alpha: Math.min(1, s.msgT / 0.6), stroke: true, strokeColor: 'rgba(0,0,0,0.85)' });
    }
    FX.text(ctx, 'WASD move · CTRL crouch · J kick · SPACE blast · E interact · Q switch', 10, H - 8, 10, '#5a6a80', { align: 'left' });
  }

  // ---------- screens ----------
  function drawTitle(ctx, W, H) {
    // night brownstone scene
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#0a1020'); g.addColorStop(0.6, '#141c30'); g.addColorStop(1, '#0a0e18');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // building silhouette with lit windows
    const bx = W * 0.3, bw = W * 0.4, by = H * 0.3, bh = H * 0.5;
    ctx.fillStyle = '#1a2030'; ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = '#0e1420'; ctx.fillRect(bx - 8, by - 10, bw + 16, 12);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) {
      const lit = (r * 7 + c * 3) % 4 !== 0;
      ctx.fillStyle = lit ? 'rgba(255,210,120,0.75)' : 'rgba(60,70,90,0.6)';
      ctx.fillRect(bx + 16 + c * (bw - 40) / 6, by + 24 + r * (bh - 40) / 4, 12, 16);
    }
    // moon
    FX.glow(ctx, W * 0.78, H * 0.18, 60, '#cfe0ff', 0.5);
    ctx.fillStyle = '#e8eeff'; ctx.beginPath(); ctx.arc(W * 0.78, H * 0.18, 22, 0, 7); ctx.fill();
    const u = Math.min(W / 832, H / 512);
    FX.text(ctx, 'BROWNSTONE LIGHT KIDS', W / 2, H * 0.16, Math.max(22, 44 * u), '#ffd76a', { bold: true, stroke: true, strokeColor: 'rgba(0,0,0,0.85)', shadow: true });
    FX.text(ctx, 'Four kids. One brownstone. Zero witnesses.', W / 2, H * 0.23, Math.max(13, 20 * u), '#9fc0e8');
    FX.text(ctx, 'Sneak past the Feds · solve the house · escape clean', W / 2, H * 0.29, Math.max(11, 15 * u), '#7a8aa8');
    FX.text(ctx, 'WASD move · CTRL crouch · J kick · SPACE blast · E interact · Q switch char', W / 2, H * 0.74, Math.max(11, 14 * u), '#cfe0f0', { stroke: true, strokeColor: 'rgba(0,0,0,0.85)' });
    FX.text(ctx, 'ENTER — start the job      M — reduce motion', W / 2, H * 0.82, Math.max(12, 15 * u), '#ffd977');
    FX.vignette(ctx, W, H, 0.5);
  }

  function drawBanner(ctx, W, H, title, sub, color) {
    FX.darkness(ctx, W, H, 0.6);
    const u = Math.min(W / 832, H / 512);
    FX.panel(ctx, W / 2 - 260 * u, H / 2 - 90 * u, 520 * u, 180 * u, { radius: 16, fill: 'rgba(14,18,30,0.95)', border: color });
    FX.text(ctx, title, W / 2, H / 2 - 40 * u, Math.max(22, 38 * u), color, { bold: true });
    FX.text(ctx, sub, W / 2, H / 2 + 8 * u, Math.max(12, 17 * u), '#cfe0f0');
    FX.text(ctx, 'ENTER — continue', W / 2, H / 2 + 52 * u, Math.max(12, 15 * u), '#ffd76a');
  }

  // ---------- main ----------
  function draw(s, cv) {
    const ctx = cv.getContext('2d');
    const vw = cv.clientWidth || cv.width, vh = cv.clientHeight || cv.height;
    const dt = 1 / 60; Tm += dt;
    stepDecor(s, dt, 1);

    if (s.scene === 'title') {
      drawTitle(ctx, vw, vh);
      FX.drawParts(ctx, decor);
      return;
    }

    // letterbox world into canvas
    const sc = Math.min(vw / WW, vh / WH);
    const ox = (vw - WW * sc) / 2, oy = (vh - WH * sc) / 2;
    // backdrop outside world
    ctx.fillStyle = '#0a0e18'; ctx.fillRect(0, 0, vw, vh);
    drawWorld(s, ctx, vw, vh, sc, ox, oy);
    drawHUD(s, ctx, vw, vh);

    if (s.scene === 'caught') drawBanner(ctx, vw, vh, 'SPOTTED!', 'The Feds grabbed you. Press ENTER to try again.', '#ff5544');
    else if (s.scene === 'complete') drawBanner(ctx, vw, vh, 'CLEAN GETAWAY', `Score: ${s.score || 0} — ENTER for title`, '#7CFC9A');
    FX.vignette(ctx, vw, vh, 0.4);
  }
  return { draw, WW, WH };
})();
if (typeof window !== 'undefined') window.SG_RENDER = SG_RENDER;
if (typeof module !== 'undefined') module.exports = SG_RENDER;
