/**
 * A short burst of clay confetti (rounded squares, dots and stars) from a point on screen.
 * Draws on a temporary full-screen canvas and removes it when done. Skipped under reduced motion.
 */
const COLORS = ["#FF5FA2", "#FF8A34", "#FFD23F", "#3CC4F0", "#2A5BFF", "#2FBF71"];

export function confettiBurst(x = window.innerWidth / 2, y = window.innerHeight / 3, count = 90) {
  if (typeof window === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const canvas = document.createElement("canvas");
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = window.innerWidth * dpr;
  canvas.height = window.innerHeight * dpr;
  canvas.setAttribute("aria-hidden", "true");
  Object.assign(canvas.style, { position: "fixed", inset: "0", width: "100vw", height: "100vh", pointerEvents: "none", zIndex: "200" });
  document.body.appendChild(canvas);
  const g = canvas.getContext("2d")!;
  g.scale(dpr, dpr);

  const parts = Array.from({ length: count }, (_, i) => {
    const a = Math.random() * Math.PI * 2;
    const v = 6 + Math.random() * 9;
    return {
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v - 7,
      r: 5 + Math.random() * 6,
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.4,
      color: COLORS[i % COLORS.length],
      shape: i % 3,
    };
  });

  const start = performance.now();
  function star(r: number) {
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const rr = i % 2 ? r * 0.45 : r;
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    g.closePath();
    g.fill();
  }
  function tick(now: number) {
    const t = now - start;
    g.clearRect(0, 0, window.innerWidth, window.innerHeight);
    for (const p of parts) {
      p.vy += 0.35;
      p.vx *= 0.985;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vr;
      g.save();
      g.globalAlpha = Math.max(0, 1 - t / 2200);
      g.translate(p.x, p.y);
      g.rotate(p.rot);
      g.fillStyle = p.color;
      if (p.shape === 0) {
        g.beginPath();
        g.roundRect(-p.r, -p.r * 0.6, p.r * 2, p.r * 1.2, p.r * 0.4);
        g.fill();
      } else if (p.shape === 1) {
        g.beginPath();
        g.arc(0, 0, p.r * 0.7, 0, Math.PI * 2);
        g.fill();
      } else star(p.r);
      g.restore();
    }
    if (t < 2200) requestAnimationFrame(tick);
    else canvas.remove();
  }
  requestAnimationFrame(tick);
}
