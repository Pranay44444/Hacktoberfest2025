import React, { useRef, useEffect, useState } from "react";

// Single-file React game: "Color Match Orbit"
// - Canvas-based arcade game
// - Player controls a central portal that cycles colors (click or space)
// - Colored orbs spawn at edges and orbit/move inward; absorb matching color for points
// - Absorbing wrong color costs lives
// - Levels get harder (spawn rate & speed)

export default function ColorMatchOrbit() {
  const canvasRef = useRef(null);
  const rafRef = useRef();
  const [running, setRunning] = useState(true);
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [level, setLevel] = useState(1);
  const [portalColorIndex, setPortalColorIndex] = useState(0);
  const colors = ["#FF6B6B", "#4ECDC4", "#FFD93D", "#6B5B95", "#FF9F1C"];
  const stateRef = useRef({ orbs: [], lastSpawn: 0, spawnInterval: 1100 });

  // Utility
  const rand = (a, b) => Math.random() * (b - a) + a;

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");

    // Resize canvas to parent size
    function resize() {
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.floor(rect.width * devicePixelRatio);
      canvas.height = Math.floor(rect.height * devicePixelRatio);
      ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
    }

    resize();
    window.addEventListener("resize", resize);

    let last = performance.now();

    function spawnOrb() {
      const w = canvas.width / devicePixelRatio;
      const h = canvas.height / devicePixelRatio;
      const edge = Math.floor(Math.random() * 4);
      let x, y;
      // spawn at varied edges
      if (edge === 0) {
        x = -20; y = rand(0, h);
      } else if (edge === 1) {
        x = w + 20; y = rand(0, h);
      } else if (edge === 2) {
        x = rand(0, w); y = -20;
      } else {
        x = rand(0, w); y = h + 20;
      }
      const angleToCenter = Math.atan2(h / 2 - y, w / 2 - x);
      const speed = rand(0.5 + level * 0.12, 1.0 + level * 0.25);
      const orbital = Math.random() < 0.4; // some orbit instead of straight
      const color = colors[Math.floor(Math.random() * colors.length)];
      const radius = rand(8, 14);
      stateRef.current.orbs.push({ x, y, vx: Math.cos(angleToCenter) * speed, vy: Math.sin(angleToCenter) * speed, color, radius, orbital, ang: Math.random() * Math.PI * 2, distOffset: rand(20, 120) });
    }

    function step(now) {
      const dt = Math.min(40, now - last) / 16.6667; // normalized
      last = now;

      const w = canvas.width / devicePixelRatio;
      const h = canvas.height / devicePixelRatio;
      // Spawn logic
      if (now - stateRef.current.lastSpawn > stateRef.current.spawnInterval) {
        spawnOrb();
        stateRef.current.lastSpawn = now;
        // small chance to spawn extra
        if (Math.random() < 0.15) spawnOrb();
      }

      // Clear
      ctx.clearRect(0, 0, w, h);

      // Draw background
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, "#0f172a");
      grad.addColorStop(1, "#071029");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Portal
      const px = w / 2, py = h / 2, pr = Math.min(w, h) * 0.11;
      // orbit ring
      ctx.beginPath();
      ctx.arc(px, py, pr + 36, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(255,255,255,0.03)";
      ctx.lineWidth = 2;
      ctx.stroke();

      // update and draw orbs
      for (let i = stateRef.current.orbs.length - 1; i >= 0; i--) {
        const o = stateRef.current.orbs[i];
        if (o.orbital) {
          // orbit a bit around its trajectory while spiraling inward
          o.ang += 0.04 * dt * (0.8 + (level * 0.04));
          o.distOffset = Math.max(-20, o.distOffset - 0.7 * dt);
          // move roughly towards center but with rotation
          const cx = px + Math.cos(o.ang) * o.distOffset;
          const cy = py + Math.sin(o.ang) * o.distOffset;
          o.vx += (cx - o.x) * 0.002 * dt;
          o.vy += (cy - o.y) * 0.002 * dt;
        }

        o.x += o.vx * dt;
        o.y += o.vy * dt;

        // draw tail
        ctx.beginPath();
        ctx.moveTo(o.x - o.vx * 3, o.y - o.vy * 3);
        ctx.lineTo(o.x, o.y);
        ctx.strokeStyle = o.color + "66";
        ctx.lineWidth = Math.max(1, o.radius / 6);
        ctx.stroke();

        // draw orb
        ctx.beginPath();
        ctx.arc(o.x, o.y, o.radius, 0, Math.PI * 2);
        ctx.fillStyle = o.color;
        ctx.fill();
        ctx.lineWidth = 1;
        ctx.strokeStyle = "rgba(255,255,255,0.08)";
        ctx.stroke();

        // check absorption
        const dx = o.x - px, dy = o.y - py;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < pr + o.radius) {
          // absorbed
          const portalColor = colors[portalColorIndex];
          if (portalColor === o.color) {
            // nice!
            setScore((s) => s + Math.floor(10 + level * 4 + (o.radius - 8) * 2));
          } else {
            setLives((L) => L - 1);
          }
          stateRef.current.orbs.splice(i, 1);
        } else if (o.x < -60 || o.x > w + 60 || o.y < -60 || o.y > h + 60) {
          // remove far away
          stateRef.current.orbs.splice(i, 1);
        }
      }

      // portal glow
      ctx.beginPath();
      ctx.arc(px, py, pr + 6, 0, Math.PI * 2);
      ctx.fillStyle = colors[portalColorIndex] + "22";
      ctx.fill();

      // portal center
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fillStyle = colors[portalColorIndex];
      ctx.fill();

      // portal inner cutout
      ctx.beginPath();
      ctx.arc(px, py, pr * 0.54, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(0,0,0,0.22)";
      ctx.fill();

      // HUD
      ctx.fillStyle = "rgba(255,255,255,0.9)";
      ctx.font = "14px Inter, Arial";
      ctx.fillText(`Score: ${score}`, 16, 24);
      ctx.fillText(`Lives: ${lives}`, 16, 44);
      ctx.fillText(`Level: ${level}`, 16, 64);

      // next frame
      if (running && lives > 0) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        // game over screen
        if (lives <= 0) {
          ctx.fillStyle = "rgba(0,0,0,0.5)";
          ctx.fillRect(0, 0, w, h);
          ctx.fillStyle = "white";
          ctx.font = "36px Inter, Arial";
          ctx.textAlign = "center";
          ctx.fillText("Game Over", px, py - 12);
          ctx.font = "18px Inter, Arial";
          ctx.fillText(`Final Score: ${score}`, px, py + 18);
          ctx.textAlign = "left";
        }
      }
    }

    rafRef.current = requestAnimationFrame(step);

    return () => {
      cancelAnimationFrame(rafRef.current);
      window.removeEventListener("resize", resize);
    };
  }, [running, portalColorIndex, level]);

  // Controls
  useEffect(() => {
    function handleKey(e) {
      if (e.code === "Space") {
        e.preventDefault();
        setPortalColorIndex((i) => (i + 1) % colors.length);
      }
      if (e.key === "p") {
        setRunning((r) => !r);
      }
      if (e.key === "r" && lives <= 0) {
        restart();
      }
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [lives]);

  useEffect(() => {
    // level up every N points
    const lvl = Math.floor(score / 120) + 1;
    if (lvl !== level) {
      setLevel(lvl);
      // tighten spawn interval
      stateRef.current.spawnInterval = Math.max(360, 1100 - (lvl - 1) * 80);
    }
  }, [score]);

  useEffect(() => {
    if (lives <= 0) {
      setRunning(false);
    }
  }, [lives]);

  function cyclePortal() {
    setPortalColorIndex((i) => (i + 1) % colors.length);
  }

  function restart() {
    stateRef.current.orbs = [];
    stateRef.current.lastSpawn = 0;
    stateRef.current.spawnInterval = 1100;
    setScore(0);
    setLives(3);
    setLevel(1);
    setPortalColorIndex(0);
    setRunning(true);
    // kick animation loop
    rafRef.current = requestAnimationFrame((t) => {
      // no-op; main loop will continue
    });
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-900 to-sky-950 p-6">
      <div className="w-full max-w-4xl bg-black/40 rounded-2xl p-4 backdrop-blur-sm shadow-2xl">
        <div className="flex items-center justify-between mb-3">
          <div className="text-white">
            <h1 className="text-xl font-semibold">Color Match Orbit</h1>
            <p className="text-sm text-slate-300">Cycle your portal color (click the portal or press SPACE). Absorb matching orbs — avoid wrong colors.</p>
          </div>
          <div className="text-right">
            <div className="text-white">Score: {score}</div>
            <div className="text-slate-300">Lives: {lives} • Level: {level}</div>
          </div>
        </div>

        <div className="relative" style={{ aspectRatio: "16/9" }}>
          <canvas
            ref={canvasRef}
            onClick={(e) => {
              // detect click near center -> cycle portal
              const rect = canvasRef.current.getBoundingClientRect();
              const x = e.clientX - rect.left;
              const y = e.clientY - rect.top;
              const px = rect.width / 2, py = rect.height / 2;
              const d = Math.hypot(x - px, y - py);
              if (d < Math.min(rect.width, rect.height) * 0.18) cyclePortal();
            }}
            className="w-full h-full rounded-xl"
          />

          <div className="absolute left-4 bottom-4 flex items-center gap-2">
            {colors.map((c, idx) => (
              <div key={c} className={`w-8 h-8 rounded-full ring-2 ${idx === portalColorIndex ? "ring-white" : "ring-transparent"}`} style={{ background: c }} />
            ))}
            <div className="text-sm text-slate-300 ml-3">Click portal or press <kbd className="px-2 py-1 bg-slate-800 rounded">SPACE</kbd> to cycle color</div>
          </div>

          <div className="absolute right-4 bottom-4 flex gap-2">
            <button onClick={() => setRunning((r) => !r)} className="px-3 py-1 rounded bg-white/10 text-white">{running ? "Pause" : "Resume"}</button>
            <button onClick={restart} className="px-3 py-1 rounded bg-white/10 text-white">Restart</button>
          </div>
        </div>

        <div className="mt-3 text-slate-400 text-sm">Tip: Level increases every 120 points. Higher levels spawn faster and more orbital orbs.</div>
      </div>
    </div>
  );
}
