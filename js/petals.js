/* Marigold, rose and jasmine petals drifting over every page. */
window.Petals = (() => {
  const cv = document.getElementById("petals"), c = cv.getContext("2d");
  const COLS = [["#f7a51c", "#e0660c"], ["#fbc93a", "#ee9412"], ["#e8839a", "#bf3f62"], ["#fffaf0", "#eadfca"]];
  let W = 0, H = 0, list = [], wind = 0;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const size = () => {
    const d = Math.min(devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight; cv.width = W * d; cv.height = H * d; c.setTransform(d, 0, 0, d, 0, 0);
  };
  const make = (over = {}) => ({
    x: rnd(0, W), y: rnd(-H, -20), s: rnd(5, 10), vx: rnd(-8, 8), vy: rnd(24, 48), a: rnd(0, 6.3), va: rnd(-1, 1),
    f: rnd(0, 6.3), vf: rnd(1, 2.6), sw: rnd(.4, 1.1), c: COLS[Math.random() * 4 | 0], ...over
  });
  const drift = n => { for (let i = 0; i < n; i++) list.push(make()); };
  // A shower of petals, like guests blessing the couple.
  const shower = (n = 90) => {
    for (let i = 0; i < n; i++) list.push(make({ y: rnd(-H * .7, -20), vy: rnd(130, 270), vx: rnd(-40, 40), s: rnd(6, 12), once: true }));
  };
  const tick = dt => {
    c.clearRect(0, 0, W, H); wind *= Math.pow(.2, dt);
    list = list.filter(p => {
      p.f += p.vf * dt; p.a += p.va * dt;
      p.x += (p.vx + Math.sin(p.f * p.sw) * 22) * dt; p.y += (p.vy - wind * p.s * .09) * dt;
      if (p.y > H + 20) { if (p.once) return false; Object.assign(p, make({ y: -20 })); }
      if (p.y < -H - 20) p.y = -20;
      if (p.x < -20) p.x = W + 15; if (p.x > W + 20) p.x = -15;
      const s = p.s, g = c.createLinearGradient(0, -s, 0, s); g.addColorStop(0, p.c[0]); g.addColorStop(1, p.c[1]);
      c.save(); c.translate(p.x, p.y); c.rotate(p.a); c.scale(.25 + .75 * Math.abs(Math.cos(p.f)), 1);
      c.beginPath(); c.moveTo(0, s); c.bezierCurveTo(-s, s * .3, -s * .8, -s, -s * .1, -s * .82); c.bezierCurveTo(s * .8, -s * 1.05, s, s * .3, 0, s);
      c.globalAlpha = .82; c.fillStyle = g; c.fill(); c.restore();
      return true;
    });
  };
  size(); addEventListener("resize", size);
  return { drift, shower, tick, push: v => { wind = Math.max(-500, Math.min(500, wind + v)); } };
})();
