(() => {
  const cv = document.getElementById('game');
  function fit() {
    const dpr = window.devicePixelRatio || 1;
    cv.width = Math.max(1, Math.round(cv.clientWidth * dpr));
    cv.height = Math.max(1, Math.round(cv.clientHeight * dpr));
    cv.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  fit(); addEventListener('resize', fit);
  const ctx = cv.getContext('2d');
  let s = SG_SIM.newGame();
  const keys = {};

  function input() {
    return {
      up: !!(keys['w'] || keys['arrowup']),
      down: !!(keys['s'] || keys['arrowdown']),
      left: !!(keys['a'] || keys['arrowleft']),
      right: !!(keys['d'] || keys['arrowright']),
      crouch: !!(keys['control'] || keys['c']),
      kick: !!keys['j'],
      blast: !!keys[' '],
      lt: !!keys['l'],
    };
  }

  addEventListener('keydown', e => {
    const k = e.key.toLowerCase();
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
    keys[k === ' ' ? ' ' : k] = true;
    keys[e.key] = true;

    if (s.scene === 'title' && k === 'enter') { SG_SIM.startLevel(s); }
    else if (s.scene === 'caught' && k === 'enter') { SG_SIM.startLevel(s); }
    else if (s.scene === 'complete' && k === 'enter') { s = SG_SIM.newGame(); }
    else if (s.scene === 'play') {
      if (k === 'e') SG_SIM.interact(s);
      else if (k >= '1' && k <= '4') SG_SIM.tryChar(s, SG_SIM.D.CHAR_ORDER[+k - 1]);
      else if (k === 'q' || k === 'tab') { e.preventDefault(); SG_SIM.cycleChar(s); }
    }
  });
  addEventListener('keyup', e => {
    keys[e.key.toLowerCase()] = false;
    keys[e.key] = false;
    if (e.key === ' ') keys[' '] = false;
  });

  let last = 0;
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    if (s.scene === 'play') {
      SG_SIM.update(s, dt, input());
      s.objectiveIdx = SG_SIM.objectiveIdx(s);
    } else if (s.msgT > 0) s.msgT -= dt;
    SG_RENDER.draw(s, cv);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
